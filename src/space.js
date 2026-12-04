// Deep space round the continent: a nebula painted once into a cube (so the sky costs one texture read per pixel afterwards),
// stars, the local star that is the key light, a few clay planets, and the wisps and streaks the landing dives through.
import * as THREE from 'three';
import { Quality } from './quality.js';

const NEBULA = /* glsl */`varying vec3 vD;
  float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++){ s += a * n(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
  uniform vec3 uSun;
  void main(){
    vec3 d = normalize(vD);
    // a band of gas across the sky, tilted, like a galaxy seen from inside
    vec3 bn = normalize(vec3(0.35, 0.8, -0.48)); float band = exp(-pow(dot(d, bn) / 0.42, 2.0));
    vec3 q = d * 2.2; q += 0.55 * vec3(fbm(q + 3.1), fbm(q - 5.7), fbm(q + 9.4));      // warped, so the clouds have filaments
    float a = fbm(q * 1.3 + 1.3), b = fbm(q * 1.9 - 4.2), w = fbm(q * 5.0 + 7.0), dust = fbm(q * 2.6 + 12.0);
    vec3 c = mix(vec3(0.012, 0.012, 0.045), vec3(0.045, 0.03, 0.11), 0.5 + 0.5 * d.y);
    float m1 = pow(max(a - 0.36, 0.0) * 2.4, 2.0), m2 = pow(max(b - 0.42, 0.0) * 2.6, 2.0);
    c += vec3(0.62, 0.16, 0.55) * m1 * (0.35 + 0.9 * band) * (0.55 + 0.8 * w);
    c += vec3(0.10, 0.36, 0.62) * m2 * (0.35 + 0.8 * band) * (0.55 + 0.8 * w);
    c += vec3(0.95, 0.42, 0.26) * pow(max(a + b - 0.98, 0.0) * 1.7, 3.0) * (0.5 + band);
    c *= 1.0 - 0.75 * smoothstep(0.5, 0.72, dust) * band;                              // dark lanes
    float s = max(dot(d, normalize(uSun)), 0.0);
    c += vec3(1.0, 0.72, 0.42) * (pow(s, 6.0) * 0.16 + pow(s, 40.0) * 0.5);           // the glow round the local star
    gl_FragColor = vec4(c, 1.0);
  }`;

