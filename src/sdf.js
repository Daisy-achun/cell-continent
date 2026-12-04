// Shapes as distance fields, turned into triangle meshes once at load (surface nets), after cold-smoke's 06_sdfmesh.js.
// A field is a plain function f(x, y, z) -> signed distance (negative inside). Parts are pressed together with smin, so a
// model reads as one lump of clay, not as primitives stuck together. Normals, creases (AO) and colour are baked per vertex.
import * as THREE from 'three';
import { Quality } from './quality.js';

const sqrt = Math.sqrt, abs = Math.abs;
export const sd = {
  smin(a, b, k) { const h = k - abs(a - b); if (h <= 0) return a < b ? a : b; return (a < b ? a : b) - h * h / k * 0.25; },
  smax(a, b, k) { const h = k - abs(a - b); if (h <= 0) return a > b ? a : b; return (a > b ? a : b) + h * h / k * 0.25; },
  sphere(x, y, z, r) { return sqrt(x * x + y * y + z * z) - r; },
  ell(x, y, z, a, b, c) { const px = x / a, py = y / b, pz = z / c, k0 = sqrt(px * px + py * py + pz * pz), qx = px / a, qy = py / b, qz = pz / c, k1 = sqrt(qx * qx + qy * qy + qz * qz); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(a, b, c); },
  capsule(x, y, z, ax, ay, az, bx, by, bz, r) {
    const px = x - ax, py = y - ay, pz = z - az, ex = bx - ax, ey = by - ay, ez = bz - az;
    let h = (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez); h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = px - ex * h, dy = py - ey * h, dz = pz - ez * h; return sqrt(dx * dx + dy * dy + dz * dz) - r;
  },
  rbox(x, y, z, hx, hy, hz, r) {
    const qx = abs(x) - hx + r, qy = abs(y) - hy + r, qz = abs(z) - hz + r, ax = qx > 0 ? qx : 0, ay = qy > 0 ? qy : 0, az = qz > 0 ? qz : 0;
    return sqrt(ax * ax + ay * ay + az * az) + Math.min(Math.max(qx, qy, qz), 0) - r;
  },
  // a coin lying flat: radius R, half thickness t, edge rounded by r
  disc(x, y, z, R, t, r) { const qx = sqrt(x * x + z * z) - R + r, qy = abs(y) - t + r, ax = qx > 0 ? qx : 0, ay = qy > 0 ? qy : 0; return sqrt(ax * ax + ay * ay) + Math.min(Math.max(qx, qy), 0) - r; },
  torus(x, y, z, R, r) { const q = sqrt(x * x + z * z) - R; return sqrt(q * q + y * y) - r; },
};
// slow unevenness, as left by thumbs: about -1..1
export const lumps = (x, y, z, f) => Math.sin(x * f + 1.3) * Math.cos(z * f * 0.9 - 0.7) * 0.55 + Math.sin((x + z) * f * 1.9 + y * f * 1.4) * 0.3 + Math.cos(y * f * 2.3 + x * f * 0.7 - z * f * 0.4) * 0.25;

