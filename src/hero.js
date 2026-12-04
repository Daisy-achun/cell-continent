// The astronaut, after the reference sheet (front, side, back): a big round white helmet with a wide visor of glossy black glass
// that catches a rainbow glint; purple ear cups with an orange stud; a twisted antenna with an orange ball; purple collar and
// shoulder straps; a purple chest panel with a teal and an orange button; purple cuffs, mittens with a thumb, and boots; on the
// back a rounded white pack with a purple badge, an orange knob on top and an orange stud on either side.
// Head and trunk are one distance field per colour (pressed together, creases baked); arms and legs are separate so they can swing.
// Units: 1.8 tall, feet at y = 0, facing -z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sd, lumps, meshSDF, tint } from './sdf.js';
import { Quality } from './quality.js';

const C = { suit: '#f5f1e9', trim: '#8a4fdc', orange: '#f68b1f', teal: '#2cc5cb', dark: '#17141f' };
const merge = (list) => mergeGeometries(list.map((g) => { if (g.index && g.index.array instanceof Uint16Array) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1)); return g; }), false);

// What the glass shows besides the sky: a rainbow glint on one side and a soft window light on the other, painted once
function glint() {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d');
  cx.fillStyle = '#000'; cx.fillRect(0, 0, N, N);
  const blob = (x, y, rx, ry, rot, paint) => {
    const t = document.createElement('canvas'); t.width = t.height = N; const c = t.getContext('2d');
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry); const m = c.createRadialGradient(0, 0, 0, 0, 0, 1); m.addColorStop(0, 'rgba(255,255,255,1)'); m.addColorStop(0.55, 'rgba(255,255,255,0.55)'); m.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = m; c.fillRect(-1, -1, 2, 2); c.restore();
    c.globalCompositeOperation = 'source-in'; c.fillStyle = paint(c); c.fillRect(0, 0, N, N); cx.globalCompositeOperation = 'lighter'; cx.drawImage(t, 0, 0);
  };
  blob(176, 84, 52, 30, -0.5, (c) => { const g = c.createLinearGradient(132, 112, 214, 52); [['#b03cf0', 0], ['#ff4f9a', 0.2], ['#ffa23c', 0.38], ['#ffe75a', 0.52], ['#5fe08a', 0.66], ['#45c9f5', 0.82], ['#5a6cf5', 1]].forEach(([k, s]) => g.addColorStop(s, k)); return g; });
  blob(84, 78, 60, 26, 0.42, () => 'rgba(150,160,190,0.5)');
  blob(70, 196, 46, 12, 0.3, () => 'rgba(70,60,120,0.5)');
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}

