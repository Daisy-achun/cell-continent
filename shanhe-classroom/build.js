// Bundles 山河课堂:
// - dist/index.html + dist/assets/{chrome.js,game.js}  ← 小红书小工具可用（脚本外置）
// - dist/shanhe.html（抖音 Skill 单文件，内联脚本）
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
  target: 'es2017',
  outfile: path.join(assets, 'game.js'),
  legalComments: 'none',
});

fs.copyFileSync(path.join(root, 'index.html'), path.join(dist, 'index.html'));
fs.copyFileSync(path.join(root, 'assets/chrome.js'), path.join(assets, 'chrome.js'));
for (const f of ['preview.png', 'metadata.jsonl']) {
  fs.copyFileSync(path.join(root, f), path.join(dist, f));
}

// Single-file HTML for Douyin Skill ZIP (inline scripts OK there)
const tags = '<script src="./assets/chrome.js"></script>\n<script src="./assets/game.js"></script>';
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!html.includes(tags) && !html.includes('assets/game.js')) {
  throw new Error('expected chrome.js + game.js script tags in index.html');
}
const chrome = fs.readFileSync(path.join(assets, 'chrome.js'), 'utf8');
const js = fs.readFileSync(path.join(assets, 'game.js'), 'utf8');
const inlined = `<script>\n${chrome}\n${js}\n</script>`;
if (html.includes(tags)) html = html.split(tags).join(inlined);
else {
  html = html
    .replace(/<script src="\.\/assets\/chrome\.js"><\/script>\s*/g, '')
    .split('<script src="./assets/game.js"></script>')
    .join(inlined);
}
fs.writeFileSync(path.join(dist, 'shanhe.html'), html);

const kb = (n) => (n / 1024).toFixed(0);
const files = [
  'index.html',
  'preview.png',
  'metadata.jsonl',
  path.join('assets', 'chrome.js'),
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
