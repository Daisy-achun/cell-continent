import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CHAPTERS, ENTRIES } from './data.js';
import { Sound } from './sound.js';
import { SPAWN, NUC, REGIONS, HEX, buildWorld, resolve, freeAt, groundY, wallDist, M, inNucleus, underDome, PAL } from './world.js';
import { T } from './tune.js';
import { Quality } from './quality.js';
import { buildSpace } from './space.js';
import { buildHero } from './hero.js';
import { DIAGRAMS } from './diagrams.js';
import { ART, THUMBS } from './art.js';
import { sd, meshSDF } from './sdf.js';
import { clay } from './clay.js';

Quality.decide();

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const coarse = matchMedia('(pointer: coarse)').matches;
/* 小工具锁竖屏时 body.force-land 用 CSS 旋转舞台；宽高与真横屏对调，供渲染 / 触控计算 */
const VW = () => (document.body.classList.contains('force-land') ? Math.max(innerWidth, innerHeight) : innerWidth);
const VH = () => (document.body.classList.contains('force-land') ? Math.min(innerWidth, innerHeight) : innerHeight);

// ---------------------------------------------------------------- renderer
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Quality.dpr());
renderer.setSize(VW(), VH());
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = T.exposure;
const scene = new THREE.Scene();
const BG = new THREE.Color('#0b0a1f');
scene.background = BG;
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = T.envI;
const camera = new THREE.PerspectiveCamera(24, VW() / VH(), 0.1, 3000);

// the light (docs/LOOK.md): one warm star as the key, the nebula as a violet fill from the other side, a soft sky/ground wash
const hemi = new THREE.HemisphereLight('#c9d0ff', '#ff9a72', T.hemiI); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d8', T.sunI); sun.castShadow = true;
sun.shadow.mapSize.set(Quality.L.shadow, Quality.L.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 5;
scene.add(sun); scene.add(sun.target);
const SUN_DIR = V(Math.sin(T.sunAz) * Math.cos(T.sunElev), Math.sin(T.sunElev), Math.cos(T.sunAz) * Math.cos(T.sunElev));
const fill = new THREE.DirectionalLight('#8f7dff', T.fillI); fill.position.set(5, 2.2, -6); scene.add(fill);

function shadowFrame(center, half, far) {
  const c = sun.shadow.camera; c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 1; c.far = far; c.updateProjectionMatrix();
  sun.position.copy(center).addScaledVector(SUN_DIR, far * 0.5); sun.target.position.copy(center);
}

// ---------------------------------------------------------------- the lens: creases get darker (AO), a little macro softness at the edges, grade
// Every level draws through the same chain so the colours match; a level only switches passes off (quality.js).
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Quality.L.msaa }));
composer.setPixelRatio(Quality.dpr()); composer.setSize(VW(), VH());
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, VW(), VH());
gtao.updateGtaoMaterial({ radius: 2.4, distanceExponent: 1.3, thickness: 1.5, scale: 1.2, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
gtao.blendIntensity = 0.9;
{ // sprites, rings and other see-through things must not cast AO
  const ov = gtao.overrideVisibility.bind(gtao);
  gtao.overrideVisibility = function () { ov(); scene.traverse((o) => { if (o.visible && (o.isSprite || o.isPoints || (o.material && (o.material.transparent || o.material.isShaderMaterial)))) { this._visibilityCache.set(o, true); o.visible = false; } }); };
}
composer.addPass(gtao);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, amt: { value: 0 }, focus: { value: 0.52 }, aspect: { value: 1 }, vig: { value: T.vignette }, sat: { value: T.sat }, con: { value: T.contrast }, flash: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float amt, focus, aspect, vig, sat, con, flash; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      #ifdef BLUR
        float d = abs(vUv.y - focus), r = amt * smoothstep(0.26, 0.56, d); float w = 1.0;
        if (r > 0.0002) { for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, q = sqrt((float(i) + 0.5) / 12.0); vec2 o = vec2(cos(a), sin(a) * aspect) * q * r; c += texture2D(tDiffuse, vUv + o).rgb; w += 1.0; } }
        c /= w;
      #endif
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, sat), 0.0);
      c = pow(c / 0.18, vec3(1.0 + con)) * 0.18;
      vec2 p = vUv - 0.5; c *= 1.0 - vig * smoothstep(0.35, 0.95, length(p) * 1.25);
      c += flash;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(lens);
composer.addPass(new OutputPass());
function applyQuality() {
  const L = Quality.L, d = Quality.dpr();
  renderer.setPixelRatio(d); composer.setPixelRatio(d); composer.setSize(VW(), VH());
  for (const rt of [composer.renderTarget1, composer.renderTarget2]) if (rt.samples !== L.msaa) { rt.samples = L.msaa; rt.dispose(); }
  gtao.enabled = L.ao; lens.enabled = L.grade;
  const blur = !!L.blur; if (!!lens.material.defines.BLUR !== blur) { if (blur) lens.material.defines.BLUR = ''; else delete lens.material.defines.BLUR; lens.material.needsUpdate = true; }
  if (sun.shadow.mapSize.x !== L.shadow) { sun.shadow.mapSize.set(L.shadow, L.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}
applyQuality(); Quality.on(applyQuality);
window.__lens = lens; window.__gtao = gtao;
addEventListener('resize', () => { renderer.setSize(VW(), VH()); applyQuality(); camera.aspect = VW() / VH(); camera.updateProjectionMatrix(); });

// ---------------------------------------------------------------- save
const save = { d: new Set(), q: new Set() };
try { const s = JSON.parse(localStorage.getItem('nv2.save') || '{}'); (s.d || []).forEach((x) => save.d.add(x)); (s.q || []).forEach((x) => save.q.add(x)); } catch (e) { }
const persist = () => { try { localStorage.setItem('nv2.save', JSON.stringify({ d: [...save.d], q: [...save.q] })); } catch (e) { } };

// ---------------------------------------------------------------- state
const G = { mode: 'loading', paused: false, swim: false, atp: 100, t: 0, world: null };
let space = null;
const player = { p: V(0, 0, 0), v: V(0, 0, 0), yaw: Math.PI, ground: false, groundT: 0, phase: 0, stepT: 0, rad: 0.55, airT: 0, hold: 0, latch: false, jet: false, stuck: 0, bounceT: 0, combo: 0, calm: 0 };
const cam = { yaw: 0, pitch: T.camPitch, dist: T.camDist, cur: V(), look: V() };

// ---------------------------------------------------------------- the astronaut (hero.js)
const hero = new THREE.Group(); scene.add(hero);
let legs = [], arms = [], flames = [];
const jetGlow = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ffb46a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); jetGlow.position.set(0, -0.72, 0.32); jetGlow.visible = false;

// ---------------------------------------------------------------- puffs: soft clouds of dust (landing, jumps) and jet exhaust
const puffs = [], puffTex = (() => { const N = 96, cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d');
  for (let i = 0; i < 9; i++) { const r = N * (0.16 + Math.random() * 0.14), x = N * (0.38 + Math.random() * 0.24), y = N * (0.38 + Math.random() * 0.24), g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.fillRect(0, 0, N, N); } return new THREE.CanvasTexture(cv); })();   // every blob stays inside the picture: one cut by the edge shows as a straight line in the haze
function puff(p, vel, col, size, life, grow = 2.2, op = 0.6) {
  let o = puffs.find((q) => !q.on);
  if (!o) { if (puffs.length >= 110) return; o = { m: new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, fog: false })), on: false }; scene.add(o.m); puffs.push(o); }
  o.on = true; o.m.visible = true; o.m.material.color.set(col); o.m.material.rotation = Math.random() * 6.3; o.m.position.copy(p); o.v = vel.clone(); o.t = 0; o.life = life; o.size = size; o.grow = grow; o.op = op;
}
function updatePuffs(dt) {
  for (const o of puffs) {
    if (!o.on) continue; o.t += dt; const k = o.t / o.life;
    if (k >= 1) { o.on = false; o.m.visible = false; continue; }
    o.m.position.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-1.8 * dt)); o.v.y += 0.25 * dt;
    o.m.scale.setScalar(o.size * (0.7 + k * o.grow)); o.m.material.opacity = (o.op ?? 0.6) * Math.min(1, k * 8) * (1 - k) ** 1.4;
  }
}
// Dust, the way a clay film does it: little balls of clay that pop up, roll outward and shrink away; crumbs that are thrown up
// and bounce; and a thin haze of sprites underneath. All lit and shadowed like everything else, so a still of it holds up.
const DUST = ['#fff1e2', '#fbdcc2', '#fff8ef', '#f7cba6'], CRUMB = ['#e87d48', '#cf5f3a', '#f6a068', '#f9d6b6'];
const POOF_N = 110, CRUMB_N = 56, poofs = [], crumbs = [];
let poofIM = null, crumbIM = null;
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _ps = V(), _pc = new THREE.Color(), _zero = new THREE.Matrix4().makeScale(0, 0, 0);
function buildDust() {
  // a poof is a few balls of clay pressed into one, like a small cloud; the creases between the balls are baked dark
  const B = [[0, 0, 0, 0.62], [0.48, 0.12, 0.1, 0.44], [-0.42, 0.06, 0.26, 0.46], [0.05, 0.3, -0.42, 0.42], [-0.1, 0.36, 0.2, 0.4], [0.22, -0.2, 0.4, 0.36]];
  const f = (x, y, z) => { let d = 9; for (const [bx, by, bz, r] of B) d = sd.smin(d, sd.sphere(x - bx, y - by, z - bz, r), 0.12); return d; };
  const g = meshSDF(f, [-1.05, -0.8, -1.05], [1.1, 0.95, 1.05], 0.2, { color: (c) => c.set('#ffffff'), ao: f, aoR: 0.3, aoK: 0.7, tone: 0, exact: true });
  poofIM = new THREE.InstancedMesh(g, clay({ roughness: 0.95, bumpScale: 0.02, grain: 0.7, broad: 1 }), POOF_N);
  const cg = new THREE.IcosahedronGeometry(1, 1), ca = cg.attributes.position;
  for (let i = 0; i < ca.count; i++) { const x = ca.getX(i), y = ca.getY(i), z = ca.getZ(i), k = 1 + 0.22 * Math.sin(x * 5 + 1) * Math.sin(y * 4 + 2) * Math.sin(z * 6); ca.setXYZ(i, x * k, y * k * 0.7, z * k * 0.85); }
  crumbIM = new THREE.InstancedMesh(cg, M.clay('#ffffff', { roughness: 0.9, bumpScale: 0.02, grain: 1.5, broad: 1 }), CRUMB_N);
  for (const [im, list, n] of [[poofIM, poofs, POOF_N], [crumbIM, crumbs, CRUMB_N]]) {
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.visible = false; scene.add(im);
    for (let i = 0; i < n; i++) { im.setMatrixAt(i, _zero); im.setColorAt(i, _pc.set('#ffffff')); list.push({ i, on: false, p: V(), v: V(), t: 0, life: 1, size: 1, rot: new THREE.Euler(), spin: 0, hit: 0 }); }
  }
}
function grab(list) { let old = list[0]; for (const q of list) { if (!q.on) return q; if (q.t / q.life > old.t / old.life) old = q; } return old; }
function poof(p, vel, size, life, ci = 0) {
  const o = grab(poofs); o.on = true; o.p.copy(p); o.v.copy(vel); o.t = 0; o.life = life; o.size = size; o.rot.set((Math.random() - 0.5) * 0.7, Math.random() * 6.3, (Math.random() - 0.5) * 0.7); o.spin = (Math.random() - 0.5) * 2;
  poofIM.setColorAt(o.i, _pc.set(DUST[ci % DUST.length])); poofIM.instanceColor.needsUpdate = true;
}
function crumb(p, vel, size, life, ci = 0) {
  const o = grab(crumbs); o.on = true; o.p.copy(p); o.v.copy(vel); o.t = 0; o.life = life; o.size = size; o.rot.set(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3); o.spin = (Math.random() - 0.5) * 14; o.hit = 0;
  crumbIM.setColorAt(o.i, _pc.set(CRUMB[ci % CRUMB.length])); crumbIM.instanceColor.needsUpdate = true;
}
function updateDust(dt) {
  let any = false;
  for (const o of poofs) {
    if (!o.on) continue; o.t += dt; const k = o.t / o.life;
    if (k >= 1) { o.on = false; poofIM.setMatrixAt(o.i, _zero); poofIM.instanceMatrix.needsUpdate = true; continue; }
    any = true; o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-2.4 * dt)); o.v.y += 0.45 * dt; o.rot.y += o.spin * dt;
    const s = o.size * (k < 0.14 ? 1 - (1 - k / 0.14) ** 3 : (1 + 0.3 * (k - 0.14)) * (1 - sm(0.45, 1, k)));
    const gy = groundY(o.p.x, o.p.z) + s * 0.5; if (o.p.y < gy) { o.p.y = gy; if (o.v.y < 0) o.v.y = 0; }
    _pm.compose(o.p, _pq.setFromEuler(o.rot), _ps.set(s, s, s)); poofIM.setMatrixAt(o.i, _pm);
  }
  if (any) poofIM.instanceMatrix.needsUpdate = true; poofIM.visible = any;
  any = false;
  for (const o of crumbs) {
    if (!o.on) continue; o.t += dt; const k = o.t / o.life;
    if (k >= 1) { o.on = false; crumbIM.setMatrixAt(o.i, _zero); crumbIM.instanceMatrix.needsUpdate = true; continue; }
    any = true; o.v.y -= T.grav * 1.3 * dt; o.p.addScaledVector(o.v, dt);
    const gy = groundY(o.p.x, o.p.z) + o.size * 0.7;
    if (o.p.y < gy) { o.p.y = gy; o.hit++; o.v.y = o.hit < 3 ? -o.v.y * 0.38 : 0; o.v.x *= 0.55; o.v.z *= 0.55; o.spin *= 0.4; }
    o.rot.x += o.spin * dt; o.rot.z += o.spin * 0.7 * dt;
    const s = o.size * Math.min(1, k * 14) * (1 - sm(0.8, 1, k));
    _pm.compose(o.p, _pq.setFromEuler(o.rot), _ps.set(s, s * 0.8, s)); crumbIM.setMatrixAt(o.i, _pm);
  }
  if (any) crumbIM.instanceMatrix.needsUpdate = true; crumbIM.visible = any;
}
// k: how hard the ground was hit (1 = the landing from space, 0.1 = a jump). lens: when the shot is from the ground, the big poofs
// keep out of the line between the hero and the lens (the way a film would place them)
function dust(p, k, lens = null) {
  const gy = p.y - player.rad, n = Math.round(5 + 15 * k), av = lens ? Math.atan2(lens.z - p.z, lens.x - p.x) : null;
  const clear = (a) => { if (av == null) return a; let d = a - av; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) < 0.62 ? av + (d < 0 ? -1 : 1) * (0.62 + Math.abs(d) * 0.45) : a; };
  for (let i = 0; i < n; i++) {                          // the cloud that stays round the feet
    const a = clear(i / n * 6.283 + Math.random() * 0.5), s = (1.2 + 3.4 * k) * (0.35 + Math.random() * 0.85), r = 0.3 + 0.35 * k, sz = (0.09 + 0.14 * k) * (0.55 + Math.random() * 0.9);
    poof(V(p.x + Math.cos(a) * r, gy + sz * 0.5, p.z + Math.sin(a) * r), V(Math.cos(a) * s, 0.2 + Math.random() * (0.5 + 1.0 * k), Math.sin(a) * s), sz, (0.7 + 1.5 * k) * (0.6 + Math.random() * 0.7), i);
  }
  if (k > 0.3) for (let i = 0, m = Math.round(26 * k); i < m; i++) {   // the ring that runs outward along the ground
    const a = i / m * 6.283 + Math.random() * 0.08, s = (3.5 + 6 * k) * (0.92 + Math.random() * 0.16);
    poof(V(p.x + Math.cos(a) * 0.5, gy + 0.08, p.z + Math.sin(a) * 0.5), V(Math.cos(a) * s, 0.05, Math.sin(a) * s), (0.05 + 0.07 * k) * (0.7 + Math.random() * 0.6), (0.5 + 0.75 * k) * (0.85 + Math.random() * 0.3), i + 1);
  }
  for (let i = 0, m = Math.round(2 + 30 * k); i < m; i++) { const a = Math.random() * 6.283, s = (1.5 + 5 * k) * (0.3 + Math.random()); crumb(V(p.x + Math.cos(a) * 0.4, gy + 0.15, p.z + Math.sin(a) * 0.4), V(Math.cos(a) * s, 1.5 + Math.random() * (1.5 + 3.4 * k), Math.sin(a) * s), 0.03 + Math.random() * (0.03 + 0.05 * k), 2.4 + Math.random() * 2.6, i); }
  for (let i = 0, m = Math.round(2 + 6 * k); i < m; i++) { const a = clear(Math.random() * 6.283), s = (1.2 + 3.5 * k) * (0.5 + Math.random()); puff(V(p.x + Math.cos(a) * 0.5, gy + 0.3, p.z + Math.sin(a) * 0.5), V(Math.cos(a) * s, 0.3 + Math.random() * 0.5, Math.sin(a) * s), DUST[i % 3], (0.7 + 1.1 * k) * (0.7 + Math.random() * 0.6), (0.9 + 1.6 * k) * (0.7 + Math.random() * 0.6), 2.2, 0.32); }
}

