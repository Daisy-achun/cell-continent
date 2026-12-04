// The ledger (after cold-smoke's tools/perf): what the game costs, measured the same way every time and written to docs/LEDGER.md.
//   node tools/ledger.js
// What it can measure without a phone: download size, time until the title can be tapped (with the processor slowed 4x, about a
// mid-range phone), how much is drawn per frame at each level, and how long one frame of game logic takes.
// What it cannot measure: frames per second. That needs a real GPU; here the picture is drawn by software.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), zlib = require('zlib'), serve = require('./serve.js');
const kb = (n) => (n / 1024).toFixed(0) + ' KB';
(async () => {
  const dist = path.join(__dirname, '..', 'dist'), files = ['index.html', 'game.js'].map((f) => { const b = fs.readFileSync(path.join(dist, f)); return { f, raw: b.length, gz: zlib.gzipSync(b, { level: 9 }).length, br: zlib.brotliCompressSync(b).length }; });
  const art = fs.readdirSync(path.join(dist, 'art')).map((f) => fs.statSync(path.join(dist, 'art', f)).size), artSum = art.reduce((a, n) => a + n, 0);
  const srv = await serve();
  const rows = [];
  for (const q of [0, 1, 2]) {
    // a new browser for every level: in a shared one, the level before is still being torn down while this one starts, and its start time came out twice too long
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const cx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }), p = await cx.newPage();
    const logs = []; p.on('console', (m) => { if (/world built/.test(m.text())) logs.push(m.text()); }); p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
    const cdp = await cx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t0 = Date.now(); await p.goto(`${srv.url}?quality=${q}&step=1`);
    await p.waitForFunction(() => window.__nv && window.__nv.G.mode === 'title', null, { timeout: 240000 });
    const boot = Date.now() - t0, built = +(/built in (\d+)/.exec(logs[0] || '') || [0, 0])[1];
    const r = await p.evaluate(() => {
      const n = window.__nv, out = {}; n.step(0.5, 3); out.title = n.info(); n.startGame();
      n.step(1 / 30, 135); out.dive = n.info(); n.step(1 / 30, 133); out.touchdown = n.info(); n.step(1 / 30, 70); out.play = n.info();
      { const N = n.NUC, u = 3, x = N.c.x + u * Math.cos(N.gateAz), z = N.c.z + u * Math.sin(N.gateAz); n.warp(x, z, Math.atan2(x - N.c.x, z - N.c.z)); n.step(1 / 30, 45); out.nucleus = n.info(); }
      { n.warp(-28, 5, -Math.PI / 2, 62); n.keys.add(' '); n.step(1 / 30, 60); out.high = n.info(); n.keys.delete(' '); }
      const t = performance.now(); n.tickOnly(1 / 60, 120); out.tickMs = (performance.now() - t) / 120;
      out.buffer = [n.renderer.domElement.width, n.renderer.domElement.height]; return out;
    });
    rows.push({ q, boot, built, ...r }); await cx.close(); await b.close();
  }
  srv.close();
  const L = ['# Ledger', '', `Measured ${new Date().toISOString().slice(0, 10)} by \`node tools/ledger.js\` (headless Chromium, software drawing, processor slowed 4x, 390 x 844 at 3x).`, '',
    '## Download', '', '| file | size | gzip | brotli |', '|---|---|---|---|', ...files.map((f) => `| ${f.f} | ${kb(f.raw)} | ${kb(f.gz)} | ${kb(f.br)} |`),
    `| **to start** | ${kb(files.reduce((a, f) => a + f.raw, 0))} | ${kb(files.reduce((a, f) => a + f.gz, 0))} | ${kb(files.reduce((a, f) => a + f.br, 0))} |`,
    `| art/ (${art.length} pictures: one drawing fetched per card opened, one sheet of small ones for the codex; largest ${kb(Math.max(...art))}) | ${kb(artSum)} | already compressed | |`,
    `| **everything** | ${kb(files.reduce((a, f) => a + f.raw, 0) + artSum)} | ${kb(files.reduce((a, f) => a + f.gz, 0) + artSum)} | ${kb(files.reduce((a, f) => a + f.br, 0) + artSum)} |`, '',
    '## Start', '', '| level | page open to title ready | of which building the world | drawing buffer |', '|---|---|---|---|',
    ...rows.map((r) => `| ${['高', '均衡', '流畅'][r.q]} | ${(r.boot / 1000).toFixed(1)} s | ${(r.built / 1000).toFixed(1)} s | ${r.buffer.join(' x ')} |`), '',
    '## Drawn per frame (all passes, shadows included)', '', '| level | title | dive | touchdown | play | in the nucleus | 60 m up |', '|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${['高', '均衡', '流畅'][r.q]} | ${['title', 'dive', 'touchdown', 'play', 'nucleus', 'high'].map((k) => `${(r[k].tris / 1000).toFixed(0)}k tris, ${r[k].calls} calls`).join(' | ')} |`), '',
    '## Game logic', '', `One frame of logic (no drawing) with the processor slowed 4x: ${rows.map((r) => r.tickMs.toFixed(2) + ' ms').join(' / ')} (budget at 60 fps: 16.7 ms).`, '',
    'Frames per second are not in this table: they need a real GPU. On a phone, open the game and read the level it settles at in 帮助 → 画质.', ''];
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'LEDGER.md'), L.join('\n')); console.log(L.join('\n'));
})();
