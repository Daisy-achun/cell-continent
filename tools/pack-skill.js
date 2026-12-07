// Builds dist/cell-continent.html then packs the Skill delivery ZIP
// (index.html + preview.png + metadata.jsonl at the ZIP root).
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
execFileSync(process.execPath, [path.join(root, 'build.js')], { stdio: 'inherit', cwd: root });

const metaPath = path.join(root, 'metadata.jsonl');
const previewPath = path.join(root, 'preview.png');
const single = path.join(root, 'dist', 'cell-continent.html');
for (const p of [metaPath, previewPath, single]) {
  if (!fs.existsSync(p)) throw new Error(`missing ${p}`);
}

const line = fs.readFileSync(metaPath, 'utf8').trim().split(/\n/);
if (line.length !== 1) throw new Error('metadata.jsonl must contain exactly one JSON line');
const meta = JSON.parse(line[0]);
if (!meta.name || !meta.description) throw new Error('metadata.jsonl needs non-empty name and description');

const outDir = path.join(root, 'dist', 'skill-pack');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(single, path.join(outDir, 'index.html'));
fs.copyFileSync(previewPath, path.join(outDir, 'preview.png'));
fs.copyFileSync(metaPath, path.join(outDir, 'metadata.jsonl'));

const zipName = String(meta.name).replace(/[\\/]+/g, '_') + '.zip';
const zipPath = path.join(root, 'dist', zipName);
fs.rmSync(zipPath, { force: true });
execFileSync('zip', ['-r', '-X', zipPath, 'index.html', 'preview.png', 'metadata.jsonl'], {
  cwd: outDir,
  stdio: 'inherit',
});
console.log('packed', zipPath, `(${(fs.statSync(zipPath).size / 1024 / 1024).toFixed(2)} MB)`);
