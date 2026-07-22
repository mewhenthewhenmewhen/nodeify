const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  onLoadGame: (cb) => ipcRenderer.on('load-game', (_, data) => cb(data)),
});
