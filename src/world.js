// The cell continent: a plant cell of hand-pressed clay, big enough to walk on, floating in space.
// Few, chunky shapes after the clay reference: a thick green wall, orange cytoplasm, a purple nucleus with a quarter cut out,
// blue folded ER, a yellow-to-orange Golgi, a glossy pale vacuole, green chloroplasts and orange mitochondria cut open.
// Blobby and cut things are distance fields meshed at load (sdf.js); ropes and walls are sweeps. Colour and creases are baked.
// Units: the astronaut is ~1.8 tall; the continent is ~170 across. Structure follows the textbook; sizes and counts do not.
import * as THREE from 'three';
import { sd, lumps, meshSDF, sweep, tint, STATS } from './sdf.js';
import { clay, TEX } from './clay.js';
import { Quality } from './quality.js';
import { T } from './tune.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const QI = new THREE.Quaternion(), V1 = V(1, 1, 1), RAD = Math.PI / 180, YA = V(0, 1, 0), ZA = V(0, 0, 1);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const SPAWN = V(2, 0, 46);
export const NUC = { c: V(-22, 0.6, -16), r: 19, sy: 0.94, cy: 1, th: 2.6, gateAz: 69 * RAD, gateU: 8.5, gateHalf: 46 * RAD };   // centre (y is the floor inside), radius, squash, shell thickness; the gateway: its direction, how far from the axis it starts, half its opening
const nucD = (x, z) => Math.hypot(x - NUC.c.x, z - NUC.c.z);
const GC = Math.cos(NUC.gateAz), GS = Math.sin(NUC.gateAz), GA = Math.sin(NUC.gateHalf), GB = Math.cos(NUC.gateHalf);
// the gateway is a slice cut out of the dome toward the landing site. > 0 inside the slice: the distance to the nearer cut face (x, z from the centre of the nucleus)
const gateD = (lx, lz) => (lx * GC + lz * GS - NUC.gateU) * GA - Math.abs(lz * GC - lx * GS) * GB;
export const inNucleus = (x, z) => { const d = nucD(x, z); return d < NUC.r - NUC.th || (d < NUC.r - 0.6 && gateD(x - NUC.c.x, z - NUC.c.z) > 0); };
// 0 in the open, 1 well under the dome of the nucleus: main.js dims the light and moves the lens by it (moment 2)
export function underDome(x, y, z) {
  const d = nucD(x, z), ri = NUC.r - NUC.th; if (d >= ri) return 0;
  if (y > NUC.cy + NUC.sy * Math.sqrt(ri * ri - d * d) + 0.5) return 0;
  return sstep(ri, ri - 2, d) * sstep(1.5, -3.5, gateD(x - NUC.c.x, z - NUC.c.z));
}
export const REGIONS = [];
export const HEX = [];            // wall centre line, [x, z]
const NO = 240, CEN = [], CNRM = [], INNER = [];
const AX = 86, AZ = 70, WR = 4.9, WALK = 7.6;

// the palette (docs/LOOK.md)
export const PAL = {
  ground: '#e87d48', groundLo: '#cf5f3a', groundHi: '#f6a068',
  wallLo: '#184a1d', wall: '#286d27', wallHi: '#4a9a38', midLam: '#86ad42', midLamLo: '#4d7a2c', fibre: '#4a9c3a',
  membrane: '#c4d763', memLine: '#f2ecae',
  nucOut: '#7638b4', nucIn: '#b68ce8', nucLine: '#f6e7d6', nucFloor: '#caa5ee',
  nucDeep: '#5c38ac', nucFloorDeep: '#9a74d8', thread: '#f7ead8',
  pore: '#f2649f', poreHole: '#3a1a63', nucleolus: '#dc2f7a', nucleolusLo: '#a91f66', hetero: '#57288f',
  er: '#3a8bd0', erHi: '#6db6ee', ribo: '#e4443a',
  ser: '#a4e0b3', serHi: '#c9f0d0',
  golgi: ['#f8d248', '#f7ba3b', '#f49d31', '#ee812b', '#e76628'],
  vac: '#8fc2ef', vacHi: '#f4f9fc', vacWarm: '#f4ecd2', tonoplast: '#5c9fd0',
  chlOut: '#2c8a38', chlMid: '#58b648', chlIn: '#a9de7b', granum: '#2f9a45', lamella: '#86d94f', starch: '#f7f0d8',
  mitoOut: '#e55f37', mitoMid: '#f59468', matrix: '#f9c69c', crista: '#fce8c0',
  perox: '#e9b644', peroxIn: '#f6d981', crystal: '#fff6cf',
  bead: ['#1fa89c', '#f4c531', '#f47ba8', '#74c2f0'],
  tubule: '#3fa98b', actin: '#f6a493', pd: '#eef3bd',
  base: ['#2f7d2b', '#c06a48', '#e6a874', '#b55a4c', '#f0c08f', '#8a4f6a', '#6d4566'],
};

// ---------------------------------------------------------------- random
let seed = 20261204;
export const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();

const hills = (x, z) => 0.45 * Math.sin(x * 0.07 + 1) * Math.cos(z * 0.06) + 0.22 * Math.sin(x * 0.19 + z * 0.13);
export function groundY(x, z) {
  const d = nucD(x, z), h = hills(x, z);
  if (d > NUC.r + 1) return h;
  const w = sstep(NUC.r + 1, NUC.r - 2.5, d); return h + (NUC.c.y - h) * w;     // the floor of the nucleus is flat and a little raised
}
const _wi = { d: 0, nx: 0, nz: 0 };
// signed distance to the edge of the walkable ground (positive inside) and the outward direction at the nearest point
function wallInfo(x, z) {
  let best = 1e18, qx = 0, qz = 0, inside = false, sx = 0, sz = 0;
  for (let i = 0, j = NO - 1; i < NO; j = i++) {
    const ax = INNER[j][0], az = INNER[j][1], bx = INNER[i][0], bz = INNER[i][1];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
    const px = ax + ex * t, pz = az + ez * t, d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (d2 < best) { best = d2; qx = px; qz = pz; sx = ez; sz = -ex; }
  }
  const d = Math.sqrt(best); _wi.d = inside ? d : -d;
  if (d > 1e-5) { const k = inside ? 1 : -1; _wi.nx = k * (qx - x) / d; _wi.nz = k * (qz - z) / d; } else { const l = Math.hypot(sx, sz) || 1; _wi.nx = sx / l; _wi.nz = sz / l; }
  return _wi;
}
export function wallDist(x, z) { return wallInfo(x, z).d; }
// a point on the wall's centre line, t in [0, 1) going round from +x toward +z; off > 0 moves it inward
export function rimAt(t, off = 0) { const i = ((Math.round(t * NO) % NO) + NO) % NO; return { x: CEN[i][0] - CNRM[i][0] * off, z: CEN[i][1] - CNRM[i][1] * off, nx: CNRM[i][0], nz: CNRM[i][1] }; }

// ---------------------------------------------------------------- materials
export const M = {};

// ---------------------------------------------------------------- collision
const CELL = 3, hash = new Map();
const hk = (ix, iy, iz) => ((ix + 64) * 16384) + ((iy + 64) * 128) + (iz + 64);
export const sdfs = [];
export function addSph(x, y, z, r) { const k = hk(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)); let a = hash.get(k); if (!a) hash.set(k, a = []); a.push([x, y, z, r]); }
const _n = new THREE.Vector3();
function gradOf(f, p) { const e = 0.03; _n.set(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)); return _n.lengthSq() > 1e-12 ? _n.normalize() : _n.set(0, 1, 0); }
export function resolve(p, rad, v) {
  let best = -1;
  for (let it = 0; it < 3; it++) {
    const ix = Math.floor(p.x / CELL), iy = Math.floor(p.y / CELL), iz = Math.floor(p.z / CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const a = hash.get(hk(ix + dx, iy + dy, iz + dz)); if (!a) continue;
      for (const s of a) {
        const ex = p.x - s[0], ey = p.y - s[1], ez = p.z - s[2], d2 = ex * ex + ey * ey + ez * ez, rs = s[3] + rad;
        if (d2 >= rs * rs || d2 < 1e-10) continue;
        const d = Math.sqrt(d2), pen = rs - d, nx = ex / d, ny = ey / d, nz = ez / d;
        p.x += nx * pen; p.y += ny * pen; p.z += nz * pen;
        const vn = v.x * nx + v.y * ny + v.z * nz; if (vn < 0) { v.x -= nx * vn; v.y -= ny * vn; v.z -= nz * vn; }
        if (ny > best) best = ny;
      }
    }
    for (const f of sdfs) {
      const d = f(p.x, p.y, p.z) - rad; if (d >= 0) continue;
      const n = gradOf(f, p); p.addScaledVector(n, -d);
      const vn = v.dot(n); if (vn < 0) v.addScaledVector(n, -vn);
      if (n.y > best) best = n.y;
    }
  }
  if (Math.abs(p.x) > 66 || Math.abs(p.z) > 50) {
    const wi = wallInfo(p.x, p.z), s = rad - wi.d;
    if (s > 0) { p.x -= wi.nx * s; p.z -= wi.nz * s; const vn = v.x * wi.nx + v.z * wi.nz; if (vn > 0) { v.x -= wi.nx * vn; v.z -= wi.nz * vn; } }
  }
  if (p.y > T.ceiling) { p.y = T.ceiling; if (v.y > 0) v.y = 0; }
  const g = groundY(p.x, p.z) + rad; if (p.y < g) { p.y = g; if (v.y < 0) v.y = 0; best = 1; }
  return best;
}
export function freeAt(x, y, z) {
  let m = 1e9; for (const f of sdfs) { const d = f(x, y, z); if (d < m) m = d; }
  const a = hash.get(hk(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)));
  if (a) for (const s of a) { const d = Math.sqrt((x - s[0]) ** 2 + (y - s[1]) ** 2 + (z - s[2]) ** 2) - s[3]; if (d < m) m = d; }
  return m;
}
// a local field put into the world at (x, y0, z), turned by yaw; far away it answers with the distance to its bounding ball
function worldField(f, x, y0, z, yaw, R) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), R2 = (R + 2) * (R + 2);
  return (px, py, pz) => { const dx = px - x, dz = pz - z, d2 = dx * dx + dz * dz; if (d2 > R2) return Math.sqrt(d2) - R; return f(dx * cs - dz * sn, py - y0, dx * sn + dz * cs); };
}
const arcPts = (cx, cz, r, a0, a1, step = 5, ez = 1) => { const out = [], n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step)); for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * RAD; out.push(V(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r * ez)); } return out; };