// ---------------------------------------------------------------- markers
const markers = [];   // {e, p, g, core, ring, halo}
const markerGeo = new THREE.SphereGeometry(0.3, 16, 12);
const haloTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cx = cv.getContext('2d'); const g = cx.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.25, 'rgba(255,250,235,0.55)'); g.addColorStop(1, 'rgba(255,250,235,0)'); cx.fillStyle = g; cx.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); })();
function buildMarkers(places) {
  for (const e of ENTRIES) {
    const p = places[e.id]; if (!p) { console.warn('no place for', e.id); continue; }
    const g = new THREE.Group(); g.position.copy(p); scene.add(g);
    const core = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' })); g.add(core);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); g.add(ring);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: e.color, transparent: true, depthWrite: false, opacity: 0.9 })); halo.scale.setScalar(3); g.add(halo);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.entry = e; g.add(hit);
    g.scale.setScalar(0.001); markers.push({ e, p: p.clone(), g, core, ring, halo, hit, s: 0 });
  }
}

// ---------------------------------------------------------------- moving things: mRNPs leaving, ribosome subunits, cargo coming in
const movers = [];
function buildMovers(W) {
  for (const pth of W.paths) for (let i = 0; i < pth.n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(pth.r, 18, 14), M.glaze(pth.color)); m.castShadow = true; scene.add(m);
    movers.push({ g: m, path: pth.curve, t: i / pth.n, speed: pth.speed });
  }
}

// ---------------------------------------------------------------- ATP pick-ups
let atpMesh;
function buildATP(W) {
  atpMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.45, 1), M.glaze('#ffd23f', { emissive: '#ffb800', emissiveIntensity: 0.35 }), W.atp.length);
  atpMesh.castShadow = true; scene.add(atpMesh); atpMesh.frustumCulled = false;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
function updateATP(t) {
  const W = G.world;
  W.atp.forEach((a, i) => {
    if (a.got) { _m.makeScale(0, 0, 0); atpMesh.setMatrixAt(i, _m); return; }
    _q.setFromAxisAngle(V(0, 1, 0), t * 1.4 + a.ph); _s.setScalar(1 + Math.sin(t * 3 + a.ph) * 0.08);
    _m.compose(V(a.p.x, a.p.y + Math.sin(t * 2 + a.ph) * 0.25, a.p.z), _q, _s); atpMesh.setMatrixAt(i, _m);
    if (G.mode === 'play' && a.p.distanceToSquared(player.p) < 3.2) { a.got = true; G.atp = Math.min(100, G.atp + 12); Sound.pickup(); flashATP(); }
  });
  atpMesh.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- input
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  if (e.repeat) { keys.add(k); return; }
  keys.add(k);
  if (k === 'escape') { if (!closeAll()) { if (G.mode === 'play') openHelp(); } return; }
  if (G.mode !== 'play') { if (G.mode === 'title' && k === 'enter') startGame(); else if (G.mode === 'intro') skipIntro(); return; }
  if (k === 'p') togglePhoto();
  if (k === 'f') toggleSwim();
  if (k === 'e') tryInteract();
  if (k === 'tab' || k === 'b') toggleCodex();
  if (k === 'h') openHelp();
  if (k === 'm') toggleSound();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
const down = (k) => keys.has(k);

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (coarse && e.pointerType === 'touch' && e.clientX < VW() * 0.45 && G.mode === 'play' && !document.body.classList.contains('noui')) { if (!joy.on) joyStart(e, true); return; }   // the left side is the stick: it appears under the thumb
  if (G.mode === 'intro') skipIntro();
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (G.mode === 'play' && !G.paused) { cam.yaw -= dx * T.lookSens; cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * T.lookSens * 0.82, -0.55, 1.25); }
});
canvas.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const click = drag.moved < 6; drag = null;
  if (click && G.mode === 'play' && !G.paused) clickPick(e.clientX, e.clientY);
});
canvas.addEventListener('wheel', (e) => { if (G.mode === 'play') { cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.1), T.camMin, T.camMax); } }, { passive: true });

