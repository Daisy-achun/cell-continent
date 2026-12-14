// Zip dist/ for Douyin upload. Output: shanhe-classroom-dist.zip (gitignored).
// Root must contain: index.html, game.js, preview.png, metadata.jsonl
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = __dirname;
const dist = path.join(root, 'dist');
const out = path.join(root, 'shanhe-classroom-dist.zip');
const required = ['index.html', 'game.js', 'preview.png', 'metadata.jsonl'];

for (const f of ['preview.png', 'metadata.jsonl']) {
  fs.copyFileSync(path.join(root, f), path.join(dist, f));
}

for (const f of required) {
  if (!fs.existsSync(path.join(dist, f))) {
    console.error(`dist/${f} missing. Run: npm run build`);
    process.exit(1);
  }
}

fs.rmSync(out, { force: true });
const r = spawnSync('zip', ['-qr', out, ...required], { cwd: dist, stdio: 'inherit' });
if (r.status !== 0) {
  console.error('zip failed');
  process.exit(r.status || 1);
}

const kb = (fs.statSync(out).size / 1024).toFixed(0);
console.log(`wrote ${path.basename(out)} (${kb} KB)`);
console.log('zip root:', required.join(', '));
