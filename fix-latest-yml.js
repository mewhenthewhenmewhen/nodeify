const fs = require('fs');
const path = require('path');

const pkg = require('./package.json');
const version = pkg.version;
const exeName = `Nodeify-Setup-${version}.exe`;
const downloadUrl = `https://github.com/mewhenthewhenmewhen/nodeify/releases/download/v${version}/${exeName}`;

// Fix latest.yml with full download URL
const ymlPath = path.join(__dirname, 'dist', 'latest.yml');
if (fs.existsSync(ymlPath)) {
  let yml = fs.readFileSync(ymlPath, 'utf-8');
  // Replace relative url with full URL
  yml = yml.replace(/url: .+/, `url: ${downloadUrl}`);
  fs.writeFileSync(ymlPath, yml);
  console.log(`Fixed latest.yml: url -> ${downloadUrl}`);
} else {
  console.log('No latest.yml found');
}