// touch: a joystick on the left, buttons on the right
const joy = { on: false, x: 0, y: 0, id: null, ox: 0, oy: 0 };
let joyStart = () => {};
if (coarse) {
  document.body.classList.add('touch');
  const pad = $('#joy'), knob = $('#knob');
  const moveJoy = (e) => { if (!joy.on || e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy), m = 46; if (l > m) { dx *= m / l; dy *= m / l; } joy.x = dx / m; joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; };
  const end = (e) => { if (e && e.pointerId !== joy.id) return; joy.on = false; joy.x = joy.y = 0; knob.style.transform = ''; pad.style.left = pad.style.top = pad.style.bottom = ''; };
  joyStart = (e, float) => {
    joy.on = true; joy.id = e.pointerId;
    if (float) { const r = 66, x = THREE.MathUtils.clamp(e.clientX, r + 6, VW() * 0.5), y = THREE.MathUtils.clamp(e.clientY, r + 60, VH() - r - 6); pad.style.left = `${x - r}px`; pad.style.top = `${y - r}px`; pad.style.bottom = 'auto'; joy.ox = x; joy.oy = y; }
    else {
      const r = pad.getBoundingClientRect();
      // force-land 下事件已映射到逻辑坐标，getBoundingClientRect 仍是屏幕坐标，需同样换算
      if (document.body.classList.contains('force-land')) {
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2, W = innerWidth;
        joy.ox = cy; joy.oy = W - cx;
      } else {
        joy.ox = r.left + r.width / 2; joy.oy = r.top + r.height / 2;
      }
    }
    e.target.setPointerCapture(e.pointerId); moveJoy(e);
  };
  pad.addEventListener('pointerdown', (e) => joyStart(e, false));
  for (const el of [pad, canvas]) { el.addEventListener('pointermove', moveJoy); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
  const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(k); }); const up = () => keys.delete(k); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up); };
  hold('#t-jump', ' '); hold('#t-down', 'c');
  $('#t-swim').addEventListener('click', () => toggleSwim());
  $('#t-use').addEventListener('click', () => tryInteract());
}

// ---------------------------------------------------------------- picking
const ray = new THREE.Raycaster();
function clickPick(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / VW() * 2 - 1, -(y / VH()) * 2 + 1), camera);
  const hits = ray.intersectObjects(markers.map((m) => m.hit), false);
  if (!hits.length) return;
  const mk = markers.find((m) => m.hit === hits[0].object);
  const d = mk.p.distanceTo(player.p);
  if (d < 16) openCard(mk.e); else toast(`再靠近一点：${save.d.has(mk.e.id) ? mk.e.name : '那个发光点'}还在 ${Math.round(d)} 米外`);
}
let nearest = null;
function tryInteract() { if (G.paused) return; if (nearest) openCard(nearest.e); }

// ---------------------------------------------------------------- movement
const FWD = V(), RIGHT = V(), want = V();
function toggleSwim(force) {
  if (G.mode !== 'play' || G.paused) return;
  G.swim = force ?? !G.swim; Sound.setSwim(G.swim); if (player.jet) { player.jet = false; Sound.jet(false); }
  if (G.swim) { player.v.y = Math.max(player.v.y, 2.5); }
  $('#mode').innerHTML = G.swim ? `${ICON.swim}<b>悬停飞行</b><span>空格上升 · C 下降 · F 落地</span>` : `${ICON.walk}<b>低重力行走</b><span>按住空格升空 · F 悬停</span>`;
  $('#mode').classList.toggle('swim', G.swim);
  $('#t-swim') && ($('#t-swim').textContent = G.swim ? '落地' : '悬停');
  document.body.classList.toggle('swimming', G.swim);
}
function stepPlayer(dt) {
  let touched = false;
  const p = player.p, v = player.v;
  let ix = (down('d') || down('arrowright') ? 1 : 0) - (down('a') || down('arrowleft') ? 1 : 0);
  let iz = (down('w') || down('arrowup') ? 1 : 0) - (down('s') || down('arrowdown') ? 1 : 0);
  if (joy.on) { ix = joy.x; iz = -joy.y; }
  const inputMag = Math.min(1, Math.hypot(ix, iz));
  const sprint = down('shift') && G.atp > 1 && inputMag > 0;
  FWD.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)); RIGHT.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
  if (G.swim) {
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const f3 = V(-Math.sin(cam.yaw) * cp, -sp, -Math.cos(cam.yaw) * cp);
    want.set(0, 0, 0).addScaledVector(f3, iz).addScaledVector(RIGHT, ix);
    if (want.lengthSq() > 1) want.normalize();
    const up = (down(' ') ? 1 : 0) - (down('c') || down('control') ? 1 : 0);
    want.y += up * 0.9;
    const spd = sprint ? T.jetSprint : T.jetSpeed;
    want.multiplyScalar(spd);
    v.lerp(want, 1 - Math.exp(-T.jetCtl * dt));
    v.y -= T.jetSink * dt;                              // the jetpack nearly cancels the weak gravity
    if (want.lengthSq() > 1 || up > 0) { const back = V(Math.sin(player.yaw), 0, Math.cos(player.yaw)); if (Math.random() < dt * 40) puff(p.clone().addScaledVector(back, 0.45).add(V(0, -0.1, 0)), back.clone().multiplyScalar(2.2).add(V((Math.random() - 0.5), -2.5, (Math.random() - 0.5))), Math.random() < 0.5 ? '#ffe2b0' : '#fff4e0', 0.3, 0.55, 1.5); }
    if (sprint) G.atp -= 9 * dt;
  } else {
    want.set(0, 0, 0).addScaledVector(FWD, iz).addScaledVector(RIGHT, ix); if (want.lengthSq() > 1) want.normalize();
    const spd = sprint ? T.sprint : T.walk; want.multiplyScalar(spd);
    // the jetpack: keep jump held in the air and it lights; let go and it is a slow fall again
    const jd = down(' '); player.hold = jd ? player.hold + dt : 0; if (!jd) player.latch = false;
    const jet = jd && !player.ground && player.groundT <= 0 && player.airT > T.jetDelay && player.hold > T.jetDelay;
    if (jet !== player.jet) { player.jet = jet; Sound.jet(jet); }
    const k = player.ground ? T.groundCtl : jet ? T.jetCtl + 1.2 : T.airCtl;
    if (player.ground || jet || inputMag > 0.05) { v.x += (want.x - v.x) * (1 - Math.exp(-k * dt)); v.z += (want.z - v.z) * (1 - Math.exp(-k * dt)); }   // nothing slows an astronaut drifting through the air
    v.y = Math.max(-T.fallMax, v.y - T.grav * dt);
    if (jet) {
      v.y = Math.min(T.jetUp, v.y + T.jetThrust * dt);
      if (Math.random() < dt * 42) { const back = V(Math.sin(player.yaw), 0, Math.cos(player.yaw)); puff(p.clone().addScaledVector(back, 0.32).add(V(0, -0.55, 0)), V((Math.random() - 0.5) * 1.2, -4.5 - Math.random() * 2, (Math.random() - 0.5) * 1.2), Math.random() < 0.5 ? '#ffe2b0' : '#fff4e0', 0.44 * (1 + 1.5 * hiK), 1.2 * (1 + 0.9 * hiK), 2.4, 0.55); }
      // and a trail of little clay clouds left hanging where the astronaut went up; the higher, the fatter, so that it reads from far off
      if (Math.random() < dt * 24) poof(V(p.x + Math.sin(player.yaw) * 0.3, p.y - 0.6, p.z + Math.cos(player.yaw) * 0.3), V((Math.random() - 0.5) * 0.9, -2.4, (Math.random() - 0.5) * 0.9), (0.11 + Math.random() * 0.09) * (1 + 2.2 * hiK), (1.2 + Math.random() * 0.7) * (1 + 0.7 * hiK), (Math.random() * 4) | 0);
    }
    if (jd && !player.latch && player.groundT > 0) {
      v.y = T.jump; player.groundT = 0; player.ground = false; player.latch = true; Sound.step(true);
      dust(p, 0.1);
    } else if (player.ground && inputMag > 0.3) {
      // something low in the way (a bead, a crumb of clay): step over it
      const hvn = Math.hypot(v.x, v.z); player.stuck = hvn < 0.3 * spd * inputMag ? player.stuck + dt : 0;
      if (player.stuck > 0.2) { player.stuck = 0; const l = want.length() || 1, ax = p.x + want.x / l * 1.1, az = p.z + want.z / l * 1.1; if (freeAt(ax, p.y + 1.0, az) > 0.5 && wallDist(ax, az) > player.rad) { v.y = T.stepUp; player.ground = false; player.groundT = 0; } }
    } else player.stuck = 0;
    if (sprint) G.atp -= 7 * dt;
  }
  if (!sprint) G.atp = Math.min(100, G.atp + (G.swim ? 0.6 : 1.6) * dt);
  G.atp = Math.max(0, G.atp);
  // integrate in small steps, then push out of everything
  const vy0 = v.y, vx0 = v.x, vz0 = v.z, n = 3, wasGround = player.ground;
  touched = false;
  for (let i = 0; i < n; i++) {
    p.addScaledVector(v, dt / n);
    const ny = resolve(p, player.rad, v);
    if (ny > 0.55) touched = true;
  }
  // walking down a slope the boots stay on the ground
  if (!touched && wasGround && !G.swim && v.y <= 0.01) { const gy = groundY(p.x, p.z) + player.rad; if (p.y - gy < 0.45) { p.y = gy; v.y = 0; touched = true; } }
  // the folds of the ER are soft: land on a rim and it throws you up, fly into a fold and it throws you back (moment 3)
  player.bounceT -= dt;
  const er = G.world.er;
  if (er && !G.swim && player.bounceT <= 0 && p.y - player.rad < er.maxTop + 0.5) {
    const P = er.pts; let bd = 1e9, bi = 0; for (let i = 0; i < P.length; i += 3) { const d = (p.x - P[i]) ** 2 + (p.z - P[i + 1]) ** 2; if (d < bd) { bd = d; bi = i; } }
    bd = Math.sqrt(bd); const top = P[bi + 2], feet = p.y - player.rad;
    if (bd < er.w + player.rad + 0.35) {
      if (feet > top - 0.8 && feet < top + 0.35 && vy0 < -1.2) {
        v.y = THREE.MathUtils.clamp(-vy0 * 0.92 + T.bounce, T.bounceMin, T.bounceMax); bounced(p.x, top, p.z, 0.3 + Math.min(0.5, -vy0 / 20)); touched = false;
      } else if (!wasGround && feet < top - 0.4 && feet > 0.4 && bd > 0.05) {
        const nx = (p.x - P[bi]) / bd, nz = (p.z - P[bi + 1]) / bd, vn = vx0 * nx + vz0 * nz;
        if (vn < -1.8) { const o = Math.max(T.wallOut, -vn * 0.9); v.x = vx0 - vn * nx + nx * o; v.z = vz0 - vn * nz + nz * o; v.y = Math.min(T.bounceMax, Math.max(vy0, 0) + T.wallKick); bounced(p.x - nx * player.rad, p.y, p.z - nz * player.rad, 0.32); touched = false; }
      }
    }
  }
  if (touched && vy0 < -5 && !G.swim) dust(p, Math.min(0.5, 0.1 + (-vy0 - 5) * 0.035));
  else if (touched && vy0 < -1.6 && !G.swim && Math.hypot(v.x, v.z) > 2) poof(V(p.x - v.x * 0.05, p.y - player.rad + 0.06, p.z - v.z * 0.05), V(-v.x * 0.15, 0.5, -v.z * 0.15), 0.1 + Math.random() * 0.07, 0.45 + Math.random() * 0.2, (Math.random() * 3) | 0);
  player.ground = touched;
  // the vacuole is under turgor pressure: land on it and it throws you back up
  const vac = G.world.vacuole;
  if (vac) {
    vac.t += dt; vac.wob *= Math.exp(-3.2 * dt);
    const sy = 1 + 0.06 * vac.wob * Math.sin(vac.t * 17); for (const m of vac.meshes) m.scale.y = sy;
    if (!G.swim && vy0 < 0.5 && p.y > 4 && vac.f(p.x, p.y, p.z) < player.rad + 0.12) {
      v.y = Math.min(10.5, Math.max(6.5, -vy0 * 0.9 + 3)); player.ground = false; player.groundT = 0;
      vac.wob = Math.min(1, 0.4 + Math.abs(vy0) / 14); Sound.boing(player.combo++); player.calm = 0;
      if (!vac.told) { vac.told = true; toast('噗！液泡里装满了细胞液，膨压把它撑得鼓鼓的，像一张蹦床。植物缺水时，液泡瘪下去，叶子就蔫了。', 7000); }
    }
  }
  player.groundT = player.ground ? 0.12 : Math.max(0, player.groundT - dt);
  player.airT = player.ground ? 0 : player.airT + dt;
  if (player.ground) { if ((player.calm += dt) > 0.5) player.combo = 0; }
  if (player.ground && !G.swim && inputMag === 0) { v.x *= Math.exp(-10 * dt); v.z *= Math.exp(-10 * dt); }
  // the hero faces where it goes
  const hv = Math.hypot(v.x, v.z);
  if (hv > 0.4 || (G.swim && v.length() > 0.5)) {
    const target = Math.atan2(-v.x, -v.z);
    let d = target - player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); player.yaw += d * (1 - Math.exp(-10 * dt));
  }
  // animate
  const body = hero.userData.body, E = Math.exp, flying = G.swim || player.jet;
  hero.position.set(p.x, p.y - player.rad, p.z); hero.rotation.set(0, player.yaw, 0);
  let lean = 0, roll = 0, bob = 0;
  if (G.swim) {
    player.phase += dt * 5; const s = Math.sin(player.phase);
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    arms[0].rotation.set(-s, 0, -1.2 + s * 0.3); arms[1].rotation.set(s, 0, 1.2 - s * 0.3); lean = -1.15;
  } else if (player.ground) {
    // a walk: the boots stay on the ground, the legs swing from the hip, the arms against them, the body rocks a little
    const ph0 = player.phase, g = Math.min(1, hv / 4.5); player.phase += dt * (Math.min(hv, 6.5) * 1.9 + Math.max(0, hv - 6.5) * 0.55);
    const s = Math.sin(player.phase);
    legs[0].rotation.x = s * 0.9 * g; legs[1].rotation.x = -s * 0.9 * g;
    arms[0].rotation.set(-s * 0.8 * g, 0, -0.32 - 0.04 * Math.sin(G.t * 1.8) * (1 - g)); arms[1].rotation.set(s * 0.8 * g, 0, 0.32 + 0.04 * Math.sin(G.t * 1.8) * (1 - g));
    bob = Math.abs(Math.cos(player.phase)) * 0.055 * g + 0.012 * Math.sin(G.t * 1.8) * (1 - g); lean = -0.1 * Math.min(1, hv / T.walk) - 0.1 * sm(T.walk, T.sprint, hv); roll = s * 0.05 * g;
    if (hv > 1 && Math.floor(player.phase / Math.PI) !== Math.floor(ph0 / Math.PI)) {                    // a boot comes down
      Sound.step(true);
      if (hv > 8) poof(V(p.x - v.x * 0.04, p.y - player.rad + 0.05, p.z - v.z * 0.04), V(-v.x * 0.12, 0.45, -v.z * 0.12), 0.08 + Math.random() * 0.05, 0.4 + Math.random() * 0.2, (Math.random() * 3) | 0);
    }
  } else {
    // in the air: arms out, a knee up on the way up, legs trailing on the way down
    const up = THREE.MathUtils.clamp(v.y / 6, -1, 1), a = player.jet ? 0.8 + 0.06 * Math.sin(G.t * 22) : 1.0 + 0.45 * Math.max(0, -up), r = 1 - E(-9 * dt);
    legs[0].rotation.x += ((player.jet ? 0.18 : 0.4 + 0.2 * up) - legs[0].rotation.x) * r; legs[1].rotation.x += ((player.jet ? 0.05 : -0.25 - 0.15 * up) - legs[1].rotation.x) * r;
    for (const i of [0, 1]) { const A = arms[i].rotation, sg = i ? 1 : -1; A.x += (0 - A.x) * r; A.z += (sg * a - A.z) * r; }
    lean = player.jet ? -0.1 : -0.06 * Math.min(1, hv / 5);
  }
  body.rotation.x += (lean - body.rotation.x) * (1 - E(-(G.swim ? 6 : 9) * dt)); body.rotation.z += (roll - body.rotation.z) * (1 - E(-12 * dt));
  body.position.y = (G.swim ? 1.0 : 0.9) + bob;
  jets(flying, player.jet ? 1.9 + 0.4 * Math.sin(G.t * 31) : 0.8 + Math.min(1.6, v.length() * 0.12), player.jet ? 1.0 : 0.7);
  // a landing
  if (!G.swim && touched && vy0 < -1.5) Sound.step(vy0 > -4);
}
// thrown back by something soft: a rising note for every bounce in a row, a puff, a ripple through the fold
function bounced(x, y, z, amp) {
  player.ground = false; player.groundT = 0; player.bounceT = 0.14; player.calm = 0; Sound.boing(player.combo++);
  const er = G.world.er; er.hit.value.set(x, y, z, amp); er.hitT.value = 0;
  for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283; poof(V(x + Math.cos(a) * 0.4, y + 0.1, z + Math.sin(a) * 0.4), V(Math.cos(a) * 2.2, 0.6 + Math.random(), Math.sin(a) * 2.2), 0.07 + Math.random() * 0.06, 0.5 + Math.random() * 0.3, i); }
}

