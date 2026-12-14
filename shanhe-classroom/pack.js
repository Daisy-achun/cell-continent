// Pack Skill delivery ZIP (creative-html-assistant):
// ZIP root ONLY: index.html, preview.png, metadata.jsonl
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const root = __dirname;
const dist = path.join(root, 'dist');

execFileSync(process.execPath, [path.join(root, 'build.js')], {
  stdio: 'inherit',
  cwd: root,
});

const metaPath = path.join(root, 'metadata.jsonl');
const previewPath = path.join(root, 'preview.png');
const single = path.join(dist, 'shanhe.html');
for (const p of [metaPath, previewPath, single]) {
  if (!fs.existsSync(p)) throw new Error(`missing ${p}`);
}

const lines = fs.readFileSync(metaPath, 'utf8').trim().split(/\n/);
if (lines.length !== 1) throw new Error('metadata.jsonl must contain exactly one JSON line');
const meta = JSON.parse(lines[0]);
if (!meta.name || !meta.description) {
  throw new Error('metadata.jsonl needs non-empty name and description');
}

// preview must be exact 16:9 (宽×9 = 高×16)
const dim = spawnSync(
  'python3',
  [
    '-c',
    'from PIL import Image; import sys; i=Image.open(sys.argv[1]); print(i.size[0], i.size[1])',
    previewPath,
  ],
  { encoding: 'utf8' },
);
if (dim.status !== 0) {
  console.error(dim.stderr || dim.stdout);
  throw new Error('cannot read preview.png dimensions');
}
const [pw, ph] = dim.stdout.trim().split(/\s+/).map(Number);
if (pw * 9 !== ph * 16) {
  throw new Error(`preview.png must be 16:9 (宽×9=高×16), got ${pw}x${ph}`);
}

const outDir = path.join(dist, 'skill-pack');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(single, path.join(outDir, 'index.html'));
fs.copyFileSync(previewPath, path.join(outDir, 'preview.png'));
fs.copyFileSync(metaPath, path.join(outDir, 'metadata.jsonl'));

const zipName = String(meta.name).replace(/[\\/]+/g, '_') + '.zip';
const zipPath = path.join(root, zipName);
fs.rmSync(zipPath, { force: true });
const r = spawnSync(
  'zip',
  ['-qr', '-X', zipPath, 'index.html', 'preview.png', 'metadata.jsonl'],
  { cwd: outDir, stdio: 'inherit' },
);
if (r.status !== 0) {
  console.error('zip failed');
  process.exit(r.status || 1);
}

const kb = (fs.statSync(zipPath).size / 1024).toFixed(0);
console.log(`wrote ${zipName} (${kb} KB)`);
console.log('zip root: index.html, preview.png, metadata.jsonl');
