// Zip dist/ for Douyin / static-host upload. Output goes next to this file as
// shanhe-classroom-dist.zip (gitignored via *.zip). Contents are the files
// inside dist/, with index.html at the zip root — same idea as uploading 细胞大陆's dist/.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = __dirname;
const dist = path.join(root, 'dist');
const out = path.join(root, 'shanhe-classroom-dist.zip');

if (!fs.existsSync(path.join(dist, 'index.html')) || !fs.existsSync(path.join(dist, 'game.js'))) {
  console.error('dist/ is incomplete. Run: npm run build');
  process.exit(1);
}

fs.rmSync(out, { force: true });
const r = spawnSync('zip', ['-qr', out, 'index.html', 'game.js'], { cwd: dist, stdio: 'inherit' });
if (r.status !== 0) {
  console.error('zip failed');
  process.exit(r.status || 1);
}

const kb = (fs.statSync(out).size / 1024).toFixed(0);
console.log(`wrote ${path.basename(out)} (${kb} KB)`);
console.log('Upload this zip, or unzip and upload the folder whose root contains index.html.');
