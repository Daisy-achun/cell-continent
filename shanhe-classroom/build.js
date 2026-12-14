// Bundles 山河课堂 into dist/ for Douyin upload:
// index.html + preview.png + metadata.jsonl + assets/game.js
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const dist = path.join(root, 'dist');
const assets = path.join(dist, 'assets');
fs.mkdirSync(assets, { recursive: true });

// Remove legacy flat game.js if present
fs.rmSync(path.join(dist, 'game.js'), { force: true });

esbuild.buildSync({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  outfile: path.join(assets, 'game.js'),
  legalComments: 'none',
});

fs.copyFileSync(path.join(root, 'index.html'), path.join(dist, 'index.html'));
for (const f of ['preview.png', 'metadata.jsonl']) {
  fs.copyFileSync(path.join(root, f), path.join(dist, f));
}

const kb = (n) => (n / 1024).toFixed(0);
const files = [
  'index.html',
  'preview.png',
  'metadata.jsonl',
  path.join('assets', 'game.js'),
];
let total = 0;
for (const f of files) {
  const n = fs.statSync(path.join(dist, f)).size;
  total += n;
  console.log(`dist/${f}`, kb(n), 'KB');
}
console.log('dist total', kb(total), 'KB');
