// Matte modelling clay. One shader for everything hand-made in the scene: the colour comes from the vertices (baked with the
// creases), the thumb dents come from one small tileable height picture that is laid on from three sides by position, so nothing
// needs texture coordinates and nothing can be stretched. See docs/LOOK.md.
import * as THREE from 'three';
import { Quality } from './quality.js';

let seed = 977;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// matte modelling clay: soft thumb-smoothed dents, a few drag marks, fine pits. Drawn tileable (every mark is repeated across the edges).
function grainTexture() {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d');
  cx.fillStyle = 'rgb(128,128,128)'; cx.fillRect(0, 0, N, N);
  const wrap = (fn) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { cx.save(); cx.translate(ox, oy); fn(); cx.restore(); } };
  for (let i = 0; i < 70; i++) { const x = rnd() * N, y = rnd() * N, r = 18 + rnd() * 46, up = rnd() < 0.5, a = 0.1 + rnd() * 0.12;
    wrap(() => { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, up ? `rgba(200,200,200,${a})` : `rgba(60,60,60,${a})`); g.addColorStop(1, 'rgba(128,128,128,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }); }
  cx.lineCap = 'round';
  for (let i = 0; i < 90; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 6.3, l = 10 + rnd() * 40, w = 1 + rnd() * 2.5, c = rnd() < 0.5 ? 'rgba(80,80,80,0.28)' : 'rgba(185,185,185,0.25)';
    wrap(() => { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + Math.cos(a + 0.5) * l * 0.6, y + Math.sin(a + 0.5) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); cx.stroke(); }); }
  for (let i = 0; i < 900; i++) { const x = rnd() * N, y = rnd() * N, r = 0.6 + rnd() * 1.6; wrap(() => { cx.fillStyle = 'rgba(70,70,70,0.35)'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }); }
  const out = document.createElement('canvas'); out.width = out.height = N; const ox = out.getContext('2d'); ox.filter = 'blur(1.2px)';
  for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) ox.drawImage(cv, dx, dy);
  const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function floorTextures() {
  const N = 512, wrapDraw = (cx, fn) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { cx.save(); cx.translate(ox, oy); fn(); cx.restore(); } };
  const b = document.createElement('canvas'); b.width = b.height = N; const bx = b.getContext('2d'); bx.fillStyle = '#808080'; bx.fillRect(0, 0, N, N);
  for (let i = 0; i < 40; i++) { const x = rnd() * N, y = rnd() * N, r = 20 + rnd() * 50, a = 0.08 + rnd() * 0.1, up = rnd() < 0.5; wrapDraw(bx, () => { const g = bx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, up ? `rgba(190,190,190,${a})` : `rgba(70,70,70,${a})`); g.addColorStop(1, 'rgba(128,128,128,0)'); bx.fillStyle = g; bx.beginPath(); bx.arc(x, y, r, 0, 7); bx.fill(); }); }
  for (let i = 0; i < 5200; i++) { const x = rnd() * N, y = rnd() * N, r = 0.7 + rnd() ** 2 * 3.2, dark = rnd() < 0.62; wrapDraw(bx, () => { bx.fillStyle = dark ? 'rgba(40,40,40,0.5)' : 'rgba(215,215,215,0.45)'; bx.beginPath(); bx.arc(x, y, r, 0, 7); bx.fill(); }); }
  const bo = document.createElement('canvas'); bo.width = bo.height = N; const bb = bo.getContext('2d'); bb.filter = 'blur(0.8px)'; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) bb.drawImage(b, dx, dy);
  const c = document.createElement('canvas'); c.width = c.height = N; const cx = c.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, N, N);
  for (let i = 0; i < 60; i++) { const x = rnd() * N, y = rnd() * N, r = 30 + rnd() * 90, col = rnd() < 0.5 ? 'rgba(255,214,190,0.35)' : 'rgba(214,120,90,0.22)'; wrapDraw(cx, () => { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }); }
  for (let i = 0; i < 2600; i++) { const x = rnd() * N, y = rnd() * N; wrapDraw(cx, () => { cx.fillStyle = rnd() < 0.5 ? 'rgba(255,236,210,0.55)' : 'rgba(190,96,70,0.35)'; cx.fillRect(x, y, 1.6, 1.6); }); }
  const bump = new THREE.CanvasTexture(bo), map = new THREE.CanvasTexture(c);
  for (const t of [bump, map]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  map.colorSpace = THREE.SRGBColorSpace; 
  return { bump, map };
}

