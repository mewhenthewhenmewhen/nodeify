const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) { console.error('Set GITHUB_TOKEN env var'); process.exit(1); }
const REPO = 'mewhenthewhenmewhen/nodeify';

function createRelease(version, notes) {
  const body = JSON.stringify({
    tag_name: `v${version}`,
    name: `Nodeify v${version}`,
    body: notes,
    draft: false,
    prerelease: false,
    generate_release_notes: false,
  });
  const tmpFile = path.join(__dirname, 'dist', '_release_body.json');
  fs.writeFileSync(tmpFile, body);
  const result = execSync(
    `curl -sL -X POST "https://api.github.com/repos/${REPO}/RELEASES" -H "Authorization: token ${TOKEN}" -H "Content-Type: application/json" --data @${tmpFile}`,
    { encoding: 'utf-8' }
  );
  fs.unlinkSync(tmpFile);
  const release = JSON.parse(result);
  console.log(`Release created: ${release.html_url}`);
  return release;
}

function uploadAsset(releaseId, filePath, assetName) {
  console.log(`Uploading ${assetName} (${(fs.statSync(filePath).size / 1024 / 1024).toFixed(1)}MB)...`);
  execSync(
    `curl -sL -X POST "https://uploads.github.com/repos/${REPO}/releases/${releaseId}/assets?name=${assetName}" -H "Authorization: token ${TOKEN}" -H "Content-Type: application/octet-stream" --data-binary "@${filePath}"`,
    { stdio: 'inherit' }
  );
  console.log(`Uploaded ${assetName}`);
}

module.exports = { createRelease, uploadAsset };

if (require.main === module) {
  const version = process.argv[2];
  if (!version) { console.error('Usage: node release.js <version>'); process.exit(1); }
  const notes = process.argv[3] || `Nodeify v${version}`;
  // electron-builder NSIS produces "Nodeify Setup X.X.X.exe" (spaces on disk)
  const diskName = `Nodeify Setup ${version}.exe`;
  const uploadName = `Nodeify.Setup.${version}.exe`; // GitHub converts spaces to dots
  const release = createRelease(version, notes);
  uploadAsset(release.id, path.join(__dirname, 'dist', 'latest.yml'), 'latest.yml');
  uploadAsset(release.id, path.join(__dirname, 'dist', diskName), uploadName);
  console.log('Done!');
}