export function buildHero(mat) {
  const hero = new THREE.Group(), pivot = new THREE.Group(), body = new THREE.Group(); hero.add(pivot); pivot.position.y = 0.9; pivot.add(body); body.position.y = -0.9;   // the figure turns about its middle
  const HY = 1.24, HX = 0.5, HH = 0.465, HZ = 0.49, TOP = HY + HH;      // the helmet: centre and half sizes (a little wider than tall)
  const sup = (x, y, a, b, n) => Math.pow(Math.pow(Math.abs(x / a), n) + Math.pow(Math.abs(y / b), n), 1 / n) - 1;   // rounded rectangle, < 0 inside
  const WY = HY - 0.012, WA = 0.385, WB = 0.288, WN = 3.3;               // the window: centre height, half width, half height, roundness
  const win = (x, y, z, grow) => Math.max(sup(x, y - WY, WA + grow, WB + grow, WN) * 0.28, z + 0.1);
  const hel = (x, y, z) => sd.ell(x, y - HY, z, HX, HH, HZ);
  const torso = (x, y, z) => sd.smin(sd.ell(x, y - 0.67, z, 0.3, 0.24, 0.245), sd.ell(x, y - 0.47, z, 0.335, 0.22, 0.27), 0.12);
  const pack = (x, y, z) => sd.rbox(x, y - 0.635, z - 0.34, 0.235, 0.245, 0.13, 0.11);
  const stalk = (x, y, z) => { let d = 9; for (let i = 0; i < 4; i++) d = sd.smin(d, sd.ell(x - 0.014 * Math.sin(i * 2.1), y - (TOP + 0.012 + i * 0.05), z - 0.014 * Math.cos(i * 2.1), 0.058 - i * 0.006, 0.034, 0.058 - i * 0.006), 0.02); return d; };   // a twist of clay
  const helmet = (x, y, z) => sd.smax(hel(x, y, z), -win(x, y, z, 0), 0.04);
  const white = (x, y, z) => Math.min(sd.smin(helmet(x, y, z), sd.smin(torso(x, y, z), pack(x, y, z), 0.05), 0.04), stalk(x, y, z), sd.capsule(x, y, z, 0, 0.88, 0.37, 0, 0.92, 0.37, 0.022)) + 0.005 * lumps(x, y, z, 6);
  // the glass bulges out of the window: flush with the helmet at the sides, 4 cm proud in the middle
  const glass = (x, y, z) => Math.max(sd.ell(x, y - WY, z + 0.1, 0.445, 0.365, 0.43), win(x, y, z, 0.04));
  // the lip of the helmet round the window: a rolled bead
  const lip = (x, y, z) => Math.max(Math.hypot(sup(x, y - WY, WA, WB, WN) * 0.28, hel(x, y, z) + 0.004) - 0.04, z + 0.08);
  const ears = (x, y, z) => { const ax = Math.abs(x), r = Math.hypot(y - HY + 0.02, z - 0.02), d1 = Math.hypot(Math.max(ax - 0.535, 0), Math.max(r - 0.14, 0)) + Math.min(Math.max(ax - 0.535, r - 0.14), 0) - 0.03, d2 = Math.hypot(Math.max(ax - 0.57, 0), Math.max(r - 0.085, 0)) + Math.min(Math.max(ax - 0.57, r - 0.085), 0) - 0.02; return Math.max(Math.min(d1, d2), 0.4 - ax); };
  const collar = (x, y, z) => sd.torus(x, y - 0.845, z + 0.01, 0.24, 0.052);
  const panel = (x, y, z) => sd.rbox(x, y - 0.635, z + 0.262, 0.15, 0.085, 0.032, 0.04);
  const straps = (x, y, z) => { const ax = Math.abs(x) - 0.19, q = Math.hypot(Math.hypot(z - 0.02, (y - 0.63) * 0.92) - 0.285, ax) - 0.034; return Math.max(q, -(y - 0.6) - 0.02); };
  const badge = (x, y, z) => sd.rbox(x, y - 0.635, z - 0.47, 0.115, 0.125, 0.02, 0.055);
  const nozzles = (x, y, z) => { const ax = Math.abs(x) - 0.1, r = Math.hypot(ax, z - 0.34) - 0.05; return Math.hypot(Math.max(r, 0), Math.max(Math.abs(y - 0.395) - 0.022, 0)) + Math.min(Math.max(r, Math.abs(y - 0.395) - 0.022), 0) - 0.012; };
  const trim = (x, y, z) => Math.min(ears(x, y, z), collar(x, y, z), panel(x, y, z), straps(x, y, z), badge(x, y, z), nozzles(x, y, z)) + 0.004 * lumps(x, y, z, 7);
  const ball = (x, y, z) => sd.sphere(x, y - (TOP + 0.285), z, 0.088);
  const all = (x, y, z) => Math.min(white(x, y, z), glass(x, y, z), trim(x, y, z), ball(x, y, z), lip(x, y, z));
  const b0 = [-0.66, 0.18, -0.6], b1 = [0.66, 2.14, 0.62], o = (c, k = 1) => ({ color: (q) => q.set(c), ao: all, aoR: 0.16, aoK: k, tone: 0.02, exact: true });
  const parts = [
    // the wall of the window opening, behind the lip, is painted dark: left white it shows as a bright crack round the glass
    meshSDF(white, b0, b1, 0.036, Object.assign(o(C.suit, 0.8), { color: (q, x, y, z) => { if (z < -0.1 && hel(x, y, z) < -0.018 && win(x, y, z, 0.03) < 0) { q.set(C.dark); return 0.3; } q.set(C.suit); } })),
    meshSDF(trim, b0, [0.66, 1.5, 0.56], 0.026, o(C.trim)),
    meshSDF(lip, [-0.52, 0.86, -0.6], [0.52, 1.6, -0.04], 0.02, o('#fbf8f2', 0.25)), meshSDF(ball, [-0.12, TOP + 0.16, -0.12], [0.12, TOP + 0.4, 0.12], 0.03, o(C.orange, 0.3)),
  ];
  // studs and buttons: small balls of clay pressed on
  const stud = (x, y, z, r, c, sx = 1, sy = 1, sz = 1) => { const g = tint(new THREE.SphereGeometry(r, 14, 10), c, { tone: 0 }); g.scale(sx, sy, sz); g.translate(x, y, z); parts.push(g); };
  stud(0.065, 0.635, -0.296, 0.04, C.teal, 1, 1, 0.55); stud(-0.065, 0.635, -0.296, 0.04, C.orange, 1, 1, 0.55);              // chest: teal on the astronaut's left, orange on the right
  for (const sx of [-1, 1]) { stud(sx * 0.592, HY - 0.02, 0.02, 0.05, C.orange, 0.5, 1, 1); stud(sx * 0.238, 0.62, 0.35, 0.036, C.orange, 0.5, 1, 1); }   // ear cups, sides of the pack
  stud(0, 0.635, 0.492, 0.04, C.orange, 1, 1, 0.5); stud(0, 0.945, 0.37, 0.042, C.orange);                                      // the badge, the knob on top of the pack
  const m = new THREE.Mesh(merge(parts), mat); m.castShadow = true; m.receiveShadow = true; body.add(m);

  // the glass: black, glossy, its own material (the sky reflects in it); the glint is painted on, so it is there on every phone
  { const g = meshSDF(glass, [-0.5, 0.9, -0.6], [0.5, 1.58, -0.04], 0.022, { exact: true, aoK: 0, tone: 0 }), p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = 0.5 - p.getX(i) / 0.9; uv[i * 2 + 1] = 0.5 + (p.getY(i) - WY) / 0.68; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.deleteAttribute('color');
    const P = { color: '#07070c', roughness: 0.1, metalness: 0, emissive: '#ffffff', emissiveMap: glint(), emissiveIntensity: 0.8 };
    const gm = Quality.L.physical ? new THREE.MeshPhysicalMaterial(Object.assign(P, { clearcoat: 1, clearcoatRoughness: 0.05 })) : new THREE.MeshStandardMaterial(P);
    const v = new THREE.Mesh(g, gm); v.castShadow = true; body.add(v); }

  // arms: a short sleeve, a cuff, a mitten with a thumb. Pivot at the shoulder, hanging down
  const arm = (() => { const sleeve = (x, y, z) => sd.capsule(x, y, z, 0, 0, 0, 0, -0.26, 0, 0.112), cuff = (x, y, z) => sd.torus(x, y + 0.27, z, 0.098, 0.048), mit = (x, y, z) => sd.smin(sd.ell(x, y + 0.4, z, 0.118, 0.14, 0.122), sd.sphere(x, y + 0.36, z + 0.115, 0.052), 0.035);
    const f = (x, y, z) => Math.min(sleeve(x, y, z), cuff(x, y, z), mit(x, y, z)), b = [[-0.2, -0.6, -0.22], [0.2, 0.14, 0.2]];
    return merge([meshSDF(sleeve, b[0], b[1], 0.038, { color: (q) => q.set(C.suit), ao: f, aoR: 0.14, tone: 0.02, exact: true }), meshSDF((x, y, z) => Math.min(cuff(x, y, z), mit(x, y, z)), b[0], b[1], 0.032, { color: (q) => q.set(C.trim), ao: f, aoR: 0.14, tone: 0.02, exact: true })]); })();
  const leg = (() => { const thigh = (x, y, z) => sd.capsule(x, y, z, 0, 0, 0, 0, -0.15, 0, 0.152), cuff = (x, y, z) => sd.torus(x, y + 0.165, z, 0.132, 0.046), boot = (x, y, z) => sd.smin(sd.ell(x, y + 0.28, z, 0.168, 0.125, 0.165), sd.ell(x, y + 0.315, z + 0.07, 0.16, 0.095, 0.2), 0.05);
    const f = (x, y, z) => Math.min(thigh(x, y, z), cuff(x, y, z), boot(x, y, z)), b = [[-0.22, -0.42, -0.32], [0.22, 0.16, 0.22]];
    return merge([meshSDF(thigh, b[0], b[1], 0.04, { color: (q) => q.set(C.suit), ao: f, aoR: 0.14, tone: 0.02, exact: true }), meshSDF((x, y, z) => Math.max(Math.min(cuff(x, y, z), boot(x, y, z)), -(y + 0.4)), b[0], b[1], 0.032, { color: (q) => q.set(C.trim), ao: f, aoR: 0.14, tone: 0.02, exact: true })]); })();
  const legs = [], arms = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.16, 0.4, 0); body.add(hip); const l = new THREE.Mesh(leg, mat); l.castShadow = true; hip.add(l); legs.push(hip);
    const sh = new THREE.Group(); sh.position.set(sx * 0.355, 0.75, 0); sh.rotation.z = sx * 0.35; body.add(sh); const a = new THREE.Mesh(arm, mat); a.castShadow = true; sh.add(a); arms.push(sh);
  }
  // the jets: two soft flames under the pack, shown while flying
  const flames = [], fg = new THREE.ConeGeometry(0.075, 0.5, 10, 1, true); fg.rotateX(Math.PI); fg.translate(0, -0.25, 0);   // wide at the nozzle, a point below
  const fm = new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) { const f = new THREE.Mesh(fg, fm); f.position.set(sx * 0.1, 0.36, 0.33); f.visible = false; body.add(f); flames.push(f); }
  return { hero, body: pivot, legs, arms, flames, flameMat: fm };
}
