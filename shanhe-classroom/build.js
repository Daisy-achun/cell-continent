// Bundles 山河课堂 into dist/: index.html + game.js (same upload shape as 细胞大陆)
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

esbuild.buildSync({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  outfile: path.join(dist, 'game.js'),
  legalComments: 'none',
});

fs.copyFileSync(path.join(root, 'index.html'), path.join(dist, 'index.html'));
for (const f of ['preview.png', 'metadata.jsonl']) {
  fs.copyFileSync(path.join(root, f), path.join(dist, f));
}

const kb = (n) => (n / 1024).toFixed(0);
const files = ['index.html', 'game.js', 'preview.png', 'metadata.jsonl'];
let total = 0;
for (const f of files) {
  const n = fs.statSync(path.join(dist, f)).size;
  total += n;
  console.log(`dist/${f}`, kb(n), 'KB');
}
console.log('dist total', kb(total), 'KB');
