// Bundles 山河课堂 for Skill / Douyin delivery:
// - dist/index.html + dist/assets/game.js (local serve)
// - dist/shanhe.html (single offline file with JS inlined)
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const dist = path.join(root, 'dist');
const assets = path.join(dist, 'assets');
fs.mkdirSync(assets, { recursive: true });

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

// Single-file HTML for Skill ZIP (inline script; no external assets/)
const tag = '<script src="./assets/game.js"></script>';
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!html.includes(tag)) {
  throw new Error('expected ./assets/game.js script tag in index.html');
}
const js = fs.readFileSync(path.join(assets, 'game.js'), 'utf8');
// split/join, not String.replace: minified JS may contain $& and friends
html = html.split(tag).join(`<script>\n${js}\n</script>`);
fs.writeFileSync(path.join(dist, 'shanhe.html'), html);

const kb = (n) => (n / 1024).toFixed(0);
const files = [
  'index.html',
  'preview.png',
  'metadata.jsonl',
  path.join('assets', 'game.js'),
  'shanhe.html',
];
let total = 0;
for (const f of files) {
  const n = fs.statSync(path.join(dist, f)).size;
  total += n;
  console.log(`dist/${f}`, kb(n), 'KB');
}
console.log('dist total', kb(total), 'KB');
