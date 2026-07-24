const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const playerDir = path.join(__dirname, 'player');
const distDir = path.join(__dirname, 'dist');
const playerDistDir = path.join(distDir, 'player-build');

const electronVersion = require(path.join(__dirname, 'node_modules', 'electron', 'package.json')).version;
console.log(`Using electron ${electronVersion}`);

const engineFiles = [
  'src/engine/entities.js',
  'src/engine/audio.js',
  'src/engine/input.js',
  'src/engine/physics.js',
  'src/engine/renderer.js',
  'src/engine/core.js',
  'src/nodes/definitions.js',
  'src/nodes/extensions.js',
  'src/nodes/graph.js',
];

let engineBundle = '';
for (const file of engineFiles) {
  const fullPath = path.join(__dirname, file);
  if (fs.existsSync(fullPath)) {
    engineBundle += `\n// === ${file} ===\n`;
    engineBundle += fs.readFileSync(fullPath, 'utf-8');
    engineBundle += '\n';
  } else {
    console.warn(`Warning: ${file} not found`);
  }
}

const htmlTemplate = fs.readFileSync(path.join(playerDir, 'index.html'), 'utf-8');
const bundledHtml = htmlTemplate.replace('%ENGINE_BUNDLE%', engineBundle);
const bundledDir = path.join(distDir, 'player-bundled');
if (!fs.existsSync(bundledDir)) fs.mkdirSync(bundledDir, { recursive: true });
fs.writeFileSync(path.join(bundledDir, 'index.html'), bundledHtml);
console.log('Engine bundled into player HTML');

const playerPkg = {
  name: 'nodeify-game',
  version: '1.0.0',
  main: 'main.js',
};

fs.writeFileSync(path.join(bundledDir, 'package.json'), JSON.stringify(playerPkg, null, 2));
fs.copyFileSync(path.join(playerDir, 'main.js'), path.join(bundledDir, 'main.js'));
fs.copyFileSync(path.join(playerDir, 'preload.js'), path.join(bundledDir, 'preload.js'));

const builderConfig = {
  appId: 'com.nodeify.game',
  productName: 'Game',
  directories: { output: path.relative(bundledDir, playerDistDir) },
  files: ['main.js', 'preload.js', 'index.html'],
  win: { target: 'dir' },
  electronVersion,
};

fs.writeFileSync(path.join(bundledDir, 'electron-builder.json'), JSON.stringify(builderConfig, null, 2));
console.log('Wrote player config files');

console.log('Building player exe...');
try {
  execSync('npx electron-builder --win --dir --config electron-builder.json', {
    cwd: bundledDir,
    stdio: 'inherit',
  });
  console.log(`Player built to ${playerDistDir}`);
} catch (e) {
  console.error('Player build failed:', e.message);
  process.exit(1);
}