// ---------------------------------------------------------------- camera
const _t = V(), _c = V();
// Under the dome of the nucleus (moment 2). inK: 0 in the open, 1 well inside. The wash from the sky and the fills go down and turn
// violet, so the beams through the pores carry the picture; the lens comes closer and lower, opens wider and tips up toward the pores.
let inK = 0;
const HEMI_SKY = [new THREE.Color('#c9d0ff'), new THREE.Color('#b39aff')], HEMI_GND = [new THREE.Color('#ff9a72'), new THREE.Color('#7f45cc')];
function updateInside(dt, snap) {
  const k = underDome(player.p.x, player.p.y, player.p.z); inK = snap ? k : inK + (k - inK) * (1 - Math.exp(-2.2 * dt));
  lightInside(inK); Sound.setInside(inK);
}
function lightInside(k) {
  hemi.intensity = T.hemiI * (1 - (1 - T.inHemi) * k); hemi.color.copy(HEMI_SKY[0]).lerp(HEMI_SKY[1], k); hemi.groundColor.copy(HEMI_GND[0]).lerp(HEMI_GND[1], k);
  fill.intensity = T.fillI * (1 - (1 - T.inFill) * k); scene.environmentIntensity = T.envI * (1 - (1 - T.inEnv) * k);
  lens.uniforms.vig.value = T.vignette + T.inVig * k;
  if (G.world.nuc) G.world.nuc.beamM.uniforms.uK.value = T.beam * (0.75 + 0.25 * k);
}
// The picture on a card is a photograph of the thing itself: the game takes it with its own lens, from a spot chosen for each entry
// (pic in data.js), the first time the card opens. Nothing is downloaded and the picture always matches the land. The frame is drawn
// full-screen with a lens wide enough that its middle (16:10) is the picture, the middle is copied out, and the game is drawn again.
const photos = new Map();
function cardPhoto(e, o) {
  const s = o || e.pic; if (!s) return null;
  if (!o && photos.has(e.id)) return photos.get(e.id);
  const A = 1.6, W = canvas.width, H = canvas.height, cw = Math.min(W, Math.round(H * A)), ch = Math.round(cw / A);
  const kp = camera.position.clone(), kq = camera.quaternion.clone(), kf = camera.fov, ka = lens.uniforms.amt.value, kh = hero.visible;
  camera.position.set(s.from[0], s.from[1], s.from[2]); camera.lookAt(s.at[0], s.at[1], s.at[2]);
  camera.fov = 2 * Math.atan(Math.tan((s.fov || 30) * Math.PI / 360) * H / ch) * 180 / Math.PI; camera.updateProjectionMatrix();
  hero.visible = false; for (const m of markers) m.g.visible = false;
  lightInside(s.in || 0); lens.uniforms.amt.value = 0; lens.uniforms.vig.value = 0;
  shadowFrame(_t.set(s.at[0], 0, s.at[2]), s.half || 45, 300); renderer.shadowMap.needsUpdate = true;
  composer.render();
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; cv.getContext('2d').drawImage(canvas, (W - cw) >> 1, (H - ch) >> 1, cw, ch, 0, 0, cw, ch);
  camera.position.copy(kp); camera.quaternion.copy(kq); camera.fov = kf; camera.updateProjectionMatrix();
  hero.visible = kh; for (const m of markers) m.g.visible = true;
  lightInside(inK); lens.uniforms.amt.value = ka; renderer.shadowMap.needsUpdate = true;
  if (G.mode === 'play') shadowFrame(_t.copy(player.p).setY(player.p.y * (1 - 0.8 * hiK)), 60 - 22 * inK + 80 * hiK, 300 + 150 * hiK);
  draw();
  if (!o) photos.set(e.id, cv);
  return cv;
}
// High over the land (moment 3). hiK: 0 near the ground, 1 at 46 m and above. The lens falls back and tips down a little, so the
// astronaut becomes a small figure over the whole continent, with the nebula behind it.
let hiK = 0;
function updateHigh(dt, snap) {
  const alt = player.p.y - player.rad - groundY(player.p.x, player.p.z), k = sm(T.hi0, T.hi1, alt); hiK = snap ? k : hiK + (k - hiK) * (1 - Math.exp(-1.5 * dt));
  Sound.setHigh(hiK);
}
const camLift = () => (G.swim ? 0.3 : 1) * THREE.MathUtils.clamp(2.9 - 1.5 * camera.aspect, 0.5, 2.3) + inK * THREE.MathUtils.lerp(-0.5, T.inLift, THREE.MathUtils.clamp(camera.aspect - 0.7, 0, 1));
const camWide = () => (camera.aspect > 1.3 ? 0.88 : 1);      // on a wide screen the astronaut is small: the lens sits a metre closer   // how far above the hero the lens aims: 2.3 m on a tall phone, 0.5 m on a wide one
const playHMin = () => (camera.aspect < 1 ? 34 : 40);
function updateCamera(dt) {
  _t.copy(player.p).add(V(0, G.swim ? 0.9 : 1.25, 0));
  const pitch = Math.max(-0.55, cam.pitch - T.inPitch * inK + T.hiPitch * hiK), cp = Math.cos(pitch);
  _c.set(Math.sin(cam.yaw) * cp, Math.sin(pitch), Math.cos(cam.yaw) * cp).multiplyScalar(cam.dist * camWide() * (1 - (1 - T.inDist) * inK) * (1 + T.hiDist * hiK)).add(_t);
  // keep the lens inside the free space: march back toward the hero if the wall or the nucleolus is in the way
  const dir = _c.clone().sub(_t), len = dir.length(); dir.normalize();
  let l = len;
  for (let s = 0.6; s <= len; s += 0.4) { const q = _t.clone().addScaledVector(dir, s); if (freeAt(q.x, q.y, q.z) < 0.7 || (q.y < 13 && wallDist(q.x, q.z) < -2.6)) { l = Math.max(1.2, s - 0.6); break; } }
  _c.copy(_t).addScaledVector(dir, l); if (l < 3.4) _c.y += (3.4 - l) * 0.6;      // squeezed against a wall: look over the helmet, not into it
  _c.y = Math.max(_c.y, groundY(_c.x, _c.z) + 0.6);
  _t.y += camLift() * Math.min(1, l / 6);
  cam.cur.lerp(_c, 1 - Math.exp(-12 * dt)); cam.look.lerp(_t, 1 - Math.exp(-16 * dt));
  camera.position.copy(cam.cur); camera.lookAt(cam.look);
}

