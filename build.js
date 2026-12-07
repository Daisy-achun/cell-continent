// Bundles the game into dist/: index.html + game.js (three.js included) + art/ (the drawings on the cards, fetched one at a time when a card opens)
// Also writes dist/cell-continent.html: one self-contained file you can open with a double-click (no server).
const esbuild = require('esbuild'), fs = require('fs'), path = require('path');
fs.mkdirSync('dist', { recursive: true });
esbuild.buildSync({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'dist/game.js', legalComments: 'none' });
fs.copyFileSync('index.html', 'dist/index.html');
fs.rmSync('dist/art', { recursive: true, force: true }); fs.cpSync('art', 'dist/art', { recursive: true });
fs.rmSync('dist/fonts', { recursive: true, force: true }); fs.cpSync('fonts', 'dist/fonts', { recursive: true });

let js = fs.readFileSync('dist/game.js', 'utf8');
let html = fs.readFileSync('dist/index.html', 'utf8');
for (const name of fs.readdirSync('art').filter((n) => n.endsWith('.webp')).sort((a, b) => b.length - a.length)) {
  const data = `data:image/webp;base64,${fs.readFileSync(path.join('art', name)).toString('base64')}`;
  // Only rewrite the quoted path strings from art.js (avoid accidental hits inside other text).
  const from = `"art/${name}"`;
  const to = `"${data}"`;
  if (!js.includes(from)) throw new Error(`missing ${from} in game.js`);
  js = js.split(from).join(to);
  html = html.split(from).join(to);
}
for (const name of fs.readdirSync('fonts').filter((n) => n.endsWith('.woff2')).sort((a, b) => b.length - a.length)) {
  const data = `data:font/woff2;base64,${fs.readFileSync(path.join('fonts', name)).toString('base64')}`;
  const from = `./fonts/${name}`;
  if (!html.includes(from)) throw new Error(`missing ${from} in index.html`);
  html = html.split(from).join(data);
}
const tag = '<script src="./game.js"></script>';
if (!html.includes(tag)) throw new Error('expected game.js script tag in index.html');
// split/join, not String.replace: minified JS contains $& and friends, which replace would expand
html = html.split(tag).join(`<script>\n${js}\n</script>`);
fs.writeFileSync('dist/cell-continent.html', html);
console.log('dist/game.js', (fs.statSync('dist/game.js').size / 1024).toFixed(0), 'KB');
console.log('dist/cell-continent.html', (fs.statSync('dist/cell-continent.html').size / 1024 / 1024).toFixed(2), 'MB (open this file directly)');
