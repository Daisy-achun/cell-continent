// Static server for shanhe-classroom/dist/ (mirrors tools/serve.js, fixed port).
const http = require('http');
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'shanhe-classroom', 'dist');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};
const port = Number(process.env.PORT || 8081);

if (!fs.existsSync(path.join(dir, 'index.html'))) {
  console.error('Missing shanhe-classroom/dist/index.html — run: cd shanhe-classroom && npm run build');
  process.exit(1);
}

http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const f = path.join(dir, urlPath);
  if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404);
    return res.end('Not found');
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(port, '127.0.0.1', () => {
  console.log(`山河课堂 → http://127.0.0.1:${port}/`);
});