const soft = (stops, N = 128) => { const cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d'), g = cx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); for (const [t, c] of stops) g.addColorStop(t, c); cx.fillStyle = g; cx.fillRect(0, 0, N, N); return cv; };

export function buildSpace(scene, renderer, sunDir, clayFn) {
  const out = {};
  // ---- the sky, baked
  {
    const size = Quality.tier === 0 ? 1024 : 512, rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    const s2 = new THREE.Scene(), cam = new THREE.CubeCamera(1, 100, rt);
    s2.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: sunDir.clone() } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: NEBULA })));
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cam.update(renderer, s2); renderer.toneMapping = tm;
    scene.background = rt.texture; out.sky = rt.texture;
    s2.children[0].geometry.dispose(); s2.children[0].material.dispose();
  }
  // ---- stars: two sizes of point, and a few bright ones with a cross of light
  const dot = new THREE.CanvasTexture(soft([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']], 64));
  const px = Math.min(devicePixelRatio || 1, 2);
  const rs = (() => { let s = 4242; return () => { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296; }; })();
  const onSphere = (r) => { const z = rs() * 2 - 1, a = rs() * 6.283, k = Math.sqrt(1 - z * z); return [k * Math.cos(a) * r, z * r, k * Math.sin(a) * r]; };
  for (const [n, size, op] of [[2400, 1.7, 0.8], [280, 3.4, 1]]) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) { pos.set(onSphere(1300), i * 3); c.set(['#ffffff', '#cfd9ff', '#ffe4c4', '#ffd0f0'][i % 4]).multiplyScalar(0.55 + rs() * 0.9); col.set([c.r, c.g, c.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: size * px, sizeAttenuation: false, map: dot, vertexColors: true, transparent: true, opacity: op, depthWrite: false, fog: false, toneMapped: false })); pts.renderOrder = -9; pts.frustumCulled = false; scene.add(pts);
  }
  const glint = (() => { const N = 128, cv = soft([[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,255,255,0.55)'], [0.4, 'rgba(255,255,255,0.08)'], [1, 'rgba(255,255,255,0)']], N), cx = cv.getContext('2d'); cx.globalCompositeOperation = 'lighter';
    for (const [w, hh] of [[N, 3], [3, N]]) { const g = cx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.fillRect((N - w) / 2, (N - hh) / 2, w, hh); } return new THREE.CanvasTexture(cv); })();
  for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glint, color: ['#ffffff', '#cfe0ff', '#ffe0c0', '#ffd0f0'][i % 4], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.9 })); s.position.set(...onSphere(1250)); s.scale.setScalar(26 + rs() * 34); s.renderOrder = -8; scene.add(s); }
  // ---- the local star, where the key light comes from
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#ffd9a6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.8 }));
  glow.position.copy(sunDir).multiplyScalar(1200); glow.scale.setScalar(300); glow.renderOrder = -8; scene.add(glow);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glint, color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  core.position.copy(glow.position); core.scale.setScalar(150); core.renderOrder = -8; scene.add(core);
  // ---- clay planets, far off
  const planet = (dir, dist, r, color, ring) => {
    const g = new THREE.Group(); g.position.copy(dir.normalize()).multiplyScalar(dist); scene.add(g);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), clayFn(color, { bumpScale: 1.2, grain: 0.02, broad: 2 })));
    if (ring) { const t = new THREE.Mesh(new THREE.TorusGeometry(r * 1.7, r * 0.1, 10, 80), clayFn(ring, { bumpScale: 0.6, grain: 0.03 })); t.scale.z = 0.22; t.rotation.set(1.25, 0.2, 0.3); g.add(t); }
    return g;
  };
  planet(new THREE.Vector3(-0.72, -0.2, -0.62), 1050, 85, '#7d6bd1', '#f0b8d8');
  planet(new THREE.Vector3(0.75, -0.1, -0.65), 900, 36, '#f0a25a');
  planet(new THREE.Vector3(0.25, 0.42, -0.9), 1000, 22, '#5fb7a8');

  // ---- wisps of nebula to dive through, and streaks that show speed. Both are only drawn during the landing
  const wispTex = (() => { const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d');
    for (let i = 0; i < 26; i++) { const x = N * (0.25 + rs() * 0.5), y = N * (0.3 + rs() * 0.4), r = N * (0.1 + rs() * 0.22), g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.fillRect(0, 0, N, N); } return new THREE.CanvasTexture(cv); })();
  out.wisps = [];
  out.addWisp = (p, size, color, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wispTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: op, rotation: rs() * 6.3 })); s.position.copy(p); s.scale.set(size, size * (0.5 + rs() * 0.4), 1); s.userData.op = op; scene.add(s); out.wisps.push(s); return s; };
  // streaks: thin quads that lie along the direction of travel and stay in a tube round the lens
  { const N = 90, g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicMaterial({ map: dot, color: '#dcd6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const im = new THREE.InstancedMesh(g, m, N); im.frustumCulled = false; im.visible = false; im.renderOrder = 5; scene.add(im); out.streakMesh = im;
    const seeds = []; for (let i = 0; i < N; i++) seeds.push([rs() * 6.283, 5 + rs() * 22, rs(), 0.5 + rs()]);
    const M4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Zv = new THREE.Vector3(), P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
    // k 0..1 how strong; dir the direction of travel; cam the lens; t time
    out.streaks = (k, dir, cam, t) => {
      im.visible = k > 0.02; if (!im.visible) return; m.opacity = 0.5 * k;
      A.set(0, 1, 0).cross(dir).normalize(); if (A.lengthSq() < 0.01) A.set(1, 0, 0); B.crossVectors(dir, A);
      for (let i = 0; i < N; i++) {
        const [a, r, ph, sp] = seeds[i], along = (((ph + t * sp * 1.6) % 1) - 0.5) * 120;
        P.copy(cam.position).addScaledVector(A, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r).addScaledVector(dir, -along + 30);
        Zv.copy(cam.position).sub(P).normalize(); X.copy(dir); Y.crossVectors(Zv, X).normalize(); Zv.crossVectors(X, Y);
        const len = (6 + 16 * sp) * k, w = 0.09 + 0.05 * sp;
        M4.makeBasis(X.clone().multiplyScalar(len), Y.clone().multiplyScalar(w), Zv); M4.setPosition(P); im.setMatrixAt(i, M4);
      }
      im.instanceMatrix.needsUpdate = true;
    };
  }
  return out;
}
