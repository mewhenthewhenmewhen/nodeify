const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function findGameData() {
  const appDir = path.dirname(app.getPath('exe'));
  const resourcesDir = path.join(process.resourcesPath || appDir);
  const candidates = [
    path.join(appDir, 'game.nodeify'),
    path.join(resourcesDir, 'game.nodeify'),
    path.join(path.dirname(process.execPath), 'game.nodeify'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return { data: JSON.parse(fs.readFileSync(p, 'utf-8')), path: p };
    }
  }
  return null;
}

app.whenReady().then(() => {
  const gameData = findGameData();

  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    title: 'Game',
    backgroundColor: '#1a1d23',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    autoHideMenuBar: true,
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.webContents.on('did-finish-load', () => {
    if (gameData) {
      const settings = gameData.data.settings || {};
      if (settings.projectName) mainWindow.setTitle(settings.projectName);
      if (settings.resolution) {
        const [w, h] = settings.resolution.split('x').map(Number);
        if (w && h) mainWindow.setSize(w, h);
      }
      if (settings.fullscreen) mainWindow.setFullScreen(true);
      mainWindow.webContents.send('load-game', gameData.data);
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });
});

app.on('window-all-closed', () => { app.quit(); });