// ---------------------------------------------------------------- title, and the landing (moment 1)
// The title looks at the continent from far out in the nebula. Landing: the astronaut dives past the lens toward it, wisps of gas and
// streaks of light rush by, the continent grows from a toy to a country; a retro burn over the landing site, boots down in a ring of dust.
const TITLE_DIR = V(0, 0.6, 0.8).normalize(), TITLE_LOOK = V(-34, 0, 14), _m4 = new THREE.Matrix4();
const sm = (a, b, v) => { const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// vertical field of view v, widened on a tall screen so that at least hMin degrees are seen across
function setFov(v, hMin) { const f = Math.max(v, 2 * Math.atan(Math.tan(hMin * Math.PI / 360) / camera.aspect) * 180 / Math.PI); if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } }
function titleCamera(t) {
  const a = -0.42 + Math.sin(t * 0.12) * 0.16, wide = camera.aspect > 1;
  setFov(24, 24.5);
  TITLE_LOOK.set(wide ? -34 : 0, wide ? 0 : 52, 14);
  camera.position.copy(TITLE_DIR).multiplyScalar(560).applyAxisAngle(V(0, 1, 0), a); camera.lookAt(TITLE_LOOK);
}
let intro = null;
const QS = new URLSearchParams(location.search);
function playCamPos(out) { const cp = Math.cos(cam.pitch); return out.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp).multiplyScalar(cam.dist * camWide()).add(player.p).add(V(0, 1.25, 0)); }
function startGame() {
  if (G.mode !== 'title') return;
  Sound.start(); Sound.tick();
  $('#title').classList.add('gone');
  const land = V(SPAWN.x, groundY(SPAWN.x, SPAWN.z) + player.rad, SPAWN.z), gy = land.y - player.rad;
  const c0 = camera.position.clone(), q0 = camera.quaternion.clone(), fwd = V(0, 0, -1).applyQuaternion(q0), side = V(1, 0, 0).applyQuaternion(q0);
  const path = new THREE.CatmullRomCurve3([
    c0.clone().addScaledVector(fwd, -46).add(V(0, 7, 0)),
    c0.clone().addScaledVector(fwd, 70).addScaledVector(side, 10).add(V(0, -5, 0)),
    c0.clone().lerp(land, 0.55).add(V(-18, 34, 26)),
    V(land.x + 14, 66, land.z + 72),
    V(land.x + 5, 24, land.z + 20),
    V(land.x, land.y + 10.5, land.z)], false, 'centripetal');
  const K = QS.has('intro') ? Math.max(0.02, +QS.get('intro')) : 1;       // ?intro=0.1 plays it ten times faster (tests)
  // the game begins looking from the landing place toward the nucleus; the landing is filmed from the same side, low, so that the
  // astronaut comes down in front of the whole land
  const wide = camera.aspect > 1, yaw = Math.atan2(land.x - NUC.c.x, land.z - NUC.c.z), d = wide ? 8.6 : 7.4, off = wide ? 0.0 : 0.0;
  cam.yaw = yaw; cam.pitch = T.camPitch; cam.dist = T.camDist;
  const low = V(land.x + Math.sin(yaw + off) * d, 0, land.z + Math.cos(yaw + off) * d); low.y = Math.max(gy + 0.8, groundY(low.x, low.z) + 0.6);
  const right = V(Math.cos(yaw), 0, -Math.sin(yaw));
  const lookL = V(land.x, gy + (wide ? 1.9 : 2.1), land.z).addScaledVector(right, wide ? -1.5 : 0);
  intro = { t: 0, c0, q0, f0: camera.fov, path, land, K, D: T.diveT * K, B: T.brakeT * K, S: T.settleT * K, wisps: [], landed: false, camA: V(), qA: new THREE.Quaternion(), fA: T.fov, tLand: 0,
    low, lookL, fovL: wide ? 40 : 58, hMinL: wide ? 40 : 30, yawL: yaw + Math.PI - 0.5, look: V() };
  for (const [s, off, up, size, color, op] of [[0.08, 78, 8, 150, '#b06ae0', 0.4], [0.13, -92, -12, 190, '#5fa6ff', 0.34], [0.19, 84, 26, 170, '#ff7ab8', 0.36], [0.25, -96, 6, 210, '#8a6cf0', 0.34], [0.31, 100, -20, 180, '#58c8d8', 0.26], [0.37, -90, 28, 150, '#c57af0', 0.24]])
    intro.wisps.push(space.addWisp(path.getPointAt(s).addScaledVector(side, off).add(V(0, up, 0)), size, color, op));
  G.mode = 'intro'; G.swim = false; player.v.set(0, 0, 0);
  Sound.dive(intro.D);
}
function endIntro() {
  for (const w of intro.wisps) { scene.remove(w); w.material.dispose(); } space.wisps.length = 0; space.streaks(0);
  hero.userData.body.scale.set(1, 1, 1); hero.userData.body.position.y = 0.9; flames.forEach((f) => (f.visible = false)); jetGlow.visible = false;
  cam.cur.copy(camera.position); cam.look.copy(intro.look); lens.uniforms.flash.value = 0;
  intro = null; G.mode = 'play';
  $('#hud').classList.add('on');
  const ch = currentChapter();
  if (save.d.size === 0) setTimeout(() => toast(coarse ? '登陆成功！这里重力很小，一跳能跳好几米高。左下摇杆走路，右侧拖动看四周；按住「跳」不放，喷气背包会把你推上天。' : '登陆成功！这里重力很小，一跳能跳好几米高。W A S D 走路，空格跳；按住空格不放，喷气背包会把你推上天。', 7000), 300);
  setTimeout(() => chapterBanner(ch), save.d.size === 0 ? 7000 : 400);
}
// for the tools: put the astronaut somewhere facing a direction, with the landing skipped (tools/shots.js)
function warp(x, z, yaw, y) {
  if (G.mode === 'title') startGame(); if (intro) endIntro();
  player.p.set(x, y ?? groundY(x, z) + player.rad, z); player.v.set(0, 0, 0); player.yaw = yaw; cam.yaw = yaw; cam.pitch = T.camPitch; cam.dist = T.camDist;
  hero.position.copy(player.p); updateInside(0, true); updateHigh(0, true); updateCamera(1e3);
}
function skipIntro() { if (intro && intro.t > 0.6 * intro.K && intro.t < intro.D + intro.B * 0.55) { if (intro.t < intro.D) { intro.camA.copy(camera.position); intro.qA.copy(camera.quaternion); intro.fA = camera.fov; Sound.burn(intro.B * 0.45); } intro.t = intro.D + intro.B * 0.55; } }
const _tan = V(), _rig = V(), _look = V(), _pp = V();
function jets(on, len, glow) { flames.forEach((f) => { f.visible = on; if (on) f.scale.set(1.5 + glow * 0.7, len + Math.random() * 0.3, 1.5 + glow * 0.7); }); jetGlow.visible = on && glow > 0.05; if (jetGlow.visible) { jetGlow.scale.setScalar(glow * (1.5 + Math.random() * 0.3)); jetGlow.material.opacity = 0.75; } }
function updateIntro(dt) {
  const I = intro; I.t += dt; const t = I.t, body = hero.userData.body, p = player.p, L = THREE.MathUtils.lerp;
  if (t < I.D) {                                            // ---- the dive
    const k = t / I.D, s = Math.min(1, Math.max(0, k * k * k * (k * (6 * k - 15) + 10))), sp = 30 * k * k * (1 - k) * (1 - k) / 1.875;
    I.path.getPointAt(s, p); I.path.getTangentAt(s, _tan);
    player.yaw = Math.atan2(-_tan.x, -_tan.z);
    const up = sm(0.8, 1, k);                               // head first, then swinging upright for the burn
    body.rotation.x = -1.28 * (1 - up) - Math.asin(THREE.MathUtils.clamp(_tan.y, -1, 1)) * 0.25 * (1 - up); body.position.y = 0.9; body.scale.set(1, 1, 1);
    arms[0].rotation.set(0.3, 0, -1.25 + 0.5 * up); arms[1].rotation.set(0.3, 0, 1.25 - 0.5 * up); legs[0].rotation.x = 0.25 + Math.sin(t * 9) * 0.08; legs[1].rotation.x = -0.1 - Math.sin(t * 9) * 0.08;
    hero.position.set(p.x, p.y - player.rad, p.z); hero.rotation.set(0, player.yaw, 0);
    // the lens: starts as the title camera, falls in behind and above the astronaut, looks past them at the land ahead
    const b = sm(0.02, 0.26, k), tall = camera.aspect < 1 ? 1.3 : 1, dist = L(13, 7, sm(0.1, 0.9, k)) * tall;
    // over the land the lens comes down level behind the astronaut, so the last second shows where the flight is going (the nucleus), not the floor
    const lvl = sm(0.62, 0.94, k); _pp.set(_tan.x, 0, _tan.z).normalize().lerp(_tan, 1 - lvl).normalize();
    _rig.copy(p).addScaledVector(_pp, -dist).add(V(0, L(3.4, 2.2, k) * tall, 0));
    _look.copy(p).addScaledVector(_pp, L(34, 12, sm(0.2, 1, k))).add(V(0, 1.1 - 1.6 * lvl, 0));
    camera.position.copy(I.c0).lerp(_rig, b);
    _m4.lookAt(camera.position, _look, V(Math.sin(k * 4.5) * 0.06 * sp, 1, 0)); _q.setFromRotationMatrix(_m4); camera.quaternion.copy(I.q0).slerp(_q, b);
    setFov(L(L(I.f0, T.diveFov, sm(0, 0.3, k)), T.fov + 6, sm(0.72, 1, k)), 46);
    space.streaks(sp * (1 - sm(0.78, 0.98, k)), _tan, camera, t);
    for (const w of I.wisps) w.material.opacity = w.userData.op * sm(8, 70, w.position.distanceTo(camera.position)) * (1 - sm(0.3, 0.5, k));
    jets(true, 0.9 + sp * 1.2, 0.5 + sp * 0.5);
    if (Math.random() < dt * 30 * sp) puff(_pp.copy(p).addScaledVector(_tan, -1.2), _tan.clone().multiplyScalar(-6).add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)), '#ffe9c8', 0.35, 0.5, 1.4);
    const near = sm(0.55, 0.95, k); shadowFrame(_pp.set(0, 0, 0).lerp(p, near).setY(0), L(125, 62, near), L(700, 320, near));
    I.camA.copy(camera.position); I.qA.copy(camera.quaternion); I.fA = camera.fov; I.look.copy(_look);
    if (t + dt >= I.D) Sound.burn(I.B);
  } else if (t < I.D + I.B) {                               // ---- the retro burn: straight down on two flames, slower and slower
    const k = (t - I.D) / I.B, e = 0.2 * k + 0.8 * (1 - Math.pow(1 - k, 2.4)), end = I.path.getPointAt(1, _pp), h = (end.y - I.land.y) * (1 - e);
    p.set(I.land.x, I.land.y + h, I.land.z);
    let dy = I.yawL - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.yaw += dy * (1 - Math.exp(-3.2 * dt));
    body.rotation.x *= Math.exp(-5 * dt);
    arms[0].rotation.set(0, 0, -0.85 - 0.25 * Math.sin(t * 5)); arms[1].rotation.set(0, 0, 0.85 + 0.25 * Math.sin(t * 5 + 1)); legs[0].rotation.x = 0.3 * (1 - k); legs[1].rotation.x = -0.2 * (1 - k);
    hero.position.set(p.x, p.y - player.rad, p.z); hero.rotation.set(0, player.yaw, 0);
    jets(true, 1.1 + (1 - k) * 1.3, 1.2 - 0.4 * k);
    if (Math.random() < dt * 50) puff(_pp.copy(p).add(V((Math.random() - 0.5) * 0.3, -0.9, 0.3)), V((Math.random() - 0.5) * 1.5, -5 - Math.random() * 3, (Math.random() - 0.5) * 1.5), '#ffe2b8', 0.3, 0.45, 1.6);
    if (h < 5 && Math.random() < dt * 26) { const a = Math.random() * 6.283, s = 2 + (5 - h) * 0.8, gy = I.land.y - player.rad; poof(V(p.x + Math.cos(a) * 0.5, gy + 0.1, p.z + Math.sin(a) * 0.5), V(Math.cos(a) * s, 0.3, Math.sin(a) * s), 0.12 + Math.random() * 0.16, 0.7 + Math.random() * 0.5, (Math.random() * 3) | 0); }   // the jets blow the dust about before the boots arrive
    // the lens gets to the ground first and looks up: the astronaut comes down out of the nebula in front of the whole land
    const b = sm(0, 0.6, k);
    camera.position.copy(I.camA).lerp(I.low, b); camera.position.y += Math.sin(b * Math.PI) * 1.5;
    I.look.copy(p).add(V(0, 0.9, 0)).lerp(I.lookL, sm(0.55, 1, k) * sm(0.55, 1, k));
    _m4.lookAt(camera.position, I.look, V(0, 1, 0)); _q.setFromRotationMatrix(_m4); camera.quaternion.copy(I.qA).slerp(_q, sm(0, 0.45, k));
    setFov(L(I.fA, I.fovL, b), I.hMinL);
    space.streaks(0); shadowFrame(p, 60, 300);
  } else {                                                   // ---- touchdown: dust, a squash, a wave; then the lens rises to where the game is played from
    if (!I.landed) {
      I.landed = true; I.tLand = t; p.copy(I.land); player.yaw = I.yawL; player.v.set(0, 0, 0);
      dust(p, 1, camera.position); Sound.thud(); setTimeout(() => Sound.chime(), 260); jets(false, 0, 0);
      lens.uniforms.flash.value = 0.05;
    }
    const tt = (t - I.tLand) / I.K, sq = Math.exp(-5.5 * tt) * Math.cos(13 * tt), wave = sm(0.4, 0.62, tt) * (1 - sm(1.45, 1.8, tt));
    lens.uniforms.flash.value *= Math.exp(-9 * dt);
    body.rotation.x = 0; body.scale.set(1 + 0.14 * sq, 1 - 0.26 * sq, 1 + 0.14 * sq); body.position.y = 0.9 - 0.9 * 0.26 * sq;
    arms[0].rotation.set(0, 0, -0.35 - 0.5 * Math.max(0, sq)); arms[1].rotation.set(0, 0, 0.35 + 0.5 * Math.max(0, sq) + wave * (2.1 + 0.32 * Math.sin(tt * 15))); legs[0].rotation.x = 0; legs[1].rotation.x = 0;
    hero.position.set(p.x, p.y - player.rad, p.z); hero.rotation.set(0, player.yaw, 0);
    const kk = sm(0.95, T.settleT, tt), e = kk * kk * (3 - 2 * kk);
    playCamPos(_rig); camera.position.copy(I.low).lerp(_rig, e); camera.position.y -= 0.22 * Math.max(0, sq) * (1 - e) - Math.sin(e * Math.PI) * 0.8;
    I.look.copy(I.lookL).lerp(_look.copy(p).add(V(0, 1.25 + camLift(), 0)), e); camera.lookAt(I.look);
    setFov(L(I.fovL, T.fov, e), L(I.hMinL, playHMin(), e));
    shadowFrame(p, 60, 300);
    if (t >= I.tLand + I.S) endIntro();
  }
}

