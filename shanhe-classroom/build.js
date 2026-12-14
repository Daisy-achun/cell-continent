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

const kb = (n) => (n / 1024).toFixed(0);
const htmlSize = fs.statSync(path.join(dist, 'index.html')).size;
const jsSize = fs.statSync(path.join(dist, 'game.js')).size;
console.log('dist/index.html', kb(htmlSize), 'KB');
console.log('dist/game.js', kb(jsSize), 'KB');
console.log('dist total', kb(htmlSize + jsSize), 'KB');