// f -> { pos, idx }: surface nets over the box b0..b1 with the given cell; only the blocks near the surface are sampled finely
function nets(f, b0, b1, cell, S = 4) {
  const cnt = (d) => Math.ceil((b1[d] - b0[d]) / cell / S) * S + 1;
  const nx = cnt(0), ny = cnt(1), nz = cnt(2), nxy = nx * ny, vals = new Float32Array(nxy * nz).fill(NaN);
  const x0 = b0[0], y0 = b0[1], z0 = b0[2];
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) vals[i + j * nx + k * nxy] = f(x0 + i * cell, y0 + j * cell, z0 + k * cell);
  const thr = S * cell * 2.1, blocks = [];
  for (let k = 0; k < nz - 1; k += S) for (let j = 0; j < ny - 1; j += S) for (let i = 0; i < nx - 1; i += S) {
    let near = false;
    for (let c = 0; c < 8 && !near; c++) { const v = vals[i + (c & 1) * S + (j + ((c >> 1) & 1) * S) * nx + (k + ((c >> 2) & 1) * S) * nxy]; if (v < thr && v > -thr) near = true; }
    if (!near) continue;
    blocks.push(i, j, k);
    for (let kk = k; kk <= k + S; kk++) for (let jj = j; jj <= j + S; jj++) { let p = i + jj * nx + kk * nxy; for (let ii = i; ii <= i + S; ii++, p++) if (vals[p] !== vals[p]) vals[p] = f(x0 + ii * cell, y0 + jj * cell, z0 + kk * cell); }
  }
  const cx = nx - 1, cy = ny - 1, cxy = cx * cy, cellV = new Int32Array(cxy * (nz - 1)).fill(-1);
  const pos = [], cells = [], OFF = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
  const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7], v = new Float64Array(8);
  for (let b = 0; b < blocks.length; b += 3) {
    const bi = blocks[b], bj = blocks[b + 1], bk = blocks[b + 2];
    for (let k = bk; k < bk + S; k++) for (let j = bj; j < bj + S; j++) for (let i = bi; i < bi + S; i++) {
      const p = i + j * nx + k * nxy; let mask = 0, bad = false;
      for (let c = 0; c < 8; c++) { const q = vals[p + OFF[c]]; if (q !== q) { bad = true; break; } v[c] = q; if (q < 0) mask |= 1 << c; }
      if (bad || mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let e = 0; e < 24; e += 2) {
        const a = E[e], c = E[e + 1], va = v[a], vb = v[c]; if ((va < 0) === (vb < 0)) continue;
        const t = va / (va - vb);
        sx += (a & 1) + ((c & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((c >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((c >> 2) & 1) - ((a >> 2) & 1)) * t; n++;
      }
      cellV[i + j * cx + k * cxy] = pos.length / 3; cells.push(i, j, k);
      pos.push(x0 + (i + sx / n) * cell, y0 + (j + sy / n) * cell, z0 + (k + sz / n) * cell);
    }
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) { const t = b; b = d; d = t; }
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], cx2 = pos[c * 3], cy2 = pos[c * 3 + 1], cz2 = pos[c * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2], dx = pos[d * 3], dy = pos[d * 3 + 1], dz = pos[d * 3 + 2];
    if ((ax - cx2) ** 2 + (ay - cy2) ** 2 + (az - cz2) ** 2 <= (bx - dx) ** 2 + (by - dy) ** 2 + (bz - dz) ** 2) idx.push(a, b, c, a, c, d); else idx.push(a, b, d, b, c, d);
  };
  for (let q = 0; q < cells.length; q += 3) {
    const i = cells[q], j = cells[q + 1], k = cells[q + 2], p = i + j * nx + k * nxy, c0 = i + j * cx + k * cxy, v0 = vals[p], in0 = v0 < 0;
    if (j > 0 && k > 0 && in0 !== (vals[p + 1] < 0)) quad(cellV[c0], cellV[c0 - cx], cellV[c0 - cx - cxy], cellV[c0 - cxy], !in0);
    if (i > 0 && k > 0 && in0 !== (vals[p + nx] < 0)) quad(cellV[c0], cellV[c0 - cxy], cellV[c0 - cxy - 1], cellV[c0 - 1], !in0);
    if (i > 0 && j > 0 && in0 !== (vals[p + nxy] < 0)) quad(cellV[c0], cellV[c0 - 1], cellV[c0 - 1 - cx], cellV[c0 - cx], !in0);
  }
  return { pos, idx };
}

