// Every sound is synthesised: a soft pad that follows where you are, chimes, steps and bubbles.
export const Sound = (() => {
  const S = { on: true, started: false };
  let ctx, master, fx, padFilter, noiseBuf;
  try { S.on = localStorage.getItem('nv.sound') !== '0'; } catch (e) { }

  S.start = () => {
    if (S.started) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    S.started = true;
    master = ctx.createGain(); master.gain.value = S.on ? 0.75 : 0; master.connect(ctx.destination);
    // a small echo for the chimes
    fx = ctx.createDelay(1); fx.delayTime.value = 0.29;
    const fb = ctx.createGain(); fb.gain.value = 0.38; const wet = ctx.createGain(); wet.gain.value = 0.32;
    fx.connect(fb); fb.connect(fx); fx.connect(wet); wet.connect(master);
    // pad: an open A chord, slowly breathing through a low-pass
    padFilter = ctx.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 850; padFilter.Q.value = 0.7;
    const padGain = ctx.createGain(); padGain.gain.value = 0.045; padFilter.connect(padGain); padGain.connect(master);
    [110, 164.81, 220, 277.18, 329.63, 440].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i - 2.5) * 5;
      const g = ctx.createGain(); g.gain.value = i === 0 ? 0.7 : 0.32; o.connect(g); g.connect(padFilter); o.start();
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06; const lg = ctx.createGain(); lg.gain.value = 260;
    lfo.connect(lg); lg.connect(padFilter.frequency); lfo.start();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // gentle bubbles now and then
    setInterval(() => { if (Math.random() < 0.35) S.bubble(0.03); }, 2600);
  };

  function tone(freq, t0, dur, type = 'triangle', vol = 0.1, echo = true, slideTo = 0) {
    if (!ctx) return;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); if (echo) g.connect(fx);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  S.chime = () => { if (!ctx) return; const t = ctx.currentTime; [659.25, 830.61, 987.77, 1318.5].forEach((f, i) => tone(f, t + i * 0.085, 0.9, 'triangle', 0.09)); };
  S.chapter = () => { if (!ctx) return; const t = ctx.currentTime; [440, 554.37, 659.25, 880, 1108.7].forEach((f, i) => tone(f, t + i * 0.12, 1.4, 'sine', 0.08)); };
  S.pickup = () => { if (!ctx) return; tone(880, ctx.currentTime, 0.18, 'sine', 0.07, true, 1760); };
  S.correct = () => { if (!ctx) return; const t = ctx.currentTime; tone(784, t, 0.25, 'triangle', 0.08); tone(1175, t + 0.1, 0.4, 'triangle', 0.08); };
  S.wrong = () => { if (!ctx) return; tone(220, ctx.currentTime, 0.3, 'sine', 0.07, false, 180); };
  S.tick = () => { if (!ctx) return; tone(1200, ctx.currentTime, 0.05, 'sine', 0.025, false); };
  S.bubble = (v = 0.05) => { if (!ctx) return; const t = ctx.currentTime; tone(260 + Math.random() * 200, t, 0.14, 'sine', v, false, 700 + Math.random() * 500); };
  S.step = (soft) => {
    if (!ctx) return; const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = soft ? 380 : 620 + Math.random() * 180; f.Q.value = 1.4;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.8); s.stop(t + 0.12);
  };
  // the landing: wind rushing past on the way down, the retro jets, the thump of boots in soft clay
  const hiss = (type, f0, f1, f2, dur, vol, q = 0.8) => {
    if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.55); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.1);
  };
  S.dive = (dur) => hiss('bandpass', 240, 1500, 420, dur, 0.2);
  S.burn = (dur) => hiss('lowpass', 520, 300, 140, dur, 0.26, 0.4);
  S.thud = () => { if (!ctx) return; const t = ctx.currentTime; tone(120, t, 0.38, 'sine', 0.34, false, 42); hiss('lowpass', 900, 400, 160, 0.5, 0.2, 0.3); };
  // under the dome of the nucleus the pad is muffled, and a low hum comes up
  let hum = null, inside = 0;
  S.setInside = (k) => {
    if (!ctx || Math.abs(k - inside) < 0.02) return; inside = k;
    if (!hum) { hum = ctx.createGain(); hum.gain.value = 0; hum.connect(master); [73.42, 110.0, 146.83].forEach((f, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = i * 4 - 4; const g = ctx.createGain(); g.gain.value = i ? 0.3 : 0.6; o.connect(g); g.connect(hum); o.start(); }); }
    hum.gain.setTargetAtTime(0.07 * k, ctx.currentTime, 0.3); padFilter.Q.setTargetAtTime(0.7 + 2.2 * k, ctx.currentTime, 0.3);
  };
  // a soft thing throws the astronaut back: every bounce in a row is the next note of a five-note scale
  S.boing = (n = 0) => { if (!ctx) return; const t = ctx.currentTime, f = 196 * Math.pow(2, ([0, 2, 4, 7, 9][n % 5] + 12 * Math.min(2, Math.floor(n / 5))) / 12); tone(f, t, 0.5, 'sine', 0.15, true, f * 1.5); tone(f * 2, t + 0.02, 0.3, 'triangle', 0.045, true, f * 3); tone(92, t, 0.16, 'sine', 0.2, false, 52); };
  // the jetpack, for as long as it burns
  let jetG = null;
  S.jet = (on) => {
    if (!ctx) return;
    if (!jetG) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 440; f.Q.value = 0.5; jetG = ctx.createGain(); jetG.gain.value = 0; s.connect(f); f.connect(jetG); jetG.connect(master); s.start(); }
    jetG.gain.setTargetAtTime(on ? 0.2 : 0, ctx.currentTime, on ? 0.05 : 0.22);
  };
  // high over the land the pad opens and a thin bright chord comes in
  let high = 0, shim = null;
  S.setHigh = (k) => {
    if (!ctx || Math.abs(k - high) < 0.02) return; high = k;
    if (!shim) { shim = ctx.createGain(); shim.gain.value = 0; shim.connect(master); shim.connect(fx); [659.25, 987.77, 1318.5, 1661.2].forEach((f, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = i * 6 - 9; const g = ctx.createGain(); g.gain.value = 0.25; o.connect(g); g.connect(shim); o.start(); }); }
    shim.gain.setTargetAtTime(0.045 * k, ctx.currentTime, 0.6);
  };
  S.setSwim = (b) => { if (!ctx) return; padFilter.frequency.cancelScheduledValues(ctx.currentTime); padFilter.frequency.setTargetAtTime(b ? 420 : 850, ctx.currentTime, 0.4); };
  S.setOn = (b) => { S.on = b; try { localStorage.setItem('nv.sound', b ? '1' : '0'); } catch (e) { } if (master) master.gain.setTargetAtTime(b ? 0.75 : 0, ctx.currentTime, 0.1); };
  return S;
})();
