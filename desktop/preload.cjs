'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rackStudioDesktop', {
  print: () => ipcRenderer.invoke('rack-studio:print'),
});