// ---------------------------------------------------------------- UI: quest, cards, codex
const ICON = {
  walk: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="M10 22l2-7 3 3v6M8 12l3-4 4 1 2 4M6 22l3-6"/></svg>',
  swim: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3 3 4 7 3 12H9C8 9 9 5 12 2z"/><path d="M9 14l-3 3v3l3-2M15 14l3 3v3l-3-2M10 20l2 2 2-2"/></svg>',
};
const byId = Object.fromEntries(ENTRIES.map((e) => [e.id, e]));
function currentChapter() { return CHAPTERS.find((c) => ENTRIES.some((e) => e.ch === c.id && !save.d.has(e.id))) || null; }
function renderQuest() {
  const ch = currentChapter(); const el = $('#quest');
  if (!ch) { el.innerHTML = `<div class="q-eyebrow">全部完成</div><div class="q-title">你走遍了整块细胞大陆</div><div class="q-sub">打开图鉴，随时回顾 ${ENTRIES.length} 个知识点。</div>`; return; }
  const list = ENTRIES.filter((e) => e.ch === ch.id);
  const n = list.filter((e) => save.d.has(e.id)).length, idx = CHAPTERS.indexOf(ch) + 1;
  el.innerHTML = `<div class="q-eyebrow">第 ${idx} 章 / 共 ${CHAPTERS.length} 章</div>
    <div class="q-title"><span>${esc(ch.name)}</span><span class="q-n">${n} / ${list.length}</span></div>
    <ul>${list.map((e) => { const d = save.d.has(e.id); return `<li class="${d ? 'done' : ''}"><i style="--c:${e.color}"></i><span>${d ? esc(e.name) : '？？？'}</span>${d ? '' : `<em>${esc(e.hint)}</em>`}</li>`; }).join('')}</ul>`;
  $('#codex-n').textContent = `${save.d.size}/${ENTRIES.length}`;
}
let cardEntry = null;
// The drawing on a card: a painted picture (art/*.webp, see tools/art.py) with its labels laid over it as text, so they stay sharp
// at any size and can be hidden for a self-test. Labels are placed in pixels once the box has a width: a label on the left ends where
// its leader starts, one on the right starts there, and none may hang over the edge of the picture.
function artFigure(key, color, alt) {
  const a = ART[key]; if (!a) return '';
  return `<figure class="c-art" style="--c:${color}"><div class="a-box" data-art="${key}" style="aspect-ratio:${a.w}/${a.h}"><img src="${a.src}" width="${a.w}" height="${a.h}" alt="${esc(alt)}" decoding="async"><svg class="a-lines" aria-hidden="true"></svg>${a.labels.map(([t, , , , px], i) => `<span class="a-lab${px == null ? ' area' : ''}" data-i="${i}">${esc(t)}</span>`).join('')}</div><figcaption><span>${esc(a.cap)}</span><button class="a-hide">藏起标注，考考自己</button></figcaption></figure>`;
}
function layoutArt(root) {
  root.querySelectorAll('.a-box').forEach((box) => {
    const a = ART[box.dataset.art], W = box.clientWidth, H = box.clientHeight; if (!W) return; let d = '', dots = '';
    const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    box.querySelectorAll('.a-lab').forEach((el) => {
      const [, side, lx, ly, px, py] = a.labels[+el.dataset.i], w = el.offsetWidth, h = el.offsetHeight;
      let x = lx / 100 * W, left; const y = cl(ly / 100 * H, h / 2 + 2, H - h / 2 - 2);
      if (side === 'l') { x = Math.max(x, w + 3); left = x - w; } else if (side === 'r') { x = Math.min(x, W - w - 3); left = x; } else { x = cl(x, w / 2 + 3, W - w / 2 - 3); left = x - w / 2; }
      el.style.left = left.toFixed(1) + 'px'; el.style.top = (y - h / 2).toFixed(1) + 'px';
      if (px != null) { const X = (px / 100 * W).toFixed(1), Y = (py / 100 * H).toFixed(1); d += `M${x.toFixed(1)} ${y.toFixed(1)}L${X} ${Y}`; dots += `<circle cx="${X}" cy="${Y}" r="2.3"/>`; }
    });
    const svg = box.querySelector('svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = `<path class="h" d="${d}"/><path class="l" d="${d}"/>${dots}`;
  });
  root.querySelectorAll('.c-art').forEach((f) => { if (f.dataset.on) return; f.dataset.on = 1;
    const b = f.querySelector('.a-hide'); b.onclick = () => { const hid = f.classList.toggle('hid'); f.querySelectorAll('.a-lab').forEach((l) => l.classList.remove('shown')); b.textContent = hid ? '显示全部标注' : '藏起标注，考考自己'; Sound.tick(); };
    f.querySelectorAll('.a-lab').forEach((l) => l.onclick = () => { if (f.classList.contains('hid') && !l.classList.contains('shown')) { l.classList.add('shown'); Sound.tick(); } }); });
}
addEventListener('resize', () => { for (const id of ['#card', '#codex']) if ($(id).classList.contains('on')) layoutArt($(id)); });
function openCard(e) {
  if (G.paused && cardEntry === e) return;
  closeAll(); cardEntry = e; G.paused = true; keys.clear();
  const first = !save.d.has(e.id);
  const idx = ENTRIES.indexOf(e) + 1, chName = CHAPTERS.find((c) => c.id === e.ch).name;
  const answered = save.q.has(e.id);
  const photo = cardPhoto(e), dia = DIAGRAMS[e.id], pin = (i) => photo && e.pic.pins[i];
  $('#card').innerHTML = `
    <div class="c-top"><span class="c-tag" style="background:${e.color}">${esc(chName)} · ${esc(e.tag)}</span><span class="c-no">No.${String(idx).padStart(2, '0')}</span>${first ? '<span class="c-new">新发现</span>' : ''}
      <button class="c-x" id="c-close" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    ${photo ? `<figure class="c-pic" style="--c:${e.color}"><div id="c-shot">${e.see.map((x, i) => pin(i) ? `<button class="c-pin" data-i="${i}" style="left:${pin(i)[0] * 100}%;top:${pin(i)[1] * 100}%" aria-label="${esc(x[0])}">${i + 1}</button>` : '').join('')}</div><figcaption>现场照片 · 点数字，看它是什么</figcaption></figure>` : ''}
    <div class="c-head">${photo ? '' : `<div class="c-ball" style="--c:${e.color}"></div>`}<div><h2>${esc(e.name)}</h2><div class="c-en">${esc(e.en)}</div></div><span class="c-nick" style="--c:${e.color}"><small>外号</small>${esc(e.nick)}</span></div>
    <div class="c-say" style="--c:${e.color}"><i></i><p>${esc(e.say)}</p></div>
    ${ART[e.id] ? `<div class="c-sec">图解 <small>课本上的样子</small></div>${artFigure(e.id, e.color, e.name + '的图解')}` : ''}
    <div class="c-like"><b>把它想成</b><span>${esc(e.like)}</span></div>
    <div class="c-num" style="--c:${e.color}"><strong>${esc(e.num[0])}</strong><span>${esc(e.num[1])}</span></div>
    <div class="c-sec">在现场找一找 <small>找到就点一下</small></div>
    <ul class="c-see" style="--c:${e.color}">${e.see.map(([a, b], i) => `<li data-i="${i}"><button class="c-tick" aria-label="找到了">${pin(i) ? i + 1 : ''}</button><div><b>${esc(a)}</b><span>${esc(b)}</span></div></li>`).join('')}</ul>
    <div class="c-without"><b>要是没有我</b>${esc(e.no)}</div>
    ${dia ? `<div class="c-sec">一图看懂 <small>${esc(dia.title)}</small></div><ol class="c-dia" style="--c:${e.color}">${dia.steps.map(([g, t, d]) => `<li>${g}<div><b>${esc(t)}</b><span>${esc(d)}</span></div></li>`).join('')}</ol>` : ''}
    <div class="c-sec">课本要点</div>
    <ul class="c-know">${e.know.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>
    <div class="c-fact"><b>讲给朋友听</b>${esc(e.fact)}</div>
    ${e.try ? `<div class="c-try"><b>去试试</b>${esc(e.try)}</div>` : ''}
    <div class="c-quiz"><div class="c-qh">小测验 · 答对 +10 ATP</div><div class="c-q">${esc(e.quiz.q)}</div>
      <div class="c-opts">${e.quiz.opts.map((o, i) => `<button data-i="${i}" ${answered ? 'disabled' : ''} class="${answered && i === e.quiz.a ? 'right' : ''}">${esc(o)}</button>`).join('')}</div>
      <div class="c-res" id="c-res">${answered ? esc(e.quiz.why) : ''}</div></div>`;
  $('#card').scrollTop = 0;
  if (photo) $('#c-shot').prepend(photo);
  // a line of "find it" and its number on the photograph are one thing: touch either, and both answer
  const found = (i, scroll) => { const li = $('#card').querySelector(`.c-see li[data-i="${i}"]`), p = $('#card').querySelector(`.c-pin[data-i="${i}"]`);
    if (li.classList.toggle('ok')) Sound.tick(); if (p) { p.classList.toggle('ok', li.classList.contains('ok')); p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit'); }
    if (scroll) { li.classList.remove('hit'); void li.offsetWidth; li.classList.add('hit'); li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
  $('#card').querySelectorAll('.c-see li').forEach((li) => li.onclick = () => found(+li.dataset.i, false));
  $('#card').querySelectorAll('.c-pin').forEach((b) => b.onclick = () => found(+b.dataset.i, true));
  $('#card').classList.add('on'); document.body.classList.add('carding'); layoutArt($('#card'));
  $('#c-close').onclick = () => closeAll();
  $('#card').querySelectorAll('.c-opts button').forEach((b) => b.onclick = () => {
    const i = +b.dataset.i, ok = i === e.quiz.a;
    $('#card').querySelectorAll('.c-opts button').forEach((x) => { x.disabled = true; if (+x.dataset.i === e.quiz.a) x.classList.add('right'); });
    if (ok) { save.q.add(e.id); persist(); G.atp = Math.min(100, G.atp + 10); Sound.correct(); $('#c-res').textContent = `答对了！ATP +10。${e.quiz.why}`; flashATP(); }
    else { b.classList.add('wrong'); Sound.wrong(); $('#c-res').textContent = `正确答案是「${e.quiz.opts[e.quiz.a]}」。${e.quiz.why}`; setTimeout(() => { if (cardEntry === e) { $('#card').querySelectorAll('.c-opts button').forEach((x) => { x.disabled = false; x.classList.remove('wrong', 'right'); }); $('#c-res').textContent = '再试一次？'; } }, 4200); }
  });
  if (first) {
    const before = currentChapter();
    save.d.add(e.id); persist(); Sound.chime(); G.atp = Math.min(100, G.atp + 10); flashATP();
    toast(`图鉴解锁：${e.name}  ·  ATP +10`);
    const mk = markers.find((m) => m.e === e); if (mk) mk.found = true;
    renderQuest();
    const after = currentChapter();
    if (before !== after) {
      G.pendingChapter = after || 'end';
    }
  }
}
function closeAll() {
  let any = false;
  for (const id of ['#card', '#codex', '#help']) if ($(id).classList.contains('on')) { $(id).classList.remove('on'); any = true; }
  if ($('#ending').classList.contains('on') && !any) { $('#ending').classList.remove('on'); any = true; }
  document.body.classList.remove('carding');
  cardEntry = null; G.paused = false;
  if (G.pendingChapter) { const c = G.pendingChapter; G.pendingChapter = null; Sound.chapter(); if (c === 'end') setTimeout(showEnding, 500); else setTimeout(() => chapterBanner(c, true), 300); }
  return any;
}
function chapterBanner(ch, done) {
  if (!ch) return;
  const b = $('#banner'); const idx = CHAPTERS.indexOf(ch) + 1;
  b.innerHTML = `${done ? '<div class="b-done">上一章完成</div>' : ''}<div class="b-eyebrow">第 ${idx} 章 · ${esc(ch.en)}</div><div class="b-title">${esc(ch.name)}</div><div class="b-sub">${esc(ch.intro)}</div>`;
  b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
}
function toggleCodex() {
  if ($('#codex').classList.contains('on')) { closeAll(); return; }
  closeAll(); G.paused = true; keys.clear();
  $('#codex').innerHTML = `<div class="m-head"><h2>分子图鉴</h2><span>${save.d.size} / ${ENTRIES.length}</span><button class="c-x" id="cx-close" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="cx-ch">全景 · 一个植物细胞</div><div class="cx-art">${artFigure('overview', '#7fb069', '植物细胞剖面图解')}</div>
    ${CHAPTERS.map((c) => { const es = ENTRIES.filter((e) => e.ch === c.id); return `<div class="cx-ch">${esc(c.name)}<small>${es.filter((e) => save.d.has(e.id)).length} / ${es.length}</small></div><div class="cx-grid">${es.map((e) => { const d = save.d.has(e.id), i = THUMBS.at[e.id];
      // each entry is a picture in an album: its own cut-out of the drawings once found, a grey blur of it before
      return `<button class="cx-item ${d ? '' : 'locked'}" data-id="${e.id}" ${d ? '' : 'disabled'} style="--c:${e.color}"><span class="cx-pic"><i style="background-position:${(i % THUMBS.cols) / (THUMBS.cols - 1) * 100}% ${Math.floor(i / THUMBS.cols) / (THUMBS.rows - 1) * 100}%"></i>${d ? `<em>No.${String(ENTRIES.indexOf(e) + 1).padStart(2, '0')}</em>` : '<u>?</u>'}</span><b>${d ? esc(e.name) : '还没找到'}</b><span>${d ? esc(e.en) : esc(e.hint)}</span></button>`; }).join('')}</div>`; }).join('')}`;
  $('#codex').style.setProperty('--thumbs', `url(${THUMBS.src})`);
  $('#codex').classList.add('on'); document.body.classList.add('carding'); layoutArt($('#codex'));
  $('#cx-close').onclick = () => closeAll();
  $('#codex').querySelectorAll('.cx-item:not(.locked)').forEach((b) => b.onclick = () => openCard(byId[b.dataset.id]));
}
function openHelp() { closeAll(); G.paused = true; keys.clear(); $('#help').classList.add('on'); document.body.classList.add('carding'); }
function showEnding() { G.paused = true; $('#ending').classList.add('on'); document.body.classList.add('carding'); }
function togglePhoto(force) { const on = force ?? !document.body.classList.contains('noui'); document.body.classList.toggle('noui', on); for (const m of markers) m.g.visible = !on; }
function toggleSound() { Sound.setOn(!Sound.on); $('#snd').classList.toggle('off', !Sound.on); }
let toastT = 0;
function toast(msg, ms = 3800) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function flashATP() { const a = $('#atp'); a.classList.remove('flash'); void a.offsetWidth; a.classList.add('flash'); }

// ---------------------------------------------------------------- per-frame UI: prompt, objective, minimap, region
const _p = V();
function project(v) { _p.copy(v).project(camera); return { x: (_p.x + 1) / 2 * VW(), y: (1 - _p.y) / 2 * VH(), behind: _p.z > 1 }; }
function regionName() {
  const p = player.p;
  if (p.y - groundY(p.x, p.z) > 16) return '大陆上空';
  if (inNucleus(p.x, p.z)) return '细胞核内部';
  for (const r of REGIONS) if ((p.x - r.x) ** 2 + (p.z - r.z) ** 2 < r.r * r.r) return r.name;
  if (wallDist(p.x, p.z) < 7) return '细胞壁脚下';
  return '细胞质基质';
}
let lastRegion = '', regionT = 0, mmT = 0;
function updateHUD(dt) {
  // nearest marker in reach
  nearest = null; let best = 9;
  for (const m of markers) { const d = m.p.distanceTo(player.p); if (d < best) { best = d; nearest = m; } }
  const pr = $('#prompt');
  if (nearest && !G.paused) {
    const s = project(nearest.p.clone().add(V(0, 1.3, 0)));
    pr.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`;
    pr.innerHTML = `<span class="k">${coarse ? '点' : 'E'}</span>${save.d.has(nearest.e.id) ? esc(nearest.e.name) : '发现新事物'}<small>${save.d.has(nearest.e.id) ? '再看一次' : '查看'}</small>`;
    pr.classList.add('on');
  } else pr.classList.remove('on');
  // objective: the nearest unfound entry of this chapter
  const ch = currentChapter(); const obj = $('#objective');
  if (ch && !G.paused) {
    const cand = markers.filter((m) => m.e.ch === ch.id && !save.d.has(m.e.id));
    let tgt = null, bd = 1e9; for (const m of cand) { const d = m.p.distanceTo(player.p); if (d < bd) { bd = d; tgt = m; } }
    if (tgt && bd > 9) {
      const s = project(tgt.p); const px = Math.min(340, VW() * 0.3), pt = 90, pb = 150;
      let x = s.x, y = s.y; const off = s.behind || x < px || x > VW() - px || y < pt || y > VH() - pb;
      if (s.behind) { x = VW() - x; y = VH() - pb; }
      const cx = VW() / 2, cy = (pt + VH() - pb) / 2, hw = VW() / 2 - px, hh = (VH() - pb - pt) / 2;
      if (off) { const dx = x - cx, dy = y - cy, k = Math.min(hw / Math.abs(dx || 1e-3), hh / Math.abs(dy || 1e-3)); x = cx + dx * Math.min(1, k); y = cy + dy * Math.min(1, k); }
      const ang = Math.atan2(y - VH() / 2, x - VW() / 2);
      obj.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
      obj.querySelector('.arr').style.transform = `rotate(${ang}rad)`;
      obj.classList.toggle('edge', off);
      obj.querySelector('.d').textContent = `${Math.round(bd)} 米`;
      obj.classList.add('on');
    } else obj.classList.remove('on');
  } else obj.classList.remove('on');
  // ATP + region
  $('#atp-fill').style.width = `${G.atp.toFixed(1)}%`; $('#atp-v').textContent = Math.round(G.atp);
  regionT -= dt;
  if (regionT <= 0) { regionT = 0.5; const r = regionName(); if (r !== lastRegion) { lastRegion = r; const el = $('#region'); el.textContent = r; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } }
  if ((mmT -= dt) <= 0) { mmT = 0.08; drawMinimap(); }
}
const mm = $('#minimap'), mx = mm.getContext('2d');
function drawMinimap() {
  const S = mm.width, c = S / 2, k = (S / 2 - 8) / 92, W = G.world;
  mx.clearRect(0, 0, S, S);
  mx.save(); mx.translate(c, c);
  mx.beginPath(); HEX.forEach(([x, z], i) => (i ? mx.lineTo(x * k, z * k) : mx.moveTo(x * k, z * k))); mx.closePath();
  mx.fillStyle = '#f3c79c'; mx.fill(); mx.strokeStyle = '#5aa85f'; mx.lineWidth = 9; mx.lineJoin = 'round'; mx.stroke();
  for (const o of W.map) { mx.fillStyle = o.col; mx.beginPath(); mx.arc(o.x * k, o.z * k, o.r * k, 0, Math.PI * 2); mx.fill(); }
  mx.lineCap = 'round';
  for (const l of W.mapLines) { mx.strokeStyle = l.col; mx.lineWidth = l.w; mx.beginPath(); l.pts.forEach(([x, z], i) => (i ? mx.lineTo(x * k, z * k) : mx.moveTo(x * k, z * k))); mx.stroke(); }
  const ch = currentChapter();
  for (const m of markers) {
    const f = save.d.has(m.e.id), cur = ch && m.e.ch === ch.id;
    if (!f && !cur) continue;
    mx.beginPath(); mx.arc(m.p.x * k, m.p.z * k, f ? 3.5 : 5.5, 0, Math.PI * 2);
    mx.fillStyle = '#fff'; mx.fill(); mx.strokeStyle = f ? '#9a8fa6' : '#3b3346'; mx.lineWidth = f ? 1.5 : 2.5; mx.stroke();
  }
  mx.translate(player.p.x * k, player.p.z * k); mx.rotate(-cam.yaw);
  mx.fillStyle = 'rgba(59,51,70,0.18)'; mx.beginPath(); mx.moveTo(0, 0); mx.arc(0, 0, 30, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); mx.fill();
  mx.fillStyle = '#3b3346'; mx.strokeStyle = '#fff'; mx.lineWidth = 2; mx.beginPath(); mx.moveTo(0, -8); mx.lineTo(6, 6); mx.lineTo(0, 3); mx.lineTo(-6, 6); mx.closePath(); mx.stroke(); mx.fill();
  mx.restore();
}

// ---------------------------------------------------------------- frame
let last = performance.now();
const STEP = new URLSearchParams(location.search).has('step');     // ?step=1: nothing moves until a script calls __nv.step(dt, n)
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000; last = now;
  if (G.mode === 'loading' || STEP) return;
  tick(Math.min(0.05, rawDt), rawDt); draw();
}
function tick(dt, rawDt) {
  G.t += dt; const t = G.t;
  // world animation
  for (const f of G.world.anim) f(t);
  updatePuffs(dt); updateDust(dt);
  if (G.world.er) G.world.er.hitT.value += dt;
  G.world.dust.position.y = Math.sin(t * 0.2) * 0.6;
  for (const m of movers) {
    m.t = (m.t + dt * m.speed) % 1;
    const p = m.path.getPoint(m.t); p.y += Math.sin(t * 3 + m.t * 40) * 0.15; if (m.wob) p.add(V(Math.sin(t + m.t * 40) * m.wob, Math.cos(t * 0.8 + m.t * 30) * m.wob, 0));
    m.g.position.copy(p); m.g.visible = m.t > 0.01 && m.t < 0.985;
    if (m.spin) { m.g.rotation.x = t; m.g.rotation.y = t * 0.7; }
  }
  for (const mk of markers) {
    const f = save.d.has(mk.e.id);
    mk.s += ((G.mode === 'play' || G.mode === 'photo' ? 1 : 0) - mk.s) * (1 - Math.exp(-3 * dt)); mk.g.scale.setScalar(Math.max(0.001, mk.s));
    mk.g.position.y = mk.p.y + Math.sin(t * 2 + mk.p.x) * 0.22;
    mk.ring.lookAt(camera.position); const s = 1 + ((t * 0.8 + mk.p.z) % 1) * 0.8; mk.ring.scale.setScalar(s); mk.ring.material.opacity = 0.85 * (1 - (s - 1) / 0.8);
    mk.core.scale.setScalar(f ? 0.6 : 1); mk.halo.scale.setScalar(f ? 1.8 : 3 + Math.sin(t * 3) * 0.25); mk.core.material.color.set(f ? mk.e.color : '#ffffff');
  }
  updateATP(t);
  if (G.mode === 'photo') { updateHUD(dt); }
  else if (G.mode === 'title') { titleCamera(t); }
  else if (G.mode === 'intro') { updateIntro(dt); }
  else if (G.mode === 'play') {
    if (!G.paused) stepPlayer(dt);
    updateInside(dt); updateHigh(dt);
    updateCamera(dt); setFov(T.fov + T.inFov * inK + T.hiFov * hiK, playHMin() + 5 * inK + 4 * hiK);
    shadowFrame(_t.copy(player.p).setY(player.p.y * (1 - 0.8 * hiK)), 60 - 22 * inK + 80 * hiK, 300 + 150 * hiK);
    updateHUD(dt);
    if (!G.paused) Quality.frame(rawDt);
  }
}
const _v2 = new THREE.Vector2();
renderer.info.autoReset = false;     // the picture is drawn in several passes: count them all (tools/ledger.js reads the totals)
let shadowN = 0;
function draw() {
  renderer.info.reset();
  // the shadow picture: every frame at the top level and in the landing; on weaker phones every 2nd or 3rd frame while playing (the land does not move)
  { const n = G.mode === 'play' ? (Quality.L.shadowEvery || 1) : 1; renderer.shadowMap.autoUpdate = n === 1; if (n > 1 && shadowN++ % n === 0) renderer.shadowMap.needsUpdate = true; }
  lens.uniforms.aspect.value = camera.aspect;
  if (G.world.nuc) G.world.nuc.moteU.uH.value = renderer.getDrawingBufferSize(_v2).y;
  const k = G.mode === 'play' ? T.blurPlay * (1 - 0.85 * inK) * (1 + 0.5 * hiK) : T.blurTitle;
  lens.uniforms.amt.value += (k - lens.uniforms.amt.value) * 0.1;
  lens.uniforms.focus.value = G.mode === 'play' ? 0.46 : 0.5;
  composer.render();
}

// ---------------------------------------------------------------- boot
function boot() {
  const tb = performance.now(); performance.mark('boot');
  const W = buildWorld(scene); G.world = W; performance.mark('land');
  space = buildSpace(scene, renderer, SUN_DIR, M.clay);
  performance.mark('space'); console.info('world built in', Math.round(performance.now() - tb), 'ms', JSON.stringify(W.stats));
  { const H = buildHero(clay({ bumpScale: 0.07, broad: 1.2, roughness: 0.66 })); hero.add(H.hero); hero.userData.body = H.body; legs = H.legs; arms = H.arms; flames = H.flames; jetGlow.material.map = haloTex; jetGlow.material.needsUpdate = true; H.body.add(jetGlow); }
  performance.mark('hero'); buildMarkers(W.places); buildMovers(W); buildATP(W); buildDust(); performance.mark('extras');
  player.p.set(SPAWN.x, groundY(SPAWN.x, SPAWN.z) + 0.6, SPAWN.z);
  resolve(player.p, player.rad, player.v);
  hero.position.copy(player.p);
  shadowFrame(V(0, 0, 0), 125, 700);
  renderQuest();
  $('#snd').classList.toggle('off', !Sound.on);
  const n = save.d.size;
  $('#start').textContent = n ? `继续探索（${n}/${ENTRIES.length}）` : '登陆细胞大陆';
  $('#loading').classList.add('gone');
  G.mode = 'title'; performance.mark('title');
  // a pre-compile so the first frames of the game do not stutter. The things that only appear in the landing (dust, flames, streaks)
  // are switched on for it, or their shaders would be built at the moment of touchdown
  { const hid = [poofIM, crumbIM, jetGlow, space.streakMesh, ...flames].filter((o) => o && !o.visible); for (const o of hid) o.visible = true; renderer.compile(scene, camera); for (const o of hid) o.visible = false; }
}
$('#start').onclick = () => startGame();
$('#t-help').onclick = () => { $('#help').classList.add('on'); };
$('#codex-btn').onclick = () => toggleCodex();
$('#help-btn').onclick = () => openHelp();
$('#snd').onclick = () => toggleSound();
$('#photo-btn') && ($('#photo-btn').onclick = () => togglePhoto(true));
$('#ui-back') && ($('#ui-back').onclick = () => togglePhoto(false));
$('#help').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) { if (G.mode === 'title') $('#help').classList.remove('on'); else closeAll(); } });
$('#ending').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeAll(); if (e.target.closest('[data-reset]')) { save.d.clear(); save.q.clear(); persist(); location.reload(); } });
$('#reset').onclick = () => { save.d.clear(); save.q.clear(); persist(); location.reload(); };
window.__nv = { THREE, scene, renderer, camera, freeAt, groundY, G, player, cam, keys, startGame, toggleSwim, openCard, toggleCodex, closeAll, byId, markers, cardPhoto, ENTRIES, save, shadowFrame, T, Quality, hero, togglePhoto, skipIntro, composer, get intro() { return intro; }, step(dt, n = 1) { for (let i = 0; i < n; i++) tick(dt, dt); draw(); }, warp, NUC, get inK() { return inK; }, get hiK() { return hiK; }, tickOnly(dt, n = 1) { for (let i = 0; i < n; i++) tick(dt, dt); }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, programs: renderer.info.programs.length, tex: renderer.info.memory.textures, geo: renderer.info.memory.geometries }) };
requestAnimationFrame(frame);
setTimeout(() => { try { boot(); } catch (err) { console.error(err); $('#loading').innerHTML = '<p>这台设备暂时画不出这个世界（需要 WebGL2）。</p>'; } }, 60);
