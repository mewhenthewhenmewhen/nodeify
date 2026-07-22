const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

let mainWindow;

function copyDirSync(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function createWindow() {
  const gameFile = path.join(path.dirname(app.getPath('exe')), 'game.nodeify');
  const gameFileAlt = path.join(path.dirname(process.execPath), 'game.nodeify');
  let gameData = null;
  for (const gf of [gameFile, gameFileAlt]) {
    try {
      if (fs.existsSync(gf)) { gameData = JSON.parse(fs.readFileSync(gf, 'utf-8')); break; }
    } catch {}
  }

  const isPlayerMode = !!gameData;

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: isPlayerMode ? 800 : 1000,
    minHeight: isPlayerMode ? 600 : 700,
    title: isPlayerMode ? (gameData.settings?.projectName || 'Game') : 'Nodeify',
    backgroundColor: '#1a1d23',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: path.join(__dirname, 'build', 'icon.ico'),
    autoHideMenuBar: isPlayerMode,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1a1d23',
      symbolColor: '#9da5b4',
      height: 32,
    },
    frame: !isPlayerMode,
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.webContents.on('did-finish-load', () => {
    if (isPlayerMode && gameData) {
      if (gameData.settings?.resolution) {
        const [w, h] = gameData.settings.resolution.split('x').map(Number);
        if (w && h) mainWindow.setSize(w, h);
      }
      if (gameData.settings?.fullscreen) mainWindow.setFullScreen(true);
      mainWindow.webContents.send('player-mode', gameData);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (!isPlayerMode) checkForUpdates();
}

function checkForUpdates() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.checkForUpdates().catch(() => {});
}

autoUpdater.on('update-available', (info) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update-available', info);
  }
});

autoUpdater.on('update-downloaded', (info) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update-downloaded', info);
  }
});

autoUpdater.on('error', (err) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update-error', err.message);
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.handle('save-project', async (event, data) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    filters: [{ name: 'Nodeify Project', extensions: ['nodeify'] }],
    defaultPath: 'untitled.nodeify',
  });
  if (!result.canceled && result.filePath) {
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2));
    return { success: true, path: result.filePath };
  }
  return { success: false };
});

ipcMain.handle('load-project', async (event) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    filters: [{ name: 'Nodeify Project', extensions: ['nodeify'] }],
    properties: ['openFile'],
  });
  if (!result.canceled && result.filePaths.length > 0) {
    const data = fs.readFileSync(result.filePaths[0], 'utf-8');
    return { success: true, data: JSON.parse(data), path: result.filePaths[0] };
  }
  return { success: false };
});

ipcMain.handle('export-json', async (event, data) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    filters: [{ name: 'JSON', extensions: ['json'] }],
    defaultPath: 'untitled.json',
  });
  if (!result.canceled && result.filePath) {
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2));
    return { success: true, path: result.filePath };
  }
  return { success: false };
});

ipcMain.handle('export-game', async (event, { projectData, settings }) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: 'Export Game To Folder',
  });
  if (result.canceled || !result.filePaths.length) return { success: false };
  const exportDir = path.join(result.filePaths[0], settings.projectName || 'My Game');

  try {
    if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });

    fs.writeFileSync(path.join(exportDir, 'game.nodeify'), JSON.stringify(projectData, null, 2));

    if (settings.includeDevCopy) {
      fs.writeFileSync(path.join(exportDir, 'project.json'), JSON.stringify(projectData, null, 2));
    }

    const assetsArr = projectData.assets || [];
    if (assetsArr.length > 0) {
      const assetsDir = path.join(exportDir, 'assets');
      if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });
      for (const asset of assetsArr) {
        if (asset.dataUrl) {
          const matches = asset.dataUrl.match(/^data:[^;]+;base64,(.+)$/);
          if (matches) {
            fs.writeFileSync(path.join(assetsDir, asset.name), Buffer.from(matches[1], 'base64'));
          }
        }
      }
    }

    const readme = `${settings.projectName || 'My Game'}
${'='.repeat((settings.projectName || 'My Game').length)}

Made with Nodeify - Visual Node-Based Game Engine

To play: Run Game.exe

Settings:
  Fullscreen: ${settings.fullscreen ? 'Yes' : 'No'}
  Window Title: ${settings.windowTitle || settings.projectName || 'My Game'}
`;
    fs.writeFileSync(path.join(exportDir, 'README.txt'), readme);

    const playerBuildDir = path.join(__dirname, 'dist', 'player-build', 'win-unpacked');
    const unpackedDir = path.join(__dirname, 'dist', 'win-unpacked');
    const sourceDir = fs.existsSync(playerBuildDir) ? playerBuildDir : unpackedDir;
    if (fs.existsSync(sourceDir)) copyDirSync(sourceDir, exportDir);

    return { success: true, path: exportDir };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('check-for-updates', () => {
  return autoUpdater.checkForUpdates().catch(() => null);
});

ipcMain.handle('get-version', () => {
  return app.getVersion();
});

ipcMain.handle('download-update', () => {
  return autoUpdater.downloadUpdate().catch(() => null);
});

ipcMain.handle('install-update', () => {
  autoUpdater.quitAndInstall();
});
