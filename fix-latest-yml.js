const fs = require('fs');
const path = require('path');

const pkg = require('./package.json');
const version = pkg.version;

// electron-builder NSIS produces "Nodeify Setup X.X.X.exe" (spaces),
// GitHub converts spaces to dots in asset names → "Nodeify.Setup.X.X.X.exe"
const assetName = `Nodeify.Setup.${version}.exe`;
const downloadUrl = `https://github.com/mewhenthewhenmewhen/nodeify/releases/download/v${version}/${assetName}`;

// Fix latest.yml with full download URL and correct path
const ymlPath = path.join(__dirname, 'dist', 'latest.yml');
if (fs.existsSync(ymlPath)) {
  let yml = fs.readFileSync(ymlPath, 'utf-8');
  // Replace relative url with full URL
  yml = yml.replace(/url: .+/, `url: ${downloadUrl}`);
  // Fix path field too
  yml = yml.replace(/path: .+/, `path: ${assetName}`);
  fs.writeFileSync(ymlPath, yml);
  console.log(`Fixed latest.yml: url -> ${downloadUrl}`);
} else {
  console.log('No latest.yml found');
}
