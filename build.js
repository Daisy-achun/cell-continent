// Bundles the game into dist/: index.html + game.js (three.js included) + art/ (the drawings on the cards, fetched one at a time when a card opens)
const esbuild = require('esbuild'), fs = require('fs');
fs.mkdirSync('dist', { recursive: true });
esbuild.buildSync({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2017', outfile: 'dist/game.js', legalComments: 'none' });
fs.copyFileSync('index.html', 'dist/index.html');
fs.copyFileSync('rotate.js', 'dist/rotate.js');
fs.rmSync('dist/art', { recursive: true, force: true }); fs.cpSync('art', 'dist/art', { recursive: true });
console.log('dist/game.js', (fs.statSync('dist/game.js').size / 1024).toFixed(0), 'KB');