const TRI = /* glsl */`
#ifdef USE_BUMPMAP
  uniform sampler2D bumpMap; uniform float bumpScale; uniform float uGrain; uniform float uBroad;
  varying vec3 vOP; varying vec3 vON;
  float clayT(vec3 p, vec3 w){ return dot(w, vec3(texture2D(bumpMap, p.zy).x, texture2D(bumpMap, p.xz).x, texture2D(bumpMap, p.xy).x)); }
  // two sizes of mark from the one picture: fine grain and scratches, and broad thumb dents that still read from far away (uBroad)
  // The height picture is in world units (bumpScale is the depth of a dent), so dents keep their depth at any distance.
  // Close up one screen pixel is much smaller than one pixel of the picture; a slope measured over one screen pixel would then be
  // flat inside each picture pixel and jump at its edge (facets). So the slope is never measured over less than 1.5 picture pixels.
  #define CLAY_TEXEL 0.003
  vec2 dHdxy_fwd(){
    vec3 w = abs(normalize(vON)); w = w * w * w * w; w /= (w.x + w.y + w.z);
    vec3 p = vOP * uGrain, dx = dFdx(p), dy = dFdy(p);
    float ax = max(length(dx), 1e-7), ay = max(length(dy), 1e-7);
    #ifdef CLAY_FAST
      float H = clayT(p, w);
      return vec2(dFdx(H) / ax, dFdy(H) / ay) * bumpScale * uGrain;
    #else
      float kx = max(1.0, CLAY_TEXEL / ax), ky = max(1.0, CLAY_TEXEL / ay), H = clayT(p, w);
      vec2 fine = vec2((clayT(p + dx * kx, w) - H) / (ax * kx), (clayT(p + dy * ky, w) - H) / (ay * ky));
      vec3 q = p.yzx * 0.19 + 0.37, wq = w.yzx, qx = dx.yzx * 0.19, qy = dy.yzx * 0.19;
      float bx = max(1.0, CLAY_TEXEL / (ax * 0.19)), by = max(1.0, CLAY_TEXEL / (ay * 0.19)), HB = clayT(q, wq);
      vec2 broad = vec2((clayT(q + qx * bx, wq) - HB) / (ax * bx), (clayT(q + qy * by, wq) - HB) / (ay * by));
      return (fine + uBroad * broad) * bumpScale * uGrain;
    #endif
  }
  vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
    vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) ), vSigmaY = normalize( dFdy( surf_pos.xyz ) ), vN = surf_norm;
    vec3 R1 = cross( vSigmaY, vN ), R2 = cross( vN, vSigmaX );
    float fDet = dot( vSigmaX, R1 ) * faceDirection;
    vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
    return normalize( abs( fDet ) * surf_norm - vGrad );
  }
#endif`;

export const TEX = {};
// clay({ color, vertexColors, roughness, bumpScale (depth of the dents, world units), grain (dents per unit), bump, gloss })
export function clay(o = {}) {
  if (!TEX.grain) { TEX.grain = grainTexture(); TEX.floor = floorTextures().bump; TEX.floor.repeat.set(1, 1); }
  const L = Quality.L, phys = L.physical || o.gloss;
  const p = { color: o.color || '#ffffff', vertexColors: o.vertexColors ?? true, roughness: o.roughness ?? 0.8, metalness: 0, bumpMap: o.bump || TEX.grain, bumpScale: o.bumpScale ?? 0.22 };
  if (o.emissive) { p.emissive = new THREE.Color(o.emissive); p.emissiveIntensity = o.emissiveIntensity ?? 1; }
  if (o.transparent) { p.transparent = true; p.opacity = o.opacity ?? 1; p.depthWrite = false; }
  if (phys) Object.assign(p, { sheen: o.sheen ?? 0.3, sheenColor: new THREE.Color('#fff1e4'), sheenRoughness: 0.75, clearcoat: o.clearcoat ?? 0, clearcoatRoughness: o.clearcoatRoughness ?? 0.35 });
  const m = new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(p), grain = { value: o.grain ?? 0.2 }, broad = { value: o.broad ?? 3.0 };
  if (L.fastBump) m.defines = Object.assign(m.defines || {}, { CLAY_FAST: '' });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGrain = grain; sh.uniforms.uBroad = broad;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <bumpmap_pars_fragment>', TRI);
  };
  m.customProgramCacheKey = () => 'clay' + (L.fastBump ? 'F' : 'S');
  return m;
}
