// Pack 小红书小工具 zip: root index.html + assets/ only (no inline scripts, no metadata.jsonl)
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const root = __dirname;
const dist = path.join(root, 'dist');
execFileSync(process.execPath, [path.join(root, 'build.js')], { stdio: 'inherit', cwd: root });

const outDir = path.join(dist, 'minitool-pack');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
fs.copyFileSync(path.join(dist, 'index.html'), path.join(outDir, 'index.html'));
fs.copyFileSync(path.join(dist, 'assets/chrome.js'), path.join(outDir, 'assets/chrome.js'));
fs.copyFileSync(path.join(dist, 'assets/game.js'), path.join(outDir, 'assets/game.js'));

const zipPath = path.join(root, '山河课堂-minitool.zip');
fs.rmSync(zipPath, { force: true });
const r = spawnSync('zip', ['-qr', '-X', zipPath, 'index.html', 'assets'], {
  cwd: outDir,
  stdio: 'inherit',
});
if (r.status !== 0) process.exit(r.status || 1);

// Guard: no inline <script> without src
const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) {
  console.error('FAIL: inline script found in minitool index.html');
  process.exit(1);
}
console.log('wrote', zipPath, (fs.statSync(zipPath).size / 1024).toFixed(0), 'KB');
