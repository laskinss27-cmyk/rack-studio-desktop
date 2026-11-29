import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import electronBinary from 'electron';
import { demoRack } from '../public/model.js';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const packaged = process.env.RACK_STUDIO_TEST_EXE;
const screenshots = process.argv.includes('--screenshots');
const profile = await mkdtemp(path.join(tmpdir(), 'rack-studio-smoke-'));
const remoteRequests = [];
let child, browser, window, inspector;

async function launch() {
  child = spawn(packaged || electronBinary, [
    ...(packaged ? [] : [root]),
    '--user-data-dir=' + profile,
    '--remote-debugging-port=0',
    '--inspect=0',
    '--disable-background-networking',
  ], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let log = '';
  const endpoints = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Desktop debugging endpoint not found: ' + log)), 20000);
    child.stderr.on('data', chunk => {
      log += String(chunk);
      const url = log.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:[0-9]+\/devtools\/browser\/[-a-f0-9]+)/)?.[1];
      const main = log.match(/Debugger listening on (ws:\/\/127\.0\.0\.1:[0-9]+\/[-a-f0-9]+)/)?.[1];
      if (url && main) {
        clearTimeout(timer);
        resolve({ renderer: url, main });
      }
    });
    child.once('error', error => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('exit', code => {
      clearTimeout(timer);
      reject(new Error('Desktop exited before startup: ' + code + '\n' + log));
    });
  });
  inspector = endpoints.main;
  browser = await chromium.connectOverCDP(endpoints.renderer);
  const [context] = browser.contexts();
  window = context.pages()[0] ?? await context.waitForEvent('page');
  window.on('request', request => {
    if (/^https?:/i.test(request.url())) remoteRequests.push(new URL(request.url()).origin);
  });
  await window.waitForFunction(() => document.querySelector('#rack-name')?.textContent.trim().length > 0);
  assert.match(window.url(), /^rack-studio:\/\/app\//);
  assert.equal(await window.evaluate(() => typeof window.require), 'undefined');
  assert.equal(await window.evaluate(() => typeof window.rackStudioDesktop.print), 'function');
  assert((await stat(path.join(profile, 'Local Storage'))).isDirectory(), 'The check must use an isolated desktop profile');
}

async function mainEvaluate(expression) {
  const socket = new WebSocket(inspector);
  try {
    await once(socket, 'open', { signal: AbortSignal.timeout(10000) });
    const reply = once(socket, 'message', { signal: AbortSignal.timeout(10000) });
    socket.send(JSON.stringify({
      id: 1, method: 'Runtime.evaluate',
      params: { expression, awaitPromise: true, returnByValue: true },
    }));
    const [message] = await reply;
    const response = JSON.parse(message.data);
    assert.equal(response.id, 1);
    if (response.error || response.result.exceptionDetails) {
      throw new Error('Desktop print verification failed: ' + JSON.stringify(response.error || response.result.exceptionDetails));
    }
    return response.result.result.value;
  } finally {
    socket.close();
  }
}

async function close() {
  if (!child) return;
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    try {
      await window?.close();
    } finally {
      const fallback = setTimeout(() => child.kill(), 5000);
      try {
        await exited;
      } finally {
        clearTimeout(fallback);
      }
    }
  }
  await browser?.close().catch(() => {});
  child = browser = window = inspector = undefined;
}

try {
  await launch();
  await window.context().setOffline(true);
  await window.reload();
  await window.waitForFunction(() => document.querySelector('#rack-name').textContent.trim().length > 0);

  if (screenshots) {
    const out = path.join(root, 'docs/screenshots');
    await mkdir(out, { recursive: true });
    await window.screenshot({ path: path.join(out, 'rack-planner.png'), animations: 'disabled' });
  }

  await window.getByRole('button', { name: 'Новая стойка', exact: true }).click();
  const wizard = window.getByRole('dialog');
  await wizard.waitFor({ state: 'visible' });
  assert.match(await wizard.innerText(), /ШАГ 1 ИЗ 5/i);
  if (screenshots) {
    await window.screenshot({ path: path.join(root, 'docs/screenshots/rack-wizard.png'), animations: 'disabled' });
  }
  await wizard.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await wizard.waitFor({ state: 'hidden' });

  // The browser edition produces the same v1 JSON format.
  const imported = { ...demoRack(), name: 'Проверка локального сохранения', demo: false };
  await window.locator('#import-file').setInputFiles({
    name: 'rack-from-browser.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, racks: [imported] })),
  });
  await window.waitForFunction(name => document.querySelector('#rack-name').textContent === name, imported.name);
  assert.equal(await window.locator('#rack-count').textContent(), '2');
  const downloadReady = window.waitForEvent('download');
  await window.getByRole('button', { name: 'Экспорт', exact: true }).click();
  const download = await downloadReady;
  assert.match(download.suggestedFilename(), /^rack-studio-\d{4}-\d{2}-\d{2}\.json$/);
  const saved = path.join(profile, 'export.json');
  await download.saveAs(saved);
  const exported = JSON.parse(await readFile(saved, 'utf8'));
  assert.equal(exported.version, 1);
  assert.deepEqual(exported.racks.find(rack => rack.name === imported.name).items.map(item => item.model),
    imported.items.map(item => item.model));

  const webContents = "process.getBuiltinModule('module').createRequire(process.execPath)('electron').BrowserWindow.getAllWindows()[0].webContents";
  const pdf = await mainEvaluate(webContents + ".printToPDF({ printBackground: true }).then(bytes => ({size: bytes.length, header: bytes.subarray(0, 5).toString()}))");
  assert.equal(pdf.header, '%PDF-');
  assert(pdf.size > 1000);

  // Exercise the renderer and IPC, with the Windows printer dialog stubbed only in this test process.
  await mainEvaluate(webContents + ".print = (options, done) => { globalThis.rackStudioPrinted = options.printBackground; done(true); }; true");
  await window.getByRole('button', { name: 'Печать', exact: true }).click();
  assert.equal(await mainEvaluate("new Promise(resolve => { const timer = setInterval(() => { if (globalThis.rackStudioPrinted) { clearInterval(timer); resolve(true); } }, 40); setTimeout(() => { clearInterval(timer); resolve(false); }, 3000); })"), true);

  await close();
  await launch();
  await window.locator('#rack-list button').filter({ hasText: imported.name }).waitFor();
  assert.equal(await window.locator('#rack-count').textContent(), '2');
  assert.deepEqual(remoteRequests, []);
  console.log('Offline startup, project wizard, browser JSON import, local persistence, JSON download and printable PDF verified.');
} finally {
  await close();
  const resolved = path.resolve(profile);
  assert.equal(path.dirname(resolved), path.resolve(tmpdir()));
  assert(path.basename(resolved).startsWith('rack-studio-smoke-'));
  await rm(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
