// Wallpaper check (after cold-smoke's tools/pick-shot.js): plays a moment with the game stepped by hand, so the frames are the same
// on any machine, and saves stills with the interface hidden, at a phone's own resolution, tall and wide.
//   node tools/shots.js 1            moment 1, the landing: shots/m1_<portrait|landscape>_<seconds>.png
//   node tools/shots.js 2            moment 2, into the nucleus: shots/m2_<portrait|landscape>_<n>_<name>.png
//   node tools/shots.js 3            moment 3, over the land: shots/m3_<portrait|landscape>_<n>_<name>.png
//   node tools/shots.js 1 --quality 2   the same at the lowest level
// Needs Playwright with Chromium (npm i -D playwright && npx playwright install chromium). No GPU is needed.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), serve = require('./serve.js');
const MOMENTS = {
  // seconds into the landing: past the lens, the land ahead, over the wall, the retro burn, touchdown, dust and wave, controls handed over
  1: { name: 'landing', times: [1.0, 3.0, 4.5, 7.3, 8.6, 8.95, 9.5, 10.7] },
  // Into the nucleus. The astronaut is walked by the same code as the left stick. Places are given as [u, w]: metres from the middle
  // of the nucleus, u out through the gateway and w to the left of someone walking in.
  //   at: put the astronaut there, facing `look`    go: walk to a place    pitch: tilt the lens (0.26 is the game's own)
  2: { name: 'nucleus', steps: [
    { at: [25, 1], look: [0, 0], shot: 'approach' },                 // from the cytoplasm: the gateway, lights inside
    { go: [15.5, 0], shot: 'threshold' },                            // between the two cut faces of the envelope
    { go: [8.5, 0], shot: 'stepping-in' },                           // the edge of the dome overhead
    { go: [3.2, 0], shot: 'inside' },                                // under the dome: pores overhead, beads at the feet, the nucleolus ahead
    { go: [0.6, 0], pitch: 0.08, shot: 'looking-up' },
    { at: [3.5, 6.5], look: [-6.8, 0], shot: 'from-the-left' },
    { at: [6, -1], look: [17, 0.5], shot: 'looking-back' },           // the way out: the land and the nebula through the gateway
  ] },
  // Over the land. Places are world metres [x, z]; the astronaut is driven with the same keys as a player ('w' forward, ' ' jump).
  //   warp: [x, z, facing in degrees]   keys + t: hold these keys for t seconds   lens: { yaw (degrees), pitch, dist }   still: seconds to wait first
  3: { name: 'flight', steps: [
    { warp: [-63.6, 5, -90], keys: 'w', t: 0.2, shot: 'the-folds' },             // running at the blue folds, the nucleus behind them
    { keys: 'w ', t: 0.1 }, { keys: 'w', t: 1.7, shot: 'first-bounce' },           // a jump onto the outer rim: it throws the astronaut up
    { keys: 'w', t: 1.0, shot: 'between-the-folds' },                              // the top of the arc, over the gap between two folds
    { keys: 'w', t: 1.0, shot: 'second-bounce' },
    { keys: 'w ', t: 1.5, shot: 'ignition' },                                      // jump held: the pack lights
    { keys: ' ', t: 1.6, shot: 'climbing' },
    { keys: ' ', t: 2.2, shot: 'over-the-land' },                                  // the lens has fallen back: the whole land, the nebula behind
    { lens: { pitch: 0.62 }, keys: ' ', t: 2.4, shot: 'looking-down' },
    { lens: { yaw: 62, pitch: 0.36, dist: 4.2 }, keys: '', t: 2.9, shot: 'the-way-down' },   // let go: a slow fall, seen from in front
  ] },
};
const PHONE = { portrait: [390, 844], landscape: [844, 390] }, DPR = 3;      // 1170 x 2532, an iPhone 12's screen
(async () => {
  const id = process.argv[2] || '1', M = MOMENTS[id]; if (!M) { console.error('no such moment: ' + id); process.exit(1); }
  const q = process.argv.includes('--quality') ? process.argv[process.argv.indexOf('--quality') + 1] : '0';
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
  const out = path.join(__dirname, '..', 'shots'); fs.mkdirSync(out, { recursive: true });
  const srv = await serve(), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [o, [w, h]] of Object.entries(PHONE)) {
    if (only && only !== o) continue;
    const cx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true }), p = await cx.newPage();
    p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
    await p.goto(`${srv.url}?quality=${q}&dpr=${DPR}&step=1`);
    await p.waitForFunction(() => window.__nv && window.__nv.G.mode === 'title', null, { timeout: 240000 });
    await p.evaluate(() => { document.body.classList.add('noui'); const st = document.createElement('style'); st.textContent = 'body.noui #hud>#ui-back{opacity:0!important}'; document.head.appendChild(st); const n = window.__nv; n.step(0.5, 3); n.startGame(); });
    const save = async (name) => { const f = path.join(out, `m${id}_${o}_${name}.png`); await p.screenshot({ path: f }); console.log(path.relative(process.cwd(), f)); };
    if (M.times) {
      let now = 0;
      for (const t of M.times) {
        const n = Math.max(1, Math.round((t - now) * 30)); now += n / 30;
        await p.evaluate(([n]) => { const g = window.__nv; g.step(1 / 30, n); if (g.G.mode === 'play') { g.togglePhoto(true); g.step(0, 1); } }, [n]);
        await save(t.toFixed(2));
      }
    } else {
      await p.waitForTimeout(1500);                                   // the title page fades out in real time
      let i = 0;
      for (const s of M.steps) {
        await p.evaluate((s) => {
          const g = window.__nv, N = g.NUC, c = Math.cos(N.gateAz), sn = Math.sin(N.gateAz), W = ([u, w]) => [N.c.x + u * c - w * sn, N.c.z + u * sn + w * c];
          const face = (x, z) => Math.atan2(-(x - g.player.p.x), -(z - g.player.p.z));
          if (s.warp || s.keys !== undefined || s.lens) {                 // moment 3: world places, the player's own keys
            if (s.warp) { g.warp(s.warp[0], s.warp[1], s.warp[2] * Math.PI / 180); g.togglePhoto(true); }
            if (s.lens) { if (s.lens.yaw !== undefined) g.cam.yaw = s.lens.yaw * Math.PI / 180; if (s.lens.pitch !== undefined) g.cam.pitch = s.lens.pitch; if (s.lens.dist) g.cam.dist = s.lens.dist; }
            if (s.keys !== undefined) { g.keys.clear(); for (const k of s.keys) g.keys.add(k); }       // the keys stay down for the still: a lit jetpack is photographed lit
            g.tickOnly(1 / 30, Math.round(((s.t || 0) + (s.still || 0)) * 30)); g.step(0, 1); return;
          }
          if (s.at) { const [x, z] = W(s.at), [lx, lz] = W(s.look); g.warp(x, z, Math.atan2(-(lx - x), -(lz - z))); g.togglePhoto(true); }
          if (s.go) { const [x, z] = W(s.go); g.keys.add('w'); for (let t = 0; t < 12 && Math.hypot(x - g.player.p.x, z - g.player.p.z) > 0.7; t += 1 / 30) { g.cam.yaw = face(x, z); g.tickOnly(1 / 30, 1); } g.keys.delete('w'); }
          if (s.pitch !== undefined) g.cam.pitch = s.pitch;
          g.step(1 / 30, 60);                                         // two seconds standing still: the lens and the light settle
        }, s);
        if (s.shot) await save(`${++i}_${s.shot}`);
      }
    }
    await cx.close();
  }
  await b.close(); srv.close();
})();
