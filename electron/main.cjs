'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs   = require('fs');

// Determine if we are in dev mode
const isDev = !app.isPackaged;

function createWindow() {
  const win = new BrowserWindow({
    width:  1440,
    height: 900,
    minWidth:  1100,
    minHeight: 700,
    title: 'Travan UAV Sim v2.0',
    backgroundColor: '#07090f',
    // Use default frame on Windows (avoids hiddenInset issues)
    frame: true,
    webPreferences: {
      nodeIntegration:  false,
      contextIsolation: true,
      sandbox: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    show: false,
  });

  // Show once fully loaded to avoid flash
  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });

  if (isDev) {
    // Dev: load Vite dev server
    win.loadURL('http://localhost:5173').catch(() => {
      // Retry once after 2s if Vite hasn't started yet
      setTimeout(() => win.loadURL('http://localhost:5173'), 2000);
    });
  } else {
    // Production: load built files
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Open external links in the OS browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// App lifecycle
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ── IPC Handlers ─────────────────────────────────────────────

// Save PDF report
ipcMain.handle('save-pdf', async (_event, { buffer, filename }) => {
  try {
    const { filePath, canceled } = await dialog.showSaveDialog({
      title: 'Save Performance Report',
      defaultPath: filename || 'Travan_UAV_Report.pdf',
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
    });
    if (canceled || !filePath) return { success: false };
    fs.writeFileSync(filePath, Buffer.from(buffer));
    // Open the saved PDF
    shell.openPath(filePath);
    return { success: true, filePath };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Save config JSON
ipcMain.handle('save-config', async (_event, { data, filename }) => {
  try {
    const { filePath, canceled } = await dialog.showSaveDialog({
      title: 'Save UAV Configuration',
      defaultPath: filename || 'travan_uav_config.json',
      filters: [{ name: 'JSON Config', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { success: false };
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Load config JSON
ipcMain.handle('load-config', async () => {
  try {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: 'Load UAV Configuration',
      filters: [{ name: 'JSON Config', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths || !filePaths[0]) return { success: false };
    const raw  = fs.readFileSync(filePaths[0], 'utf8');
    const data = JSON.parse(raw);
    return { success: true, data };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