// ---------------------------------------------------------------- the build
export function buildWorld(scene) {
  const t00 = performance.now();
  const CLAY = clay(), WALLM = clay({ bumpScale: 0.5, grain: 0.15, roughness: 0.88, broad: 4.5 }), col = (h) => new THREE.Color(h);
  M.clay = (c, o = {}) => clay(Object.assign({ color: c, vertexColors: false }, o));
  M.glaze = (c, o = {}) => clay(Object.assign({ color: c, vertexColors: false, roughness: 0.55 }, o));
  M.shared = CLAY;
  const out = { anim: [], places: {}, map: [], mapLines: [], paths: [], atp: [] };
  const place = (id, x, y, z) => (out.places[id] = V(x, y, z));
  const mesh = (g, m = CLAY, parent = scene, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  const inst = (geom, list, parent = scene, mat = CLAY, cast = true) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geom, mat, list.length), Mx = new THREE.Matrix4(), c = new THREE.Color(), sc = new THREE.Vector3();
    list.forEach((it, i) => { sc.copy(typeof it.s === 'number' ? V(it.s, it.s, it.s) : (it.s || V1)); Mx.compose(it.p, it.q || QI, sc); m.setMatrixAt(i, Mx); m.setColorAt(i, c.set(it.c || '#ffffff')); });
    m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); parent.add(m); return m;
  };
  const BALL = tint(new THREE.IcosahedronGeometry(1, 3), '#ffffff', { lump: 0.06, lumpF: 1.6 });      // a rolled ball of clay, coloured per instance
  const DOT = tint(new THREE.IcosahedronGeometry(1, Quality.L.geo > 1.3 ? 0 : 1), '#ffffff', { tone: 0 }); DOT.setAttribute('normal', DOT.attributes.position.clone());   // ribosomes and other dots: 80 triangles, 20 at the lowest level
  const contact = (y) => 0.35 + 0.65 * sstep(0, 1.8, y);                                                 // ropes and walls get darker where they meet the ground

  // ---- the outline: a rounded rectangle, gently pinched, as in the sculpt
  for (let i = 0; i < NO; i++) {
    const th = i / NO * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
    const k = (1 - 0.045 * Math.cos(2 * th) ** 2) * (1 + 0.008 * Math.sin(7 * th + 1));
    CEN.push([AX * Math.sign(c) * Math.abs(c) ** (2 / 7) * k, AZ * Math.sign(sn) * Math.abs(sn) ** (2 / 7) * k]);
  }
  for (let i = 0; i < NO; i++) { const a = CEN[(i + NO - 1) % NO], b = CEN[(i + 1) % NO], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz); CNRM.push([tz / l, -tx / l]); }
  for (let i = 0; i < NO; i++) INNER.push([CEN[i][0] - CNRM[i][0] * WALK, CEN[i][1] - CNRM[i][1] * WALK]);
  CEN.forEach((p) => HEX.push(p));
  const CORN = [NO / 8, 3 * NO / 8, 5 * NO / 8, 7 * NO / 8].map((i) => CEN[i]);
  const offsetRing = (off, step = 2) => { const pts = []; for (let i = 0; i < NO; i += step) pts.push(V(CEN[i][0] - CNRM[i][0] * off, 0, CEN[i][1] - CNRM[i][1] * off)); return pts; };

  // ---- cell wall. A real wall: straight faces, a flat top with soft edges, the same height all the way round. It is cut in steps so
  // that the layers show, from outside in: a thin pale skin, the middle lamella (pectin, the glue between neighbouring cells); the thick
  // green primary wall (cellulose), which stands tallest; and against its inner face the thin cell membrane, cut low, with a foot
  // pressed onto the ground. Cellulose fibres are laid on the inner face of the wall as a criss-cross of thin strands.
  // A layer is a profile [distance outward from the wall's centre line, height] carried round the outline.
  const WT = 9.4, LT = 7.9, LW = 1.25, MT = 3.3;      // tops of the wall, the lamella and the membrane; thickness of the lamella
  const wob = (x, y, z) => 0.2 * lumps(x, y, z, 0.36) + 0.07 * lumps(x, y, z, 1.1);
  const layer = (prof, color, step = Quality.L.geo > 1.3 ? 2 : 1) => {
    const nr = Math.floor(NO / step), np = prof.length, pos = new Float32Array(nr * np * 3), idx = [];
    for (let r = 0; r < nr; r++) { const i = r * step; for (let j = 0; j < np; j++) { const k = (r * np + j) * 3; pos[k] = CEN[i][0] + CNRM[i][0] * prof[j][0]; pos[k + 1] = prof[j][1]; pos[k + 2] = CEN[i][1] + CNRM[i][1] * prof[j][0]; } }
    for (let r = 0; r < nr; r++) for (let j = 0; j < np - 1; j++) { const a0 = r * np + j, b0 = ((r + 1) % nr) * np + j; idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    { let jt = 0; for (let j = 1; j < np; j++) if (prof[j][1] > prof[jt][1]) jt = j;                          // the top must face up: if it does not, the triangles are the wrong way round
      if (g.attributes.normal.getY(jt) < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.computeVertexNormals(); } }
    const na = g.attributes.normal.array, cl = new Float32Array(pos.length), c = new THREE.Color();
    for (let k = 0; k < pos.length; k += 3) { const d = wob(pos[k], pos[k + 1], pos[k + 2]); pos[k] += na[k] * d; pos[k + 1] += na[k + 1] * d * 0.5; pos[k + 2] += na[k + 2] * d; }
    g.computeVertexNormals();
    for (let v = 0; v < pos.length / 3; v++) { const k = v * 3, x = pos[k], y = pos[k + 1], z = pos[k + 2], sh = color(c, v % np, y, na[k + 1]) ?? 1, tn = 1 + 0.08 * lumps(x * 1.7, y * 1.7, z * 1.7, 0.9); cl[k] = c.r * tn * sh; cl[k + 1] = c.g * tn * sh; cl[k + 2] = c.b * tn * sh; }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); STATS.tris += idx.length / 3; STATS.meshes++;
    return g;
  };
  {
    const lo = col(PAL.wallLo), mid = col(PAL.wall), hi = col(PAL.wallHi), lam = col(PAL.midLam), lamLo = col(PAL.midLamLo), X1 = WR - LW;
    const foot = (y) => 0.42 + 0.58 * sstep(-0.5, 2.6, y);
    // the lamella: the outer face, and a ledge 1.5 m below the top of the wall
    mesh(layer([[WR - 0.3, -3.4], [WR, -1], [WR, 2], [WR, 4.6], [WR, LT - 0.8], [WR - 0.12, LT - 0.3], [WR - 0.45, LT - 0.02], [WR - 0.85, LT + 0.03], [X1 + 0.1, LT - 0.05], [X1 - 0.3, LT - 0.3]],
      (c, j, y, ny) => { c.copy(lamLo).lerp(lam, sstep(-2, 6, y) * 0.8 + Math.max(0, ny) * 0.2); return (0.5 + 0.5 * sstep(-3, 1, y)) * (j >= 8 ? 0.72 : 1); }), WALLM);
    // the wall itself
    mesh(layer([[X1 + 0.25, LT - 0.6], [X1 + 0.02, LT + 0.1], [X1, LT + 0.7], [X1 - 0.05, WT - 0.7], [X1 - 0.2, WT - 0.25], [X1 - 0.6, WT - 0.03], [X1 - 1.3, WT + 0.04], [1.0, WT + 0.08], [-1.2, WT + 0.08], [-WR + 1.3, WT + 0.04], [-WR + 0.6, WT - 0.03], [-WR + 0.2, WT - 0.25], [-WR + 0.04, WT - 0.7], [-WR, WT - 1.6], [-WR, 6.4], [-WR, 4.6], [-WR, MT + 0.2], [-WR, MT - 1.2], [-WR - 0.2, -0.6]],
      (c, j, y, ny) => { c.copy(lo).lerp(mid, sstep(0, 5.5, y)).lerp(hi, Math.max(0, ny) * 0.42 + sstep(7, 9.4, y) * 0.12); return foot(y) * (j <= 1 ? 0.7 : 1); }), WALLM);
    // cellulose: strands across the inner face, two directions
    {
      const pos = [], idx = [], cl = [], c0 = col(PAL.fibre), N = Quality.L.geo > 1.3 ? 0 : NO / 2, y0 = MT + 0.15, y1 = WT - 1.1, RUN = 3.4, SEG = 6, hw = 0.24;
      for (let d = 0; d < 2; d++) for (let s = 0; s < N; s++) {
        const i0 = s * 2 + (d ? 0.9 : 0), b = pos.length / 3;
        for (let k = 0; k <= SEG; k++) {
          const f = k / SEG, fi = i0 + (d ? -1 : 1) * RUN * f, ia = ((Math.floor(fi) % NO) + NO) % NO, ib = (ia + 1) % NO, t = fi - Math.floor(fi);
          const cx = CEN[ia][0] + (CEN[ib][0] - CEN[ia][0]) * t, cz = CEN[ia][1] + (CEN[ib][1] - CEN[ia][1]) * t, nx = CNRM[ia][0] + (CNRM[ib][0] - CNRM[ia][0]) * t, nz = CNRM[ia][1] + (CNRM[ib][1] - CNRM[ia][1]) * t, y = y0 + (y1 - y0) * f;
          const tp = Math.sin(Math.PI * f) ** 0.35;                                           // the ends are pressed flat into the wall
          for (const [dy, out] of [[-hw, -0.06], [0, 0.17 * tp + 0.02], [hw, -0.06]]) { const x = cx - nx * WR, z = cz - nz * WR, w = wob(x, y + dy, z) + out; pos.push(x - nx * w, y + dy, z - nz * w); const sh = (out > 0 ? 1.12 : 0.8) * (0.9 + 0.1 * Math.sin(s * 7.3 + d)); cl.push(c0.r * sh, c0.g * sh, c0.b * sh); }
          if (k < SEG) { const a = b + k * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
        }
      }
      if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
        if (g.attributes.normal.getX(1) * CNRM[0][0] + g.attributes.normal.getZ(1) * CNRM[0][1] > 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.computeVertexNormals(); }
        STATS.tris += idx.length / 3; mesh(g, WALLM, scene, false); }
    }
    // the cell membrane: a thin sheet against the inner face of the wall, with a pale seam along its foot
    const mem = col(PAL.membrane), memHi = col(PAL.memLine);
    mesh(layer([[-WR + 0.1, MT - 0.4], [-WR - 0.1, MT], [-WR - 0.45, MT + 0.14], [-WR - 0.85, MT + 0.05], [-WR - 1.05, MT - 0.35], [-WR - 1.1, 2.3], [-WR - 1.2, 1.6], [-WR - 1.6, 1.2], [-WR - 2.3, 1.05], [-WR - 2.8, 0.8], [-WR - 3.0, 0.3], [-WR - 2.9, -0.4]],
      (c, j, y, ny) => { c.copy(mem).lerp(memHi, Math.max(0, ny) * 0.35); return contact(y); }));
  }
  mesh(sweep(offsetRing(8.05), { closed: true, seg: 1.6, sides: 8, w: 0.3, h: 0.3, y: 0.22, lump: 0.05, color: (c) => c.set(PAL.memLine), shade: () => 1 }), CLAY, scene, false);
  // plasmodesmata: channels straight through the wall
  const pdm = [];
  for (const t of [0.21, 0.58, 0.9]) {
    for (const o of [-0.022, 0, 0.022]) {
      const a = rimAt(t + o, WALK - 0.4), b = rimAt(t + o, -5.6);
      mesh(sweep([V(a.x, 2.1, a.z), V((a.x + b.x) / 2, 2.25, (a.z + b.z) / 2), V(b.x, 2.1, b.z)], { seg: 1.2, sides: 12, w: 1.0, h: 1.0, lump: 0.06, color: (c, u) => c.set(PAL.pd).multiplyScalar(u < 0.06 || u > 0.94 ? 0.55 : 1), shade: () => 1 }));
    }
    const r = rimAt(t, WALK + 2.6); pdm.push([r.x, r.z]);
  }

  // ---- underneath: the continent is a lump of layered clay floating in space, with a few loose rocks drifting round it
  {
    const ring = []; for (let i = 0; i < NO; i += 2) ring.push([CEN[i][0] + CNRM[i][0] * (WR * 0.9), CEN[i][1] + CNRM[i][1] * (WR * 0.9)]);
    const n = ring.length, L = 14, pos = [], idx = [];
    for (let k = 0; k <= L; k++) {
      const f = k / L, sc = 1 - 0.66 * f ** 1.5, y = -0.6 - 30 * f ** 1.15;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, j = f > 0 ? 1 + 0.06 * Math.sin(a * 5 + k * 1.7) * f + 0.03 * Math.sin(a * 13 + k) : 1; pos.push(ring[i][0] * sc * j, y + (f > 0 ? Math.sin(a * 7 + k) * 1.2 * f : 0), ring[i][1] * sc * j); }
    }
    pos.push(0, -38, 0);
    for (let k = 0; k < L; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n, c = (k + 1) * n + i, d = (k + 1) * n + (i + 1) % n; idx.push(a, c, b, b, c, d); }
    const tip = (L + 1) * n; for (let i = 0; i < n; i++) idx.push(L * n + i, tip, L * n + (i + 1) % n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const bands = PAL.base.map(col), pa = g.attributes.position, na = g.attributes.normal, cc = new THREE.Color(), cl = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) { const d = 0.9 * lumps(pa.getX(i), pa.getY(i), pa.getZ(i), 0.12); pa.setXYZ(i, pa.getX(i) + na.getX(i) * d, pa.getY(i) + na.getY(i) * d, pa.getZ(i) + na.getZ(i) * d); }
    g.computeVertexNormals();
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), t = Math.max(0, (-y - 1.2 + 1.6 * Math.sin(x * 0.06 + z * 0.05)) / 5.5), b = Math.min(bands.length - 1, Math.floor(t)), fr = Math.min(1, (t - b) * 4); cc.copy(bands[Math.max(0, b - 1)]).lerp(bands[b], b === 0 ? 1 : fr); const sh = 0.55 + 0.45 * sstep(-34, -2, y); cl.set([cc.r * sh, cc.g * sh, cc.b * sh], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    mesh(g, WALLM, scene, false);
    const drips = [];
    for (let i = 0; i < 18; i++) { const a = rr(0, 6.3), r = rr(0.1, 0.5), x = Math.cos(a) * AX * 0.5 * r, z = Math.sin(a) * AZ * 0.5 * r; drips.push({ p: V(x, -32 + r * 18 - rr(2, 5), z), s: V(rr(2, 4), rr(5, 11), rr(2, 4)), c: ['#8a4f6a', '#6d4566', '#b55a4c'][i % 3] }); }
    inst(tint(new THREE.ConeGeometry(1, 1, 14).rotateX(Math.PI), '#ffffff'), drips, scene, CLAY, false);
    const rocks = new THREE.Group(); scene.add(rocks);
    const rl = [];
    for (let i = 0; i < 22; i++) { const a = rr(0, 6.3), r = rr(112, 175), y = rr(-40, 12); rl.push({ p: V(Math.cos(a) * r, y, Math.sin(a) * r * 0.85), s: V(rr(1.5, 6.5), rr(1.5, 5), rr(1.5, 6)), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6), rr(0, 6), rr(0, 6))), c: ['#c06a48', '#e6a874', '#8a4f6a', '#4e8a3c', '#7d6bd1'][i % 5] }); }
    inst(tint(new THREE.IcosahedronGeometry(1, 3), '#ffffff', { lump: 0.14, lumpF: 1.4 }), rl, rocks, WALLM, false);
    out.anim.push((t) => { rocks.rotation.y = t * 0.012; rocks.position.y = Math.sin(t * 0.3) * 1.5; });
    out.rocks = rocks;
  }

  // ================================================================ nucleus
  // A purple dome with a slice cut out of it toward the landing site. The cut shows the two membranes of the envelope and is the way in.
  // Under the dome it is dim: the light comes in through the nuclear pores (moment 2, docs/LOOK.md).
  {
    const C = NUC.c, R = NUC.r, SY = NUC.sy, CY = NUC.cy, TH = NUC.th, RI = R - TH, FY = C.y, grp = new THREE.Group(); grp.position.set(C.x, 0, C.z); scene.add(grp);
    const uw = (u, w, y = 0) => V(u * GC - w * GS, y, u * GS + w * GC);       // gate coordinates: u toward the gateway, w to the left of someone walking in
    const dome = (x, y, z) => sd.ell(x, y - CY, z, R, R * SY, R), cav = (x, y, z) => sd.ell(x, y - CY, z, RI, RI * SY, RI);
    const shell0 = (x, y, z) => sd.smax(sd.smax(dome(x, y, z), -cav(x, y, z), 0.5), gateD(x, z), 0.8);
    const shell = (x, y, z) => shell0(x, y, z) + 0.17 * lumps(x, y, z, 0.33);
    const rn = (x, y, z) => Math.sqrt(x * x + ((y - CY) / SY) ** 2 + z * z), cO = col(PAL.nucOut), cI = col(PAL.nucIn), cD = col(PAL.nucDeep);
    const SUN = V(Math.sin(T.sunAz) * Math.cos(T.sunElev), Math.sin(T.sunElev), Math.cos(T.sunAz) * Math.cos(T.sunElev));
    const radial = (stops, N = 128) => { const cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d'), g = cx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); for (const [t, c] of stops) g.addColorStop(t, c); cx.fillStyle = g; cx.fillRect(0, 0, N, N); return new THREE.CanvasTexture(cv); };

    // nuclear pores: channels through both membranes, in three rings round the dome. Outside a fat pink ring; inside a ring with light in it
    const onDome = (th, ph, rad, lift = 0) => { const s = Math.sin(th), p = V(rad * s * Math.cos(ph), CY + rad * SY * Math.cos(th), rad * s * Math.sin(ph)), n = V(p.x, (p.y - CY) / (SY * SY), p.z).normalize(); return { p: p.addScaledVector(n, lift), n }; };
    const PORES = [];
    for (const [thd, cnt, ph0] of [[3, 1, 0], [27, 9, 0.5], [47, 12, 0], [66, 14, 0.5]]) for (let i = 0; i < cnt; i++) {
      const th = (thd + (thd > 30 ? rr(-2.5, 2.5) : 0)) * RAD, ph = NUC.gateAz + (i + ph0) / cnt * Math.PI * 2 + (thd > 30 ? rr(-0.05, 0.05) : 0);
      const o = onDome(th, ph, R, 0.05); if (gateD(o.p.x, o.p.z) > -2.4) continue;
      PORES.push({ out: o.p, in: onDome(th, ph, RI, 0).p, n: o.n, q: new THREE.Quaternion().setFromUnitVectors(ZA, o.n), qi: new THREE.Quaternion().setFromUnitVectors(ZA, o.n.clone().negate()), ring: thd < 30 ? 27 : thd });
    }
    // the envelope is two membranes: dark outside, pale inside, and a cream string pressed along the cut between them.
    // The inside is painted darker the deeper it lies under the dome, and lighter again round every pore
    const wallGlow = (x, y, z) => { let g = 0; for (const p of PORES) { const d2 = (x - p.in.x) ** 2 + (y - p.in.y) ** 2 + (z - p.in.z) ** 2; if (d2 < 30) g += Math.exp(-d2 / 4.5) * (p.ring === 27 ? 1 : p.ring === 47 ? 0.6 : 0.3); } return Math.min(1, g); };
    const cGl = col('#ffd0e4');
    const shellM = mesh(meshSDF(shell, [-R - 1, -0.7, -R - 1], [R + 1, CY + R * SY + 1.2, R + 1], 0.5, { aoR: 1.5, color: (c, x, y, z) => {
      if (rn(x, y, z) > R - TH / 2) { c.copy(cO); return; }
      const k = sstep(-0.4, -7, gateD(x, z)), g = wallGlow(x, y, z) * k; c.copy(cI).lerp(cD, 0.75 * k).multiplyScalar(1 - 0.58 * k).lerp(cGl, 0.26 * g);
    } }), CLAY, grp);
    sdfs.push(worldField(shell0, C.x, 0, C.z, 0, R + 1));
    { const Rm = R - TH / 2, U0 = NUC.gateU, tm = (-U0 * GB + Math.sqrt(U0 * U0 * GB * GB - U0 * U0 + Rm * Rm)) * 0.985, pts = [], N = 9;
      const face = (s, t) => { const u = U0 + t * GB, w = s * t * GA; return uw(u + 0.2 * GA, w - s * 0.2 * GB, CY + SY * Math.sqrt(Math.max(0, Rm * Rm - u * u - w * w))); };
      for (let i = N; i >= 1; i--) pts.push(face(-1, tm * i / N)); for (let i = 0; i <= N; i++) pts.push(face(1, tm * i / N));
      mesh(sweep(pts, { seg: 0.9, sides: 8, w: 0.3, h: 0.3, lump: 0.04, color: (c) => c.set(PAL.nucLine), shade: () => 1 }), CLAY, grp, false); }
    // none of the small things on the dome throws a shadow: the beams of light must come through clean
    inst(tint(new THREE.TorusGeometry(1.5, 0.64, 10, 22), PAL.pore, { lump: 0.07, lumpF: 2 }), PORES.map((o) => ({ p: o.out, q: o.q, s: rr(0.92, 1.08) })), grp, CLAY, false);
    inst(tint(new THREE.SphereGeometry(1, 14, 8), PAL.poreHole, { tone: 0 }), PORES.map((o) => ({ p: o.out.clone().addScaledVector(o.n, -0.2), q: o.q, s: V(1.05, 1.05, 0.3) })), grp, CLAY, false);
    { // the inner ring of each pore, lit from its hole
      const g = tint(Quality.L.geo > 1.3 ? new THREE.TorusGeometry(1.28, 0.44, 8, 22) : new THREE.TorusGeometry(1.28, 0.44, 10, 34), PAL.pore, { lump: 0.05, lumpF: 2 }), pa = g.attributes.position, ca = g.attributes.color;
      for (let i = 0; i < pa.count; i++) { const k = sstep(1.45, 0.9, Math.hypot(pa.getX(i), pa.getY(i))) * (pa.getZ(i) > -0.1 ? 1 : 0.4); ca.setXYZ(i, ca.getX(i) * (0.62 + 1.25 * k), ca.getY(i) * (0.62 + 1.5 * k), ca.getZ(i) * (0.62 + 1.1 * k)); }
      inst(g, PORES.map((o) => ({ p: o.in.clone().addScaledVector(o.n, -0.12), q: o.qi, c: o.ring === 27 ? '#ffffff' : o.ring === 47 ? '#b9a6cc' : '#75639c' })), grp, CLAY, false);
    }
    const ribs = [];
    for (let i = 0; i < 600 && ribs.length < 80; i++) {
      const { p } = onDome(rr(16, 84) * RAD, rr(0, 6.283), R, 0.1);
      if (gateD(p.x, p.z) > -1 || PORES.some((o) => o.out.distanceToSquared(p) < 7.5)) continue;
      ribs.push({ p, s: 0.36, c: PAL.ribo });
    }
    inst(DOT, ribs, grp, CLAY, false);

    // nucleolus: a big grainy ball straight ahead of the gateway, darker where the fibrillar centres are, with granules pressed into it
    const nr = 5.0, NL = uw(-6.8, 0, FY + 4.7), cN = col(PAL.nucleolus), cNl = col(PAL.nucleolusLo), cNh = col('#f2609f');
    const nucl = (x, y, z) => sd.sphere(x - NL.x, y - NL.y, z - NL.z, nr) - 0.38 * lumps(x, y, z, 0.8) - 0.15 * lumps(x * 2.6, y * 2.6, z * 2.6, 1);
    const NLM = clay({ emissive: '#c0185e', emissiveIntensity: 0.26 });
    mesh(meshSDF(nucl, [NL.x - nr - 1, FY - 0.2, NL.z - nr - 1], [NL.x + nr + 1, NL.y + nr + 1, NL.z + nr + 1], 0.34,
      { color: (c, x, y, z) => c.copy(cN).lerp(cNl, sstep(0.05, 0.5, lumps(x * 1.5 + 4, y * 1.5, z * 1.5, 1))).lerp(cNh, 0.55 * sstep(0.15, 0.6, lumps(x * 0.7 - 3, y * 0.7 + 2, z * 0.7, 1))), ao: (x, y, z) => Math.min(nucl(x, y, z), y - FY), aoR: 1.3 }), NLM, grp);
    addSph(C.x + NL.x, NL.y, C.z + NL.z, nr - 0.1);
    { const gr = [], d = V();
      for (let i = 0; i < 400 && gr.length < 64; i++) {
        d.set(rr(-1, 1), rr(-0.55, 1), rr(-1, 1)); if (d.lengthSq() > 1 || d.lengthSq() < 0.05) continue; d.normalize();
        let r = nr; for (let k = 0; k < 4; k++) r -= nucl(NL.x + d.x * r, NL.y + d.y * r, NL.z + d.z * r);
        const p = V(NL.x + d.x * r, NL.y + d.y * r, NL.z + d.z * r); if (p.y < FY + 0.5 || gr.some((o) => o.p.distanceToSquared(p) < 0.8)) continue;
        p.addScaledVector(d, -0.1); gr.push({ p, s: rr(0.17, 0.3), c: ['#ee5c9c', '#b9226a', '#f47bb0', '#d83a86'][gr.length % 4] });
      }
      inst(DOT, gr, grp, NLM, false); }

    // chromatin: beads on a string (DNA wound round histones) laid over the floor, two of them along the way in; dark dense lumps against the envelope
    const STR = [
      [[14.6, 5.2], [12, 4.2], [9.4, 5.0], [6.8, 4.0], [4.4, 4.7], [2, 6.2], [-1.4, 7.8], [-5, 8.4], [-8.6, 7.0]],
      [[13.6, -4.4], [11, -5.2], [8.4, -4.1], [5.8, -4.9], [3.4, -4.0], [1.2, -5.6], [-1.8, -7.9], [-6, -9.0]],
      [[7.4, 8.2], [4.2, 10.4], [0.4, 11.9], [-4, 12.2], [-7.8, 10.8]],
      [[6.2, -8.6], [3, -11.2], [-1.2, -12.4], [-5.4, -11.9], [-9.4, -9.8]],
      [[-13.2, -4.4], [-14.3, 0], [-13.2, 4.4]],
    ];
    const beads = [], wraps = [], threads = [], BR = 0.42, e = new THREE.Euler(), tg = V();
    STR.forEach((s, si) => {
      const cv = new THREE.CatmullRomCurve3(s.map(([u, w]) => uw(u, w, FY + 0.37))), n = Math.floor(cv.getLength() / 1.2);
      threads.push(sweep(cv.getSpacedPoints(n * 2), { seg: 0.5, sides: 6, w: 0.085, h: 0.085, lump: 0.012, color: (c) => c.set(PAL.thread), shade: () => 0.9 }));
      for (let i = 0; i <= n; i++) {
        const p = cv.getPointAt(i / n), sc = rr(0.92, 1.08) * BR; cv.getTangentAt(i / n, tg); p.y += rr(-0.03, 0.05);
        const q = new THREE.Quaternion().setFromEuler(e.set(rr(-0.35, 0.35), Math.atan2(tg.x, tg.z) + rr(-0.3, 0.3), rr(-0.35, 0.35)));
        const dk = 1 - 0.3 * sstep(-0.4, -7, gateD(p.x, p.z)); beads.push({ p, q, s: V(sc, sc * 0.88, sc), c: col(PAL.bead[si % 4]).multiplyScalar(dk) }); wraps.push({ p, q, s: sc, c: col(PAL.thread).multiplyScalar(dk) });
        addSph(C.x + p.x, p.y - 0.06, C.z + p.z, BR);
      }
    });
    inst(tint(new THREE.IcosahedronGeometry(1, 2), '#ffffff', { lump: 0.05, lumpF: 1.6 }), beads, grp);
    mesh(mergeGeometries(threads, false), CLAY, grp, false);
    if (Quality.L.geo < 1.3) {      // the DNA goes almost twice round each bead
      const ring = (y, tilt) => { const g = new THREE.TorusGeometry(0.97, 0.085, 5, 16).rotateX(Math.PI / 2); g.rotateZ(tilt); g.translate(0, y, 0); return g; };
      inst(tint(mergeGeometries([ring(0.2, 0.12), ring(-0.14, 0.12)], false), '#ffffff', { tone: 0 }), wraps, grp, CLAY, false);
    }
    const het = [];
    for (const a of [58, 92, 126, 157, 203, 236, 268, 301]) { const r = RI - 0.9, p = uw(Math.cos(a * RAD) * r, Math.sin(a * RAD) * r, FY + rr(0.7, 1.8)); het.push({ p, s: V(rr(1.9, 2.7), rr(1.2, 2.2), rr(1.3, 1.7)), q: new THREE.Quaternion().setFromAxisAngle(YA, -Math.atan2(p.z, p.x) + Math.PI / 2), c: PAL.hetero }); addSph(C.x + p.x, p.y, C.z + p.z, 1.5); }
    inst(BALL, het, grp);
    // crumbs of nucleoplasm on the floor
    { const list = [], tones = ['#b89ad8', '#8a68c0', '#c98ab0', '#7450b0'], q = new THREE.Quaternion();
      for (let i = 0; i < 500 && list.length < 70; i++) { const a = rr(0, 6.283), r = Math.sqrt(rnd()) * (RI - 1.2), x = Math.cos(a) * r, z = Math.sin(a) * r, s = rr(0.05, 0.16); if (freeAt(C.x + x, FY + s, C.z + z) < s + 0.2) continue;
        list.push({ p: V(x, FY + s * 0.4, z), s: V(s * rr(0.8, 1.3), s * rr(0.5, 0.8), s * rr(0.8, 1.3)), q: q.setFromEuler(e.set(rr(-0.3, 0.3), rr(0, 6.3), rr(-0.3, 0.3))).clone(), c: tones[list.length % 4] }); }
      inst(DOT, list, grp, CLAY, false); }

    // ---- the light that comes in through the pores
    // 1. the glow in each pore and on the wall round it: one disc per pore, added to the picture
    const glowT = radial([[0, 'rgba(255,250,236,1)'], [0.24, 'rgba(255,244,224,1)'], [0.31, 'rgba(255,190,165,0.5)'], [0.48, 'rgba(255,120,170,0.13)'], [0.78, 'rgba(200,110,255,0.03)'], [1, 'rgba(200,110,255,0)']]);
    const glowM = new THREE.MeshBasicMaterial({ map: glowT, color: new THREE.Color(1.5, 1.42, 1.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    // the ring at the top is the brightest; the pores lower down the wall get less of the sky
    { const g = new THREE.CircleGeometry(3.0, 20), m = new THREE.InstancedMesh(g, glowM, PORES.length), Mx = new THREE.Matrix4(), k = new THREE.Color(), GL = { 27: [[1, 1, 1], 1], 47: [[0.5, 0.3, 0.38], 0.86], 66: [[0.17, 0.07, 0.13], 0.72] };
      PORES.forEach((o, i) => { const [b, sc] = GL[o.ring]; Mx.compose(o.in.clone().addScaledVector(o.n, -0.62), o.qi, V(sc, sc, sc)); m.setMatrixAt(i, Mx); m.setColorAt(i, k.setRGB(b[0], b[1], b[2])); }); m.computeBoundingSphere(); grp.add(m); }
    // 2. beams: the star shines through the pores that face it. A beam is a see-through cone from the pore to where it lands,
    //    and the dome's shadow gets a hole for each (a gobo laid over the shadow picture), so the floor, the beads and the astronaut are really lit
    const beams = [], gobo = [], motes = { pos: [], off: [], seed: [] }, YQ = new THREE.Quaternion().setFromUnitVectors(YA, SUN), B0 = 0.84;
    const e1 = V().crossVectors(SUN, YA).normalize(), e2 = V().crossVectors(SUN, e1).normalize(), C0 = V(C.x, CY + 6, C.z), GS2 = 2 * (R + 3), nm = Math.round(11 * (0.4 + 0.6 * Quality.L.motes));
    for (const o of PORES) {
      if (o.ring === 66 || o.n.dot(SUN) < (o.ring === 27 ? 0.32 : 0.86)) continue;
      const s0 = o.in.clone().addScaledVector(o.n, -0.5); let len = (s0.y - FY) / SUN.y;
      const land = s0.clone().addScaledVector(SUN, -len); if (Math.hypot(land.x, land.z) > RI - 1.4 || gateD(land.x, land.z) > -0.6) continue;
      { const oc = s0.clone().sub(NL), b = -oc.dot(SUN), cc = oc.lengthSq() - (nr + 0.2) ** 2, h = b * b - cc; if (h > 0) { const t = -b - Math.sqrt(h); if (t > 0 && t < len) len = t + 0.5; } }
      const g = new THREE.CylinderGeometry(B0, B0 + len * 0.022, len, 18, 1, true); g.translate(0, -len / 2, 0); g.deleteAttribute('uv');
      const pa = g.attributes.position, av = new Float32Array(pa.count); for (let i = 0; i < pa.count; i++) av[i] = -pa.getY(i) / len; g.setAttribute('aV', new THREE.BufferAttribute(av, 1));
      g.applyQuaternion(YQ); g.translate(s0.x, s0.y, s0.z); beams.push(g);
      const d = s0.clone().add(V(C.x, 0, C.z)).sub(C0); gobo.push([d.dot(e1) / GS2 + 0.5, d.dot(e2) / GS2 + 0.5]);
      for (let i = 0; i < nm; i++) { const a = rr(0, 6.283), r = Math.sqrt(rnd()) * B0 * 0.9; motes.pos.push(s0.x, s0.y, s0.z); motes.off.push(e1.x * Math.cos(a) * r + e2.x * Math.sin(a) * r, e1.y * Math.cos(a) * r + e2.y * Math.sin(a) * r, e1.z * Math.cos(a) * r + e2.z * Math.sin(a) * r); motes.seed.push(rnd(), len); }
    }
    const beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(1.0, 0.8, 0.64) }, uK: { value: 0.2 } },
      vertexShader: 'attribute float aV; varying float vV; varying vec3 vN; varying vec3 vP; void main(){ vV = aV; vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uCol; uniform float uK; varying float vV; varying vec3 vN; varying vec3 vP; void main(){ float f = abs(dot(normalize(vN), normalize(vP))); float a = pow(f, 2.3) * mix(1.0, 0.35, vV) * smoothstep(0.0, 0.05, vV) * smoothstep(1.0, 0.9, vV) * smoothstep(1.2, 5.0, -vP.z) * uK; gl_FragColor = vec4(uCol * a, 1.0); }' });
    if (beams.length) { const m = new THREE.Mesh(mergeGeometries(beams, false), beamM); grp.add(m); }
    // motes of dust drifting down the beams
    const moteU = { uT: { value: 0 }, uSun: { value: SUN }, uH: { value: 800 }, uCol: { value: new THREE.Color(1.0, 0.9, 0.75) } };
    if (motes.pos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(motes.pos, 3)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(motes.off, 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(motes.seed, 2));
      g.boundingSphere = new THREE.Sphere(V(0, 7, 0), R + 2);
      const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: moteU,
        vertexShader: 'uniform float uT, uH; uniform vec3 uSun; attribute vec3 aOff; attribute vec2 aSeed; varying float vA; void main(){ float s = fract(aSeed.x + uT * 0.011); vec3 p = position - uSun * (s * aSeed.y) + aOff * (1.0 + 0.3 * s) + 0.12 * vec3(sin(uT * 0.7 + aSeed.x * 40.0), 0.0, cos(uT * 0.6 + aSeed.x * 31.0)); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.085 * (0.6 + 0.9 * fract(aSeed.x * 7.3)) * projectionMatrix[1][1] * uH * 0.5 / -mv.z, 1.0, 24.0); vA = sin(3.14159 * s) * (0.55 + 0.45 * sin(uT * 1.7 + aSeed.x * 60.0)); }',
        fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCol * vA * smoothstep(0.5, 0.12, d), 1.0); }' }));
      grp.add(m); out.anim.push((t) => { moteU.uT.value = t; });
    }
    { const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, N, N); cx.fillStyle = '#fff';
      for (const [gx, gy] of gobo) { cx.beginPath(); cx.arc(gx * N, (1 - gy) * N, (B0 + 0.1) / GS2 * N, 0, 7); cx.fill(); }
      const tex = new THREE.CanvasTexture(cv); tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter;
      const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      dm.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uGobo: { value: tex }, uE1: { value: e1 }, uE2: { value: e2 }, uC0: { value: C0 }, uGS: { value: GS2 } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGobo; uniform vec3 uE1, uE2, uC0; uniform float uGS; varying vec3 vGW;').replace('void main() {', 'void main() {\n\tvec3 gd = vGW - uC0; if (texture2D(uGobo, vec2(dot(gd, uE1), dot(gd, uE2)) / uGS + 0.5).r > 0.5) discard;');
      };
      shellM.customDepthMaterial = dm; }
    // 3. a soft glow round the nucleolus
    { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial([[0, 'rgba(255,120,180,0.55)'], [0.45, 'rgba(255,90,170,0.3)'], [0.75, 'rgba(200,90,255,0.1)'], [1, 'rgba(200,90,255,0)']]), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.6 })); s.position.copy(NL); s.scale.setScalar(nr * 4.8); grp.add(s); }
    out.anim.push((t) => { const b = 1 + 0.05 * Math.sin(t * 1.3) + 0.03 * Math.sin(t * 3.1 + 1); glowM.color.setRGB(1.5 * b, 1.42 * b, 1.3 * b); });
    out.nuc = { beamM, glowM, moteU, beams: beams.length, pores: PORES.length };

    // an mRNA leaves through a pore and is read by ribosomes outside
    { const o = V(C.x, 0, C.z), po = PORES.filter((q) => q.ring === 47).sort((a, b) => (b.out.x * -14 + b.out.z * 31) - (a.out.x * -14 + a.out.z * 31))[0], p = po.out;
      out.paths.push({ curve: new THREE.CatmullRomCurve3([V(NL.x, NL.y + nr - 1, NL.z).add(o), po.in.clone().multiplyScalar(0.8).setY(po.in.y * 0.95).add(o), po.in.clone().add(o), p.clone().add(o), p.clone().multiplyScalar(1.25).add(o).setY(p.y * 0.75), V(C.x - 14, 1.6, C.z + 31)]), n: 4, speed: 0.045, color: PAL.bead[0], r: 0.34 }); }
    { const a = uw(17, -6.6).add(C), b = uw(5.2, 2.7).add(C), d = V(GC * 0.77, 0.64, GS * 0.77), n = V(C.x + NL.x, NL.y, C.z + NL.z).addScaledVector(d, nr + 1.1);
      place('envelope', a.x, 3.2, a.z); place('pore', C.x - 6, 4.8, C.z + R + 3.2); place('chromatin', b.x, 3.0, b.z); place('nucleolus', n.x, n.y, n.z); }
    out.map.push({ x: C.x, z: C.z, r: R, col: '#7f4fc0' }, { x: C.x + NL.x, z: C.z + NL.z, r: nr, col: '#d8468a' });
    REGIONS.push({ name: '细胞核', x: C.x, z: C.z, r: R + 2.5 });
  }

  // ================================================================ rough ER: folded sheets round the nucleus, studded with ribosomes
  {
    const C = NUC.c, EZ = 0.96, cE = col(PAL.er), cEh = col(PAL.erHi), dots = [];
    // one ribbon folded back and forth: arcs at growing radii joined by half turns
    const serp = (radii, a0, a1, wob) => {
      const pts = [];
      radii.forEach((r, k) => {
        const from = k % 2 ? a1 : a0, to = k % 2 ? a0 : a1, n = Math.ceil(Math.abs(to - from) / 5);
        for (let i = 0; i <= n; i++) { const a = (from + (to - from) * i / n) * RAD, q = r + wob * Math.sin(a * 9 + k * 1.7) * Math.sin(Math.PI * i / n); pts.push(V(C.x + Math.cos(a) * q, 0, C.z + Math.sin(a) * q * EZ)); }
        if (k < radii.length - 1) { const rm = (r + radii[k + 1]) / 2, a = (to + Math.sign(to - from) * ((radii[k + 1] - r) / 2 / rm) / RAD) * RAD; pts.push(V(C.x + Math.cos(a) * rm, 0, C.z + Math.sin(a) * rm * EZ)); }
      });
      return pts;
    };
    // The folds stand in terraces: low on the outside, taller toward the nucleus, each with a scalloped rim (after the clay reference).
    // They are soft: an astronaut who lands on a rim, or flies into a fold, is thrown back (moment 3, main.js). `er` is what the game
    // needs for that: points along the folds [x, z, height of the rim].
    const W0 = 0.92, P0 = 3.2, er = { w: W0, pts: [], maxTop: 0 };
    const topAt = (P) => { const r = Math.hypot(P.x - C.x, (P.z - C.z) / EZ); return 8.8 - 4.9 * sstep(25, 36, r) + 0.55 * Math.sin(P.x * 0.62 + P.z * 0.5) + 0.3 * Math.sin(P.x * 0.23 - P.z * 0.31); };
    const hh = (u, P) => (topAt(P) + 0.55) / 2;
    const ERM = clay(), hit = { value: new THREE.Vector4(0, -99, 0, 0) }, hitT = { value: 9 };
    { const base = ERM.onBeforeCompile; ERM.onBeforeCompile = (sh, r) => { base(sh, r); sh.uniforms.uHit = hit; sh.uniforms.uHitT = hitT;      // a ripple runs out from where the astronaut hit
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uHit; uniform float uHitT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float d = distance(position, uHit.xyz); transformed += normal * (uHit.w * exp(-d * d / 26.0) * sin(uHitT * 15.0 - d * 1.2) * exp(-3.2 * uHitT)); }'); };
      const key = ERM.customProgramCacheKey.bind(ERM); ERM.customProgramCacheKey = () => key() + 'ER'; }
    out.er = er; er.hit = hit; er.hitT = hitT;
    const ribbon = (pts) => {
      const g = sweep(pts, { seg: 0.8, sides: 16, pow: P0, w: W0, h: hh, y: (u, P) => hh(u, P) - 0.55, lump: 0.11, lumpF: 0.5,
        color: (c, u, a, P, ny) => c.copy(cE).lerp(cEh, Math.max(0, ny) * 0.75 + sstep(3, 8, P.y) * 0.22), shade: contact });
      mesh(g, ERM);
      const cv = g.userData.curve, len = g.userData.len, n = Math.round(len / 0.8), Tn = V(), P = V(), N = V();
      for (let i = 0; i < n; i++) {
        const u = (i + rr(0.1, 0.9)) / n; cv.getPointAt(u, P); cv.getTangentAt(u, Tn); N.crossVectors(YA, Tn).normalize();
        const h = hh(u, P), yc = h - 0.55, y = rr(0.9, 2 * h - 1.3), ex = W0 * (1 - Math.abs((y - yc) / h) ** P0) ** (1 / P0) + 0.12, side = i % 2 ? 1 : -1;
        dots.push({ p: V(P.x + N.x * ex * side, y, P.z + N.z * ex * side), s: rr(0.3, 0.38), c: PAL.ribo });
      }
      const m = Math.ceil(len / 1.1), R = W0 + 0.06;
      for (let i = 0; i <= m; i++) { cv.getPointAt(i / m, P); const top = topAt(P); for (let y = top - R; y > 0.2; y -= 1.3) addSph(P.x, y, P.z, R); er.pts.push(P.x, P.z, top); er.maxTop = Math.max(er.maxTop, top); }
      return cv;
    };
    const cvA = ribbon(serp([25, 30.5, 36], 344, 202, 0.7));      // the north side
    const cvB = ribbon(serp([25, 30.5, 36], 186, 106, 0.7));      // the west side
    // the ER is one with the outer membrane of the nucleus: two short bridges
    for (const a of [300, 148]) { const p0 = V(C.x + Math.cos(a * RAD) * (NUC.r - 0.4), 0, C.z + Math.sin(a * RAD) * (NUC.r - 0.4)), p1 = V(C.x + Math.cos(a * RAD) * 24.6, 0, C.z + Math.sin(a * RAD) * 24.6 * EZ);
      mesh(sweep([p0, p0.clone().lerp(p1, 0.5), p1], { seg: 0.9, sides: 12, pow: 2.4, w: 1.05, h: 1.25, y: 0.75, lump: 0.08, color: (c) => c.copy(cE), shade: contact }));
      for (let i = 1; i < 4; i++) { const p = p0.clone().lerp(p1, i / 4); addSph(p.x, 0.9, p.z, 1.0); } }
    inst(DOT, dots, scene, CLAY, false);
    out.erEnd = cvB.getPointAt(1);
    place('rer', C.x - 39.5, 3.4, C.z + 3.4); place('ribosome', C.x + 1, 3.2, C.z - 40.5);
    out.mapLines.push({ col: '#3a8bd0', w: 4, pts: cvA.getSpacedPoints(60).map((p) => [p.x, p.z]) }, { col: '#3a8bd0', w: 4, pts: cvB.getSpacedPoints(40).map((p) => [p.x, p.z]) });
    REGIONS.push({ name: '粗面内质网', x: C.x - 14, z: C.z - 14, r: 34, ring: [C.x, C.z, NUC.r + 3, 38.5] });
    // free ribosomes: polysomes, beads on a thread of mRNA
    const free = [];
    for (const [x, z, a] of [[C.x - 14, C.z + 31, 0.4], [C.x + 6, C.z - 44, 2.2], [-4, 6, 1.2], [14, 30, 0.2], [-40, 30, 2.6], [8, -40, 0.8], [SPAWN.x - 10.5, SPAWN.z + 2.5, 0.9], [SPAWN.x + 9.5, SPAWN.z + 3.5, 2.5]]) {
      const pts = []; for (let i = 0; i < 7; i++) { const s = (i - 3) * 1.0; pts.push(V(x + Math.cos(a) * s - Math.sin(a) * Math.sin(i * 1.3) * 0.6, groundY(x, z) + 0.34, z + Math.sin(a) * s + Math.cos(a) * Math.sin(i * 1.3) * 0.6)); }
      mesh(sweep(pts, { seg: 0.5, sides: 6, w: 0.13, h: 0.13, lump: 0, color: (c) => c.set(PAL.bead[0]), shade: () => 1 }), CLAY, scene, false);
      pts.forEach((p, i) => { if (i % 2 === 0 || i === 3) free.push({ p: p.clone().setY(p.y + 0.18), s: 0.42, c: PAL.ribo }); });
    }
    inst(DOT, free, scene, CLAY, true);
  }

  // ================================================================ smooth ER: a net of tubes, no ribosomes
  {
    const cx = -64, cz = 21, cS = col(PAL.ser), cSh = col(PAL.serHi);
    const tube = (pts, closed, lift = 0) => { const g = sweep(pts.map((p) => V(p.x, groundY(p.x, p.z) + 1.0 + lift * (p.y || 0), p.z)), { closed, seg: 0.8, sides: 12, w: 1.12, h: 1.12, lump: 0.1, lumpF: 0.7, color: (c, u, a, P, ny) => c.copy(cS).lerp(cSh, Math.max(0, ny) * 0.6), shade: (y) => 0.4 + 0.6 * sstep(0, 1.6, y) });
      mesh(g); const cv = g.userData.curve, m = Math.ceil(g.userData.len / 1.2); for (let i = 0; i <= m; i++) { const p = cv.getPointAt(i / m); addSph(p.x, p.y, p.z, 1.15); } return cv; };
    const loop = (ox, oz, rx, rz, ph, n = 7) => { const pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + ph, k = 1 + 0.22 * Math.sin(a * 2 + ph * 3); pts.push(V(cx + ox + Math.cos(a) * rx * k, Math.max(0, Math.sin(a * 2 + ph)), cz + oz + Math.sin(a) * rz * k)); } return pts; };
    tube(loop(0, -3.5, 5.6, 4.4, 0.3), true, 1.3); tube(loop(-2.2, 4.2, 4.6, 5.2, 1.4), true, 1.5); tube(loop(4.6, 2.2, 4.2, 4.0, 2.6, 6), true, 1.2); tube(loop(1.4, 9.2, 3.6, 3.2, 0.9, 6), true, 1.0);
    const e = out.erEnd; tube([V(e.x - 1, 0.6, e.z + 1), V(e.x - 4.5, 1, e.z + 3.5), V(cx + 5.5, 0, cz - 6.2), V(cx + 2.4, 0, cz - 4.6)], false, 1.2);
    place('ser', cx + 1, 4.2, cz + 2); out.map.push({ x: cx, z: cz + 2, r: 8, col: '#a4e0b3' });
    REGIONS.push({ name: '光面内质网', x: cx, z: cz + 2, r: 12.5 });
  }

  // ================================================================ Golgi: a stack of curved cisternae, cis (yellow, facing the ER) to trans (orange)
  {
    const GC = V(-53, 0, 59), radii = [28.4, 24.7, 21, 17.3, 13.6], span = [29, 28, 26, 24, 21], ves = [];
    radii.forEach((r, i) => {
      const cA = col(PAL.golgi[i]), cB = cA.clone().lerp(col('#fff3c0'), 0.3), pts = arcPts(GC.x, GC.z, r, -45 - span[i], -45 + span[i], 6);
      const hh = (u, P) => 2.5 + 0.22 * Math.sin(P.x * 0.6 + i), g = sweep(pts, { seg: 0.85, sides: 14, pow: 2.5, w: (u) => 1.1 + 0.75 * Math.abs(2 * u - 1) ** 4, h: hh, y: (u, P) => hh(u, P) - 0.5, lump: 0.12, lumpF: 0.55,
        color: (c, u, a, P, ny) => c.copy(cA).lerp(cB, Math.max(0, ny) * 0.7), shade: contact });
      mesh(g); const cv = g.userData.curve, m = Math.ceil(g.userData.len / 1.3);
      for (let k = 0; k <= m; k++) { const p = cv.getPointAt(k / m); for (let y = 0.8; y < 4.6; y += 1.3) addSph(p.x, y, p.z, 1.25); }
      // vesicles budding from the swollen rims
      for (const e of [0, 1]) if ((i + e) % 2 === 0 || i === 4) { const p = cv.getPointAt(e), t = cv.getTangentAt(e).multiplyScalar(e ? 1 : -1), r2 = rr(0.85, 1.25); ves.push({ p: V(p.x + t.x * (2.4 + r2), rr(1, 3.4), p.z + t.z * (2.4 + r2)), s: r2, c: PAL.golgi[i] }); }
    });
    const gx = GC.x + Math.cos(-45 * RAD) * 21, gz = GC.z + Math.sin(-45 * RAD) * 21;
    for (let i = 0; i < 9; i++) { const a = (-45 + rr(-34, 34)) * RAD, r = rr(7.5, 11), s = rr(0.7, 1.2); ves.push({ p: V(GC.x + Math.cos(a) * r, s * 0.8 + rr(0, 1.4), GC.z + Math.sin(a) * r), s, c: PAL.golgi[3 + (i % 2)] }); }   // leaving the trans face for the membrane
    for (let i = 0; i < 5; i++) { const a = (-45 + rr(-24, 24)) * RAD, r = rr(31.4, 34.5), s = rr(0.6, 0.85); ves.push({ p: V(GC.x + Math.cos(a) * r, s * 0.8 + rr(0.2, 2), GC.z + Math.sin(a) * r), s, c: PAL.golgi[0] }); }           // arriving at the cis face from the ER
    ves.forEach((v) => addSph(v.p.x, v.p.y, v.p.z, v.s));
    inst(BALL, ves);
    place('golgi', gx + 9.5, 6.6, gz - 9.5); place('vesicle', GC.x + 7.5, 4.4, GC.z - 6);
    out.map.push({ x: gx, z: gz, r: 9, col: '#f49d31' });
    REGIONS.push({ name: '高尔基体', x: gx, z: gz, r: 17 });
    out.paths.push({ curve: new THREE.CatmullRomCurve3([V(-46, 2.4, 6), V(-38, 3, 20), V(gx + 10, 5.6, gz - 10), V(gx, 6.2, gz), V(GC.x + 6, 2.2, GC.z - 5), V(GC.x - 1, 1.6, GC.z - 0.5)]), n: 6, speed: 0.035, color: PAL.golgi[1], r: 0.75 });
  }

  // ================================================================ central vacuole: one big glossy bag of cell sap inside its membrane, the tonoplast
  {
    const X0 = 32, Z0 = -6, y0 = 0.2;
    const f0 = (x, y, z) => sd.smin(sd.smin(sd.ell(x, y - 0.6, z, 25, 13.5, 18), sd.ell(x - 15, y - 0.6, z - 14, 15.5, 11.5, 13), 9), sd.ell(x + 13, y - 0.6, z + 9.5, 14.5, 10.5, 12), 9);
    const f = (x, y, z) => f0(x, y, z) + 0.3 * lumps(x, y, z, 0.15);
    const cA = col(PAL.vac), cB = col(PAL.vacHi), cW = col(PAL.vacWarm);
    const marble = (x, y, z) => { const w = lumps(x, y, z, 0.11); return 0.5 + 0.5 * Math.sin((x * 0.21 + z * 0.16 + y * 0.3) + 3.2 * w + 1.4 * lumps(x * 2.2, y * 2.2, z * 2.2, 0.21)); };
    const g = meshSDF(f, [-31, -0.4, -24], [34, 15.6, 29], 0.8, { tone: 0.02, aoK: 0.5, aoR: 2, color: (c, x, y, z) => { const m = marble(x, y, z); c.copy(cA).lerp(cB, m * m * m * 0.8).lerp(cW, sstep(8, 14.5, y) * 0.45); } });
    const mat = clay({ gloss: true, roughness: 0.26, clearcoat: 0.85, clearcoatRoughness: 0.2, bumpScale: 0.03, grain: 0.1, sheen: 0 });
    const m = mesh(g, mat); m.position.set(X0, y0, Z0);
    const wf = worldField(f0, X0, y0, Z0, 0, 33); sdfs.push(wf);
    // the tonoplast shows as a seam where the vacuole meets the ground
    const rim = []; for (let i = 0; i < 56; i++) { const a = i / 56 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); let lo = 0, hi = 40; for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (f(dx * mid, 0.5, dz * mid) < 0) lo = mid; else hi = mid; } rim.push(V(X0 + dx * (lo + 0.25), groundY(X0 + dx * lo, Z0 + dz * lo), Z0 + dz * (lo + 0.25))); }
    mesh(sweep(rim, { closed: true, seg: 1.1, sides: 10, w: 0.6, h: 0.55, y: 0.25, lump: 0.06, color: (c) => c.set(PAL.tonoplast), shade: () => 1 }));
    out.vacuole = { f: wf, meshes: [m], wob: 0, t: 0, told: false };
    place('vacuole', X0 - 27.5, 3.6, Z0 + 16.5);
    out.map.push({ x: X0, z: Z0, r: 19, col: '#bfdcf4' }, { x: X0 + 15, z: Z0 + 13, r: 12.5, col: '#bfdcf4' }, { x: X0 - 13, z: Z0 - 9, r: 11.5, col: '#bfdcf4' });
    REGIONS.push({ name: '中央液泡', x: X0 + 2, z: Z0 + 2, r: 26 });
  }

  // ================================================================ chloroplasts
  {
    // one cut open like a bowl: two membranes at the rim, the pale stroma, grana (stacks of thylakoid coins) joined by stroma lamellae
    const A = 14, B = 5.6, Cc = 8.6, H = 3.6, FL = 1.35;
    const body = (x, y, z) => sd.ell(x, y - 0.9, z, A, B, Cc) + 0.15 * lumps(x, y, z, 0.4), inn = (x, y, z, o) => sd.ell(x, y - 0.9, z, A - o, B + 2.5, Cc - o);
    const p1 = (x, y, z) => sd.smax(sd.smax(body(x, y, z), y - H, 0.7), -Math.max(inn(x, y, z, 1.3), 0.6 - y), 0.4);
    const p2 = (x, y, z) => sd.smax(sd.smax(inn(x, y, z, 1.22), y - (H - 0.5), 0.4), -Math.max(inn(x, y, z, 2.2), 1.0 - y), 0.35);
    const p3 = (x, y, z) => sd.smax(inn(x, y, z, 2.1), y - FL - 0.07 * lumps(x, y, z, 0.9), 0.3);
    const all = (x, y, z) => Math.min(p1(x, y, z), p2(x, y, z), p3(x, y, z));
    const b0 = [-A - 1, -0.5, -Cc - 1], b1 = [A + 1, H + 0.8, Cc + 1], o = (c) => ({ color: (k) => k.set(c), ao: all, aoR: 0.9 });
    const gOpen = [meshSDF(p1, b0, b1, 0.34, o(PAL.chlOut)), meshSDF(p2, b0, b1, 0.34, o(PAL.chlMid)), meshSDF(p3, b0, b1, 0.42, o(PAL.chlIn))];
    const collide = (x, y, z) => Math.min(sd.smax(Math.max(sd.ell(x, y - 0.9, z, A, B, Cc), y - H), -Math.max(inn(x, y, z, 2.1), FL - y), 0.3));
    const COIN = (() => { const R0 = 2.3, t = 0.4, r = 0.3, pr = []; pr.push(new THREE.Vector2(0.001, -t)); for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i / 5 * Math.PI; pr.push(new THREE.Vector2(R0 - r + Math.cos(a) * r, Math.sin(a) * (t))); } pr.push(new THREE.Vector2(0.001, t));
      return tint(new THREE.LatheGeometry(pr, 22), '#ffffff', { lump: 0.07, lumpF: 1.1, shade: (x, y, z) => 0.72 + 0.28 * sstep(1.2, 2.3, Math.hypot(x, z)) + (y > 0.2 ? 0.12 : 0) }); })();
    const STACKS = [[-7.6, -1.4, 5], [-2.2, 3.1, 4], [0.6, -3.2, 5], [5.6, 2.6, 4], [8.6, -1.6, 5]], LINKS = [[0, 1, 1], [0, 2, 3], [1, 2, 2], [1, 3, 1], [2, 4, 2], [3, 4, 3], [2, 3, 0]];
    const open = (x, z, yaw, tag) => {
      const y0 = groundY(x, z), grp = new THREE.Group(); grp.position.set(x, y0, z); grp.rotation.y = yaw; scene.add(grp);
      gOpen.forEach((g) => mesh(g, CLAY, grp));
      sdfs.push(worldField(collide, x, y0, z, yaw, A + 1));
      const coins = [], cs = Math.cos(yaw), sn = Math.sin(yaw), gC = col(PAL.granum);
      STACKS.forEach(([sx, sz, n], si) => {
        for (let i = 0; i < n; i++) { const k = 0.8 + 0.2 * (i / (n - 1)); coins.push({ p: V(sx + rr(-0.12, 0.12), FL + 0.42 + i * 0.84, sz + rr(-0.12, 0.12)), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.04, 0.04), rr(0, 6.3), rr(-0.04, 0.04))), s: V(rr(0.96, 1.04), 1, rr(0.96, 1.04)), c: '#' + gC.clone().multiplyScalar(k).getHexString() }); }
        for (let i = 0; i < n; i++) addSph(x + sx * cs + sz * sn, y0 + FL + 0.5 + i * 0.84, z - sx * sn + sz * cs, 2.05);
      });
      inst(COIN, coins, grp);
      for (const [a, b, lv] of LINKS) { const p = STACKS[a], q = STACKS[b], y = FL + 0.5 + lv * 0.84, d = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / d, uz = (q[1] - p[1]) / d;
        mesh(sweep([V(p[0] + ux * 1.6, y, p[1] + uz * 1.6), V((p[0] + q[0]) / 2, y - 0.22, (p[1] + q[1]) / 2), V(q[0] - ux * 1.6, y, q[1] - uz * 1.6)], { seg: 0.6, sides: 8, w: (u) => 0.62 + 0.5 * Math.abs(2 * u - 1) ** 2, h: 0.2, lump: 0.03, capK: 0.2, color: (c) => c.set(PAL.lamella), shade: () => 1 }), CLAY, grp); }
      inst(BALL, [{ p: V(-11, FL + 0.55, 1.5), s: V(1.5, 0.9, 1.1), c: PAL.starch }, { p: V(11.2, FL + 0.3, 1.2), s: 0.45, c: '#f3d34a' }, { p: V(10.2, FL + 0.3, 2.4), s: 0.36, c: '#f3d34a' }], grp);
      mesh(tint(new THREE.TorusGeometry(0.85, 0.17, 6, 16).rotateX(Math.PI / 2), '#1f6a2e'), CLAY, grp).position.set(3.2, FL + 0.2, 5.3);
      out.map.push({ x, z, r: 10, col: '#3c9a55' }); REGIONS.push({ name: '叶绿体', x, z, r: 15 });
      if (tag === 0) { place('chloroplast', x - 4, 4.6, z + 12.4); }
      if (tag === 1) { const s = STACKS[2]; place('granum', x + s[0] * cs + s[1] * sn, y0 + FL + 5 * 0.84 + 1.6, z - s[0] * sn + s[1] * cs); }
    };
    open(30, -46, 0.12, 0); open(50, 40, -0.5, 1);
    // one left whole
    const cb = (x, y, z) => sd.ell(x, y - 1.2, z, 10.5, 5.2, 6.6), cOut = col(PAL.chlOut), cHi = col(PAL.wallHi);
    const gClosed = meshSDF((x, y, z) => cb(x, y, z) + 0.2 * lumps(x, y, z, 0.42), [-11.5, -0.5, -7.6], [11.5, 7.4, 7.6], 0.5, { color: (c, x, y) => c.copy(cOut).lerp(cHi, sstep(3, 6.6, y) * 0.5), ao: (x, y, z) => Math.min(cb(x, y, z), y), aoR: 1.3 });
    for (const [x, z, yaw] of [[66, -34, 1.15]]) { const y0 = groundY(x, z), m = mesh(gClosed); m.position.set(x, y0, z); m.rotation.y = yaw; sdfs.push(worldField(cb, x, y0, z, yaw, 11.5)); out.map.push({ x, z, r: 8, col: '#3c9a55' }); REGIONS.push({ name: '叶绿体', x, z, r: 12 }); }
  }

  // ================================================================ mitochondria
  {
    // cut open: outer membrane, inner membrane folded into cristae that reach across the matrix
    const A = 11.5, B = 5, Cc = 5.7, H = 3.3, FL = 1.25, bend = (x, z) => (z + 0.013 * x * x - 0.9) / (1 - 0.13 * Math.exp(-(x * x) / 14));
    const body = (x, y, z) => sd.ell(x, y - 0.8, bend(x, z), A, B, Cc) + 0.14 * lumps(x, y, z, 0.45), inn = (x, y, z, o) => sd.ell(x, y - 0.8, bend(x, z), A - o, B + 2.5, Cc - o);
    const p1 = (x, y, z) => sd.smax(sd.smax(body(x, y, z), y - H, 0.65), -Math.max(inn(x, y, z, 1.2), 0.6 - y), 0.4);
    const p2 = (x, y, z) => sd.smax(sd.smax(inn(x, y, z, 1.12), y - (H - 0.45), 0.35), -Math.max(inn(x, y, z, 1.95), 1.0 - y), 0.3);
    const p3 = (x, y, z) => sd.smax(inn(x, y, z, 1.85), y - FL - 0.06 * lumps(x, y, z, 1), 0.3);
    const AMP = Cc - 2.85, OM = Math.PI * 2 / 5.3, XL = A - 2.7;
    const p4 = (x, y, z) => { const zb = bend(x, z), s = AMP * Math.sin(OM * x + 0.6), k = AMP * OM * Math.cos(OM * x + 0.6), d = Math.abs(zb - s) / Math.sqrt(1 + k * k) - 0.62; return sd.smax(sd.smax(d, y - (H - 0.5) - 0.12 * Math.sin(x * 1.3), 0.45), Math.abs(x) - XL, 0.5); };
    const all = (x, y, z) => Math.min(p1(x, y, z), p2(x, y, z), p3(x, y, z), p4(x, y, z));
    const b0 = [-A - 1, -0.5, -Cc - 2.6], b1 = [A + 1, H + 0.8, Cc + 1.2], o = (c) => ({ color: (k) => k.set(c), ao: all, aoR: 0.8 });
    const gOpen = [meshSDF(p1, b0, b1, 0.32, o(PAL.mitoOut)), meshSDF(p2, b0, b1, 0.32, o(PAL.mitoMid)), meshSDF(p3, b0, b1, 0.4, o(PAL.matrix)), meshSDF(p4, b0, b1, 0.26, o(PAL.crista))];
    const collide = (x, y, z) => Math.min(sd.smax(Math.max(sd.ell(x, y - 0.8, bend(x, z), A, B, Cc), y - H), -Math.max(inn(x, y, z, 1.85), FL - y), 0.3), p4(x, y, z));
    const open = (x, z, yaw, tag) => {
      const y0 = groundY(x, z), grp = new THREE.Group(); grp.position.set(x, y0, z); grp.rotation.y = yaw; scene.add(grp);
      gOpen.forEach((g) => mesh(g, CLAY, grp));
      mesh(tint(new THREE.TorusGeometry(0.7, 0.15, 6, 16).rotateX(Math.PI / 2), '#b23a2a'), CLAY, grp).position.set(-8.2, FL + 0.18, -0.6);
      sdfs.push(worldField(collide, x, y0, z, yaw, A + 1.5));
      out.map.push({ x, z, r: 8, col: '#e55f37' }); REGIONS.push({ name: '线粒体', x, z, r: 12.5 });
      if (tag === 0) place('mitochondrion', x + 1, 6, z + 0.5);
    };
    open(-2, 27, 0.25, 0); open(25, 51, -0.2, 1);
    const cb = (x, y, z) => sd.ell(x, y - 1.1, bend(x, z), 9, 4.4, 4.6), cO = col(PAL.mitoOut), cHi = col('#f6895a');
    const gClosed = meshSDF((x, y, z) => cb(x, y, z) + 0.17 * lumps(x, y, z, 0.5), [-10, -0.5, -7], [10, 6.4, 5.8], 0.45, { color: (c, x, y) => c.copy(cO).lerp(cHi, sstep(2.5, 5.6, y) * 0.55), ao: (x, y, z) => Math.min(cb(x, y, z), y), aoR: 1.2 });
    for (const [x, z, yaw] of [[-68, -22, 1.45]]) { const y0 = groundY(x, z), m = mesh(gClosed); m.position.set(x, y0, z); m.rotation.y = yaw; sdfs.push(worldField(cb, x, y0, z, yaw, 10)); out.map.push({ x, z, r: 6.5, col: '#e55f37' }); REGIONS.push({ name: '线粒体', x, z, r: 10 }); }
  }

  // ================================================================ peroxisomes: small single-membrane bags; one cut open to show its crystal core
  {
    const r = 2.7, cy = 2.1, oct = (x, y, z) => Math.min(x, y - cy, z);
    const s1 = (x, y, z) => sd.smax(sd.smax(sd.sphere(x, y - cy, z, r) + 0.06 * lumps(x, y, z, 1.2), -sd.sphere(x, y - cy, z, r - 0.55), 0.2), oct(x, y, z), 0.25);
    const s2 = (x, y, z) => sd.smax(sd.sphere(x, y - cy, z, r - 0.5), oct(x, y, z) + 0.22, 0.2);
    const s3 = (x, y, z) => { const a = x - 0.45, b = y - cy - 0.45, c = z - 0.45, u = (a + c) * 0.7071, w = (c - a) * 0.7071; return sd.rbox(u, b, w, 0.78, 0.78, 0.78, 0.12); };
    const all = (x, y, z) => Math.min(s1(x, y, z), s2(x, y, z), s3(x, y, z), y), b0 = [-r - 0.5, -0.3, -r - 0.5], b1 = [r + 0.5, cy + r + 0.5, r + 0.5];
    const x = 14, z = 37, y0 = groundY(x, z), grp = new THREE.Group(); grp.position.set(x, y0, z); grp.rotation.y = -0.6; scene.add(grp);
    mesh(meshSDF(s1, b0, b1, 0.2, { color: (c) => c.set(PAL.perox), ao: all, aoR: 0.5 }), CLAY, grp); mesh(meshSDF(s2, b0, b1, 0.22, { color: (c) => c.set(PAL.peroxIn), ao: all, aoR: 0.5 }), CLAY, grp); mesh(meshSDF(s3, b0, b1, 0.14, { color: (c) => c.set(PAL.crystal), ao: all, aoR: 0.4 }), CLAY, grp);
    addSph(x, y0 + cy, z, r);
    place('peroxisome', x + 0.8, y0 + cy + r + 1.5, z + 0.8); out.map.push({ x, z, r: 2.6, col: '#e9b644' }); REGIONS.push({ name: '过氧化物酶体', x, z, r: 5 });
    const whole = []; for (const [px, pz, pr] of [[37, 28, 2.3], [-14, 44, 2.0], [6, -46, 2.2]]) { const py = groundY(px, pz) + pr * 0.8; whole.push({ p: V(px, py, pz), s: pr, c: PAL.perox }); addSph(px, py, pz, pr); out.map.push({ x: px, z: pz, r: pr, col: '#e9b644' }); }
    inst(BALL, whole);
  }

  // ================================================================ cytoskeleton: stiff microtubules along the wall, thin actin cables across the ground
  {
    const cT = col(PAL.tubule);
    for (const t of [0.0, 0.5, 0.75]) for (let k = 0; k < 3; k++) {
      const pts = [], i0 = -3 - (k % 2), i1 = 3 + ((k + 1) % 2); for (let i = i0; i <= i1; i++) { const r = rimAt(t + i * 0.011 + k * 0.004, WALK + 2.4 + k * 2.0); pts.push(V(r.x, groundY(r.x, r.z) + 0.5, r.z)); }
      mesh(sweep(pts, { seg: 1.4, sides: 8, w: 0.62, h: 0.62, lump: 0.05, color: (c, u) => c.copy(cT).multiplyScalar(0.9 + 0.2 * Math.sin(u * 44)), shade: (y) => 0.55 + 0.45 * sstep(0, 0.9, y) }));
      out.mapLines.push({ col: '#3fa98b', w: 1.5, pts: pts.map((p) => [p.x, p.z]) });
    }
    const cables = [[[-6, 46], [0, 30], [2, 14], [-2, 2], [4, -8], [2, -24], [10, -34]], [[-52, 36], [-30, 28], [-12, 16], [2, 12], [8, 10]]];
    cables.forEach((ln, i) => {
      const pts = ln.map(([x, z]) => V(x, groundY(x, z) + 0.2, z));
      mesh(sweep(pts, { seg: 1.2, sides: 6, w: 0.24, h: 0.2, lump: 0.02, color: (c) => c.set(PAL.actin), shade: () => 1 }), CLAY, scene, false);
      out.mapLines.push({ col: '#f6a493', w: 1, pts: ln });
      out.paths.push({ curve: new THREE.CatmullRomCurve3(pts.map((p) => p.clone().setY(p.y + 0.75))), n: 2, speed: 0.012, color: i ? PAL.perox : PAL.golgi[1], r: 0.55 });
    });
    place('cytoskeleton', 0.5, 2.8, 12);
  }
  { const w = rimAt(0.27, WALK + 2.2), mb = rimAt(0.235, WALK + 1.6); place('cytoplasm', 10, 3, 40); place('cellwall', w.x, 4.5, w.z); place('membrane', mb.x, 3.2, mb.z); }
  place('plasmodesma', pdm[0][0], 3.6, pdm[0][1]);

  // ================================================================ the ground: cytoplasm, coarse orange clay; darker where things are pressed into it
  {
    const NX = 124, NZ = 104, g = new THREE.PlaneGeometry(198, 166, NX, NZ); g.rotateX(-Math.PI / 2); g.deleteAttribute('uv');
    const pa = g.attributes.position, cl = new Float32Array(pa.count * 3), c = new THREE.Color(), cG = col(PAL.ground), cLo = col(PAL.groundLo), cHi = col(PAL.groundHi), cF = col(PAL.nucFloor), cFd = col(PAL.nucFloorDeep);
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), z = pa.getZ(i), y = groundY(x, z); pa.setY(i, y);
      const m = lumps(x, 0, z, 0.09) + 0.5 * lumps(x * 3.1, 0, z * 3.1, 0.11); c.copy(cG).lerp(m > 0 ? cHi : cLo, Math.min(1, Math.abs(m)) * 0.55);
      const dn = nucD(x, z); if (dn < NUC.r) { c.lerp(cF, sstep(NUC.r - 1.2, NUC.r - 3.4, dn)); const k = sstep(-0.4, -7, gateD(x - NUC.c.x, z - NUC.c.z)) * sstep(NUC.r - NUC.th + 0.4, NUC.r - NUC.th - 1.6, dn); c.lerp(cFd, 0.75 * k).multiplyScalar(1 - 0.5 * k); }
      let d = freeAt(x, y + 0.35, z); const wd = wallInfo(x, z).d; if (wd - 0.4 < d) d = wd - 0.4;
      const ao = 0.5 + 0.5 * sstep(-0.2, 3.4, d); cl[i * 3] = c.r * (0.5 + 0.5 * ao); cl[i * 3 + 1] = c.g * (0.3 + 0.7 * ao); cl[i * 3 + 2] = c.b * (0.36 + 0.64 * ao);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.computeVertexNormals();
    const idx = g.index.array, keep = [];
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], d = idx[i + 2]; if (wallInfo((pa.getX(a) + pa.getX(b) + pa.getX(d)) / 3, (pa.getZ(a) + pa.getZ(b) + pa.getZ(d)) / 3).d > -(WALK + 3)) keep.push(a, b, d); }
    g.setIndex(keep);
    mesh(g, clay({ bump: TEX.floor, bumpScale: 0.5, grain: 0.085, roughness: 0.9, broad: 5 }), scene, false);
    STATS.tris += keep.length / 3;
  }

  // thumb dents: a low rim of pushed-up clay round a darker hollow. The ground mesh is too coarse to press them in for real, so the
  // rim is a rope and the hollow a disc painted darker toward its middle; more of them round the landing site
  {
    const parts = [], cRim = col(PAL.groundHi), cLo = col(PAL.groundLo), k = new THREE.Color(), done = [];
    for (let tries = 0; done.length < 34 && tries < 900; tries++) {
      const near = done.length < 14, x = near ? SPAWN.x + rr(-26, 26) : rr(-78, 78), z = near ? SPAWN.z + rr(-20, 12) : rr(-62, 62), r = rr(0.6, 1.5), y = groundY(x, z);
      if (wallInfo(x, z).d < r + 2 || nucD(x, z) < NUC.r + r + 1 || freeAt(x, y + 0.4, z) < r + 0.9 || Math.hypot(x - SPAWN.x, z - SPAWN.z) < r + 1.6 || done.some((d) => Math.hypot(x - d[0], z - d[1]) < r + d[2] + 1.2)) continue;
      done.push([x, z, r]);
      const pts = [], a0 = rr(0, 6.3), sq = rr(0.82, 1); for (let i = 0; i < 12; i++) { const a = a0 + i / 12 * Math.PI * 2, q = r * (1 + 0.07 * Math.sin(a * 3 + x)), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q * sq; pts.push(V(px, groundY(px, pz), pz)); }
      parts.push(sweep(pts, { closed: true, seg: 0.35, sides: 7, w: 0.2 + r * 0.06, h: 0.075, y: 0.01, lump: 0.02, color: (c, u, a, P, ny) => c.copy(cRim).lerp(cLo, 0.25 + 0.5 * Math.max(0, -ny)), shade: () => 1 }));
      const g = new THREE.CircleGeometry(r, 18).rotateX(-Math.PI / 2); g.scale(1, 1, sq); g.rotateY(-a0 * 0); g.translate(x, y + 0.035, z); g.deleteAttribute('uv');
      const pa = g.attributes.position, cl = new Float32Array(pa.count * 3);
      for (let i = 0; i < pa.count; i++) { const px = pa.getX(i), pz = pa.getZ(i), d = Math.hypot(px - x, (pz - z) / sq) / r; pa.setY(i, groundY(px, pz) + 0.03 - 0.02 * (1 - d)); k.copy(cLo).multiplyScalar(0.8 + 0.2 * d * d); cl.set([k.r, k.g, k.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.computeVertexNormals(); parts.push(g);
    }
    if (parts.length) { const m = clay({ bump: TEX.floor, bumpScale: 0.5, grain: 0.085, roughness: 0.9, broad: 5 }); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; mesh(mergeGeometries(parts, false), m, scene, false); }
  }

  // crumbs of clay left lying on the ground: something near the lens in every view, and the eye reads speed from them when walking
  {
    const list = [], n = Math.round(640 * (0.4 + 0.6 * Quality.L.motes)), tones = ['#f6a068', '#cf5f3a', '#f9c9a0', '#e87d48', '#f3b47c', '#fbe0c4'], q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0, tries = 0; list.length < n && tries < n * 6; tries++) {
      const x = rr(-84, 84), z = rr(-68, 68); if (wallInfo(x, z).d < 0.8 || nucD(x, z) < NUC.r + 1.5) continue;
      const big = rnd() < 0.07, r = big ? rr(0.22, 0.4) : rr(0.045, 0.15), y = groundY(x, z); if (freeAt(x, y + r, z) < r + 0.25) continue;
      if (big && Math.hypot(x - SPAWN.x, z - SPAWN.z) < 4) continue;
      list.push({ p: V(x, y + r * 0.42, z), s: V(r * rr(0.8, 1.3), r * rr(0.5, 0.8), r * rr(0.8, 1.3)), q: q.setFromEuler(e.set(rr(-0.3, 0.3), rr(0, 6.3), rr(-0.3, 0.3))).clone(), c: tones[(rnd() * tones.length) | 0] }); i++;
    }
    const BIT = tint(new THREE.IcosahedronGeometry(1, 0), '#ffffff', { tone: 0 }); BIT.setAttribute('normal', BIT.attributes.position.clone());   // 20 triangles, shaded round
    inst(BIT, list.filter((o) => o.s.x < 0.2), scene, CLAY, true); inst(DOT, list.filter((o) => o.s.x >= 0.2), scene, CLAY, true); STATS.tris += list.length * 24;
  }

  // dust motes hanging in the light
  {
    const n = Math.round(380 * Quality.L.motes), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([rr(-80, 80), rr(0.8, 24), rr(-64, 64)], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
    out.dust = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.3, map: new THREE.CanvasTexture(cv), color: '#fff2d2', transparent: true, opacity: 0.6, depthWrite: false }));
    scene.add(out.dust);
  }
  out.stats = { ms: Math.round(performance.now() - t00), tris: Math.round(STATS.tris), sdfMs: Math.round(STATS.evalMs), meshes: STATS.meshes };
  return out;
}
