'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  savePDF:    (data) => ipcRenderer.invoke('save-pdf',    data),
  saveConfig: (data) => ipcRenderer.invoke('save-config', data),
  loadConfig: ()     => ipcRenderer.invoke('load-config'),
  isElectron: true,
});
