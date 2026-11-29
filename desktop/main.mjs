import { app, BrowserWindow, ipcMain, Menu, protocol, session } from 'electron';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appId = 'io.github.laskinss27.rackstudio';
const home = 'rack-studio://app/';
const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const contentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

protocol.registerSchemesAsPrivileged([
  { scheme: 'rack-studio', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function insideApp(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'rack-studio:' && parsed.host === 'app' &&
      !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

async function serveAsset(request) {
  if (!insideApp(request.url) || request.method !== 'GET') return new Response(null, { status: 404 });

  const pathname = new URL(request.url).pathname;
  const filename = pathname === '/' ? 'index.html' : pathname.slice(1);
  const type = contentTypes[path.extname(filename)];
  if (!type || !/^[a-z0-9-]+\.[a-z]+$/.test(filename)) {
    return new Response(null, { status: 404 });
  }
  try {
    return new Response(await readFile(path.join(publicDir, filename)), {
      headers: {
        'Content-Type': type,
        'Content-Security-Policy': contentSecurityPolicy,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    if (error.code === 'ENOENT') return new Response(null, { status: 404 });
    throw error;
  }
}

function createWindow() {
  const window = new BrowserWindow({
    title: 'Rack Studio',
    width: 1440,
    height: 960,
    minWidth: 720,
    minHeight: 540,
    show: false,
    backgroundColor: '#f4f5f7',
    webPreferences: {
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (!insideApp(url)) event.preventDefault();
  });
  window.webContents.on('will-redirect', (event, url) => {
    if (!insideApp(url)) event.preventDefault();
  });
  window.once('ready-to-show', () => window.show());
  void window.loadURL(home);
  return window;
}

if (process.platform === 'win32') app.setAppUserModelId(appId);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let mainWindow;
  app.on('second-instance', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.whenReady().then(() => {
    protocol.handle('rack-studio', serveAsset);
    session.defaultSession.setPermissionCheckHandler(() => false);
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    Menu.setApplicationMenu(null);

    ipcMain.handle('rack-studio:print', event => {
      if (event.sender !== mainWindow?.webContents ||
          event.senderFrame !== event.sender.mainFrame ||
          !insideApp(event.senderFrame.url)) {
        return 'Печать доступна из окна Rack Studio.';
      }
      return new Promise(resolve => {
        event.sender.print({ printBackground: true }, (success, reason) => {
          resolve(success || reason === 'Print job canceled' ? '' : 'Не удалось открыть печать. Проверьте настройки принтера.');
        });
      });
    });

    mainWindow = createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
