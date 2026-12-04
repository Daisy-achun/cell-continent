// How much this device is asked to draw (after cold-smoke's 00c_quality.js).
// geo: how much coarser the clay is meshed (1.38 = about half the triangles); shadowEvery: the shadow picture is redrawn every n-th frame.
// Three levels. 高 is the game as designed. A weaker phone starts lower, and any device that cannot hold its frame rate steps
// down by itself: first the picture is drawn a little smaller, then a level down. The level it settles at is remembered.
//   ?quality=0|1|2 forces a level (and switches the governor off): used by the screenshot tools.
const LEVELS = [
  { name: '高',  maxDpr: 2,    maxPx: 3.3e6, shadow: 2048, ao: true,  blur: true,  grade: true,  msaa: 4, physical: true,  fastBump: false, motes: 1,   floor: 0.75, geo: 1,    shadowEvery: 1 },
  { name: '均衡', maxDpr: 1.5,  maxPx: 1.7e6, shadow: 1536, ao: false, blur: false, grade: true,  msaa: 4, physical: false, fastBump: true,  motes: 0.6, floor: 0.75, geo: 1.18, shadowEvery: 2 },
  { name: '流畅', maxDpr: 1.1,  maxPx: 0.9e6, shadow: 1024, ao: false, blur: false, grade: false, msaa: 2, physical: false, fastBump: true,  motes: 0.35, floor: 0.7, geo: 1.38, shadowEvery: 3 },
];
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } };
const KP = 'cc.q.pick', KA = 'cc.q.auto';
const handheld = () => !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);

function gpuName() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return '';
    const x = gl.getExtension('WEBGL_debug_renderer_info'), s = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return String(s || '');
  } catch (e) { return ''; }
}
// the GPU's name sorted into a first guess; only phones are guessed down
function classify(name, phone) {
  if (!phone) return [0, 'computer'];
  const s = name.toLowerCase(); let m;
  if ((m = /adreno[^0-9]*(\d{3})/.exec(s))) { const n = +m[1]; return [n >= 730 ? 0 : n >= 640 ? 1 : 2, 'adreno ' + n]; }
  if (/immortalis|mali-g(7[1-9]\d|9\d\d)/.test(s)) return [0, 'mali high'];
  if (/mali-g(7[678]|68|6[12]\d)/.test(s)) return [1, 'mali mid'];
  if (/mali|powervr|img |ge8|bxm/.test(s)) return [2, 'mali/powervr low'];
  if (/apple/.test(s)) return [1, 'apple'];          // the page cannot tell an old iPhone from a new one: start in the middle, the governor moves up
  return [1, 'unknown phone'];
}

export const Quality = { LEVELS, tier: 0, L: LEVELS[0], pick: 'auto', why: '', gpu: '', scale: 1, subs: [], forced: false };
const Q = Quality;
Q.decide = function () {
  const qs = new URLSearchParams(location.search), forced = qs.get('quality');
  const p = get(KP); Q.pick = p === '0' || p === '1' || p === '2' ? +p : 'auto';
  const phone = handheld(); Q.gpu = gpuName();
  let [g, why] = classify(Q.gpu, phone);
  if (phone && ((navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4)) { g = Math.max(g, 1); why += ', small memory/cpu'; }
  if (/swiftshader|llvmpipe|software/i.test(Q.gpu) && forced == null) { g = 2; why = 'software renderer'; }
  const a = get(KA), learned = a === '0' || a === '1' || a === '2' ? +a : null;
  Q.forced = forced != null && !!LEVELS[+forced];
  Q.tier = Q.forced ? +forced : Q.pick !== 'auto' ? Q.pick : learned != null ? learned : g;
  Q.why = Q.forced ? 'address' : Q.pick !== 'auto' ? 'picked' : learned != null ? 'remembered' : why;
  Q.L = LEVELS[Q.tier];
  return Q.tier;
};
Q.auto = () => Q.pick === 'auto' && !Q.forced;
function set(t, from) { t = Math.max(0, Math.min(LEVELS.length - 1, t | 0)); if (t === Q.tier) return false; Q.tier = t; Q.L = LEVELS[t]; Q.scale = 1; for (const f of Q.subs) f(t, from); return true; }
Q.on = (fn) => Q.subs.push(fn);
Q.select = (next) => { Q.pick = next; put(KP, next === 'auto' ? null : String(next)); if (next === 'auto') put(KA, null); const a = get(KA); if (!set(next !== 'auto' ? next : a != null ? +a : Q.tier, 'pick')) for (const f of Q.subs) f(Q.tier, 'pick'); };
Q.cycle = () => { const order = ['auto', 0, 1, 2]; Q.select(order[(order.indexOf(Q.pick) + 1) % order.length]); return Q.label(); };
Q.label = () => (Q.pick === 'auto' ? `自动（${LEVELS[Q.tier].name}）` : LEVELS[Q.pick].name);
// the drawing-buffer ratio for this window at this level and scale
//   ?dpr=3 draws at exactly that ratio (wallpaper screenshots at a phone's own resolution)
const FORCE_DPR = (() => { try { const v = +new URLSearchParams(location.search).get('dpr'); return v > 0 && v <= 4 ? v : 0; } catch (e) { return 0; } })();
Q.dpr = () => { if (FORCE_DPR) return FORCE_DPR; const L = Q.L, w = innerWidth, h = innerHeight; let d = Math.min(devicePixelRatio || 1, L.maxDpr); if (w * h * d * d > L.maxPx) d = Math.sqrt(L.maxPx / (w * h)); return Math.max(0.6, d * Q.scale); };

// The governor. Fed every drawn frame's time while the game is being played; decides once per 2 s window.
//   slow window (under 45 fps): draw smaller (x0.85) down to the level's floor, then step a level down and remember it.
//   after 30 s with room to spare (over 57 fps) and the picture drawn smaller: draw one notch bigger again.
const gov = { acc: 0, n: 0, slow: 0, fast: 0, log: [] };
Q.gov = gov;
Q.frame = function (dt) {
  if (!Q.auto() || document.hidden || dt > 0.25) return;
  gov.acc += dt; gov.n++;
  if (gov.acc < 2) return;
  const fps = gov.n / gov.acc; gov.acc = 0; gov.n = 0;
  if (fps < 45) { gov.slow++; gov.fast = 0; } else if (fps > 57) { gov.fast++; gov.slow = 0; } else { gov.slow = 0; gov.fast = 0; }
  if (gov.slow >= 2) {
    gov.slow = 0;
    if (Q.scale > Q.L.floor + 0.01) { Q.scale = Math.max(Q.L.floor, Q.scale * 0.85); gov.log.push('scale ' + Q.scale.toFixed(2)); for (const f of Q.subs) f(Q.tier, 'scale'); }
    else if (set(Q.tier + 1, 'gov')) { put(KA, String(Q.tier)); gov.log.push('tier ' + Q.tier); }
  } else if (gov.fast >= 15 && Q.scale < 0.99) { gov.fast = 0; Q.scale = Math.min(1, Q.scale / 0.85); gov.log.push('scale ' + Q.scale.toFixed(2)); for (const f of Q.subs) f(Q.tier, 'scale'); }
};
