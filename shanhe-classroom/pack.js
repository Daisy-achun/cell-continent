// Zip dist/ for Douyin upload as「山河课堂.zip」(gitignored via *.zip).
// Allowed root entries ONLY: index.html, preview.png, metadata.jsonl, assets/
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = __dirname;
const dist = path.join(root, 'dist');
const out = path.join(root, '山河课堂.zip');
const rootFiles = ['index.html', 'preview.png', 'metadata.jsonl'];
const assetFile = path.join('assets', 'game.js');

for (const f of ['preview.png', 'metadata.jsonl']) {
  fs.copyFileSync(path.join(root, f), path.join(dist, f));
}

for (const f of [...rootFiles, assetFile]) {
  if (!fs.existsSync(path.join(dist, f))) {
    console.error(`dist/${f} missing. Run: npm run build`);
    process.exit(1);
  }
}

// Guard: no leftover game.js at zip root
if (fs.existsSync(path.join(dist, 'game.js'))) {
  fs.rmSync(path.join(dist, 'game.js'));
}

fs.rmSync(out, { force: true });
const r = spawnSync(
  'zip',
  ['-qr', out, ...rootFiles, 'assets'],
  { cwd: dist, stdio: 'inherit' },
);
if (r.status !== 0) {
  console.error('zip failed');
  process.exit(r.status || 1);
}

const kb = (fs.statSync(out).size / 1024).toFixed(0);
console.log(`wrote ${path.basename(out)} (${kb} KB)`);
console.log('zip root: index.html, preview.png, metadata.jsonl, assets/');