const _c = new THREE.Color();
export const STATS = { tris: 0, evalMs: 0, meshes: 0 };
// The crease colour: clay in a fold is darker and a little warmer, never grey.
const AO_LO = [0.50, 0.38, 0.44];
// meshSDF(f, b0, b1, cell, { color(c, x, y, z, nx, ny, nz), ao: field used for creases (default f), aoR: reach, tone: albedo mottling }) -> BufferGeometry
export function meshSDF(f, b0, b1, cell, o = {}) {
  if (!o.exact) cell *= Quality.L.geo || 1;      // a weaker phone gets the same shapes from fewer triangles (quality.js)
  const t0 = performance.now(), { pos, idx } = nets(f, b0, b1, cell, o.S || 4), n = pos.length / 3;
  const P = new Float32Array(pos), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  const e = cell * 0.7, g = o.ao || f, R = o.aoR || 1, tone = o.tone ?? 0.05, aoK = o.aoK ?? 1;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
    let nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d; const l = sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    N[i * 3] = nx; N[i * 3 + 1] = ny; N[i * 3 + 2] = nz;
    let occ = 0;
    if (aoK > 0) for (const [dd, w] of [[0.4 * R, 0.3], [1.0 * R, 0.35], [2.2 * R, 0.35]]) { const q = g(x + nx * dd, y + ny * dd, z + nz * dd) / dd; occ += w * (q >= 1 ? 0 : q <= 0 ? 1 : 1 - q); }
    let ao = 1 - Math.min(1, occ * 1.25 * aoK);
    if (o.color) { const k = o.color(_c, x, y, z, nx, ny, nz); if (typeof k === 'number') ao = 1 - (1 - ao) * k; } else _c.setRGB(1, 1, 1);   // a colour function may return how much of the crease shading this point takes
    const tn = 1 + tone * lumps(x * 1.7, y * 1.7, z * 1.7, 0.9);
    C[i * 3] = _c.r * tn * (AO_LO[0] + (1 - AO_LO[0]) * ao); C[i * 3 + 1] = _c.g * tn * (AO_LO[1] + (1 - AO_LO[1]) * ao); C[i * 3 + 2] = _c.b * tn * (AO_LO[2] + (1 - AO_LO[2]) * ao);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  STATS.tris += idx.length / 3; STATS.evalMs += performance.now() - t0; STATS.meshes++;
  return geo;
}

// A rope or a wall of clay swept along a path. The cross-section is a superellipse, half-width w(u) across and half-height h(u) up,
// with its centre lifted by y(u) above the path. Open ends are rounded off. Colour per vertex; lumps along the normals.
//   pts: [Vector3...]   o: { closed, seg, sides, w, h, y, pow, color(c, u, ang, p), lump, lumpF, shade(y) }
const _T = new THREE.Vector3(), _Nn = new THREE.Vector3(), _B = new THREE.Vector3(), _P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function sweep(pts, o = {}) {
  const closed = !!o.closed, curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), len = curve.getLength();
  const coarse = Quality.L.geo || 1, sides = Math.max(5, Math.round((o.sides || 14) / Math.sqrt(coarse))), n = Math.max(4, Math.ceil(len / ((o.seg || 0.8) * coarse))), pw = 2 / (o.pow || 2);
  const fn = (v, d) => (typeof v === 'function' ? v : () => (v ?? d));
  const W = fn(o.w, 1), H = fn(o.h, 1), Yc = fn(o.y, 0), K = closed ? 0 : 4, rings = [];
  // rings: { u, s (scale of the section), push (along the tangent) }
  for (let i = 0; i <= (closed ? n - 1 : n); i++) rings.push({ u: i / n, s: 1, push: 0 });
  if (!closed) {
    const cap = (u, dir) => { const out = []; for (let k = 1; k <= K; k++) { const a = k / K * Math.PI / 2; out.push({ u, s: Math.max(0.03, Math.cos(a)), push: dir * Math.sin(a) }); } return out; };
    rings.unshift(...cap(0, -1).reverse()); rings.push(...cap(1, 1));
  }
  const nr = rings.length, pos = new Float32Array(nr * sides * 3), col = new Float32Array(nr * sides * 3), us = new Float32Array(nr * sides);
  rings.forEach((r, ri) => {
    const u = r.u; curve.getPointAt(u, _P); curve.getTangentAt(u, _T);
    _Nn.crossVectors(UP, _T); if (_Nn.lengthSq() < 1e-4) _Nn.set(1, 0, 0); _Nn.normalize(); _B.crossVectors(_T, _Nn).normalize();
    const w = W(u, _P), h = H(u, _P), yc = Yc(u, _P), capR = Math.min(w, h * 2) * (o.capK ?? 1);
    for (let s = 0; s < sides; s++) {
      const a = s / sides * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const ex = Math.sign(ca) * Math.abs(ca) ** pw * w * r.s, ey = Math.sign(sa) * Math.abs(sa) ** pw * h * r.s, k = (ri * sides + s) * 3;
      pos[k] = _P.x + _Nn.x * ex + _B.x * ey + _T.x * r.push * capR; pos[k + 1] = _P.y + yc + _Nn.y * ex + _B.y * ey + _T.y * r.push * capR; pos[k + 2] = _P.z + _Nn.z * ex + _B.z * ey + _T.z * r.push * capR;
      us[ri * sides + s] = u;
    }
  });
  const idx = [], ring = (a) => ((a % nr) + nr) % nr;
  for (let r = 0; r < (closed ? nr : nr - 1); r++) for (let s = 0; s < sides; s++) {
    const a = r * sides + s, b = r * sides + (s + 1) % sides, c = ring(r + 1) * sides + s, d = ring(r + 1) * sides + (s + 1) % sides; idx.push(a, b, c, b, d, c);
  }
  if (!closed) { // close the two tips
    for (const [r, flip] of [[0, true], [nr - 1, false]]) { const c0 = pos.length / 3; void c0; for (let s = 1; s < sides - 1; s++) { const a = r * sides, b = r * sides + s, c = r * sides + s + 1; flip ? idx.push(a, b, c) : idx.push(a, c, b); } }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const na = geo.attributes.normal, amp = o.lump ?? 0.12, lf = o.lumpF ?? 0.45;
  if (amp) { for (let i = 0; i < pos.length; i += 3) { const d = amp * lumps(pos[i], pos[i + 1], pos[i + 2], lf); pos[i] += na.array[i] * d; pos[i + 1] += na.array[i + 1] * d * 0.6; pos[i + 2] += na.array[i + 2] * d; } geo.computeVertexNormals(); }
  const shade = o.shade || ((y) => 1), tone = o.tone ?? 0.05;
  for (let i = 0, v = 0; i < pos.length; i += 3, v++) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2]; _P.set(x, y, z);
    if (o.color) o.color(_c, us[v], (v % sides) / sides, _P, na.array[i + 1]); else _c.setRGB(1, 1, 1);
    const ao = Math.max(0, Math.min(1, shade(y, x, z))), tn = 1 + tone * lumps(x * 1.7, y * 1.7, z * 1.7, 0.9);
    col[i] = _c.r * tn * (AO_LO[0] + (1 - AO_LO[0]) * ao); col[i + 1] = _c.g * tn * (AO_LO[1] + (1 - AO_LO[1]) * ao); col[i + 2] = _c.b * tn * (AO_LO[2] + (1 - AO_LO[2]) * ao);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  STATS.tris += idx.length / 3; STATS.meshes++;
  geo.userData.curve = curve; geo.userData.len = len;
  return geo;
}

// give any ready-made geometry (a torus, a sphere) the same baked colour attribute, so it can share the clay material
export function tint(geo, color, { lump = 0, lumpF = 0.8, tone = 0.05, shade } = {}) {
  geo.deleteAttribute('uv');
  const pa = geo.attributes.position, na = geo.attributes.normal;
  if (lump) { for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), d = lump * lumps(x, y, z, lumpF); pa.setXYZ(i, x + na.getX(i) * d, y + na.getY(i) * d, z + na.getZ(i) * d); } }
  const col = new Float32Array(pa.count * 3); _c.set(color);
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), tn = 1 + tone * lumps(x * 3, y * 3, z * 3, 0.9), ao = shade ? shade(x, y, z) : 1; col[i * 3] = _c.r * tn * (AO_LO[0] + (1 - AO_LO[0]) * ao); col[i * 3 + 1] = _c.g * tn * (AO_LO[1] + (1 - AO_LO[1]) * ao); col[i * 3 + 2] = _c.b * tn * (AO_LO[2] + (1 - AO_LO[2]) * ao); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
