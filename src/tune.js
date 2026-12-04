// Every number that decides how the game feels or looks, in one place (after cold-smoke's 07c_feel.js).
// Any of them can be changed from the address bar to compare two versions on the same phone: ?t.grav=4.5&t.jump=8
// The look numbers are explained in docs/LOOK.md: change the document first, then the number.
export const T = {
  // ---- feel: a small world with about a third of Earth's pull
  grav: 6.2,          // m/s² downward while walking
  jump: 7.4,          // take-off speed of a jump (about 4.4 m high, 2.4 s in the air)
  stepUp: 3.4,        // the small hop over something low in the way
  walk: 6.2, sprint: 11,
  fallMax: 16,        // fastest fall
  airCtl: 3.2, groundCtl: 10,   // how quickly the hero answers the stick, in the air and on the ground
  jetSpeed: 7.5, jetSprint: 13, jetCtl: 2.6, jetSink: 0.35,
  jetDelay: 0.28, jetUp: 10.5, jetThrust: 15,   // jump held in the air: seconds before the pack lights, fastest climb (m/s), push (m/s²)
  // ---- the soft folds of the ER (moment 3)
  bounce: 3.0, bounceMin: 7.8, bounceMax: 13,   // off a rim: speed added to the speed of the fall, the least and the most (m/s)
  wallKick: 4.6, wallOut: 4.4,                  // off the side of a fold: upward speed added, least speed away from it
  ceiling: 70,
  // ---- camera
  fov: 52, camDist: 8.5, camPitch: 0.26, camMin: 4, camMax: 34,
  lookSens: 0.0055,
  // ---- the landing (moment 1): seconds
  diveT: 5.6,         // from the nebula down to the retro burn
  brakeT: 2.8,        // retro burn to touchdown
  settleT: 2.2,       // touchdown to the controls being handed over (the first 0.95 s the lens stays low: dust, squash, wave)
  diveFov: 68,
  // ---- look (docs/LOOK.md)
  exposure: 1.0,
  sunI: 2.5, sunElev: 0.94, sunAz: -0.73,     // key light: elevation and azimuth in radians (from +z toward +x)
  hemiI: 0.42, envI: 0.34, fillI: 0.55,
  sat: 1.12, contrast: 0.10, vignette: 0.26,
  blurPlay: 0.0045, blurTitle: 0.006,
  // ---- under the dome of the nucleus (moment 2): what is left of each light, and what the lens does
  inHemi: 0.85, inFill: 0.6, inEnv: 0.75, inVig: 0.14,
  inFov: 9, inDist: 0.68, inPitch: 0.36, inLift: 0.25,   // wider, closer, lower (the lens ends up below the helmet, looking up)
  beam: 0.11,         // brightness of the beams of light through the pores
  // ---- high over the land (moment 3): between hi0 and hi1 metres up the lens falls back (by hiDist times its distance), tips down, opens wider
  hi0: 9, hi1: 46, hiDist: 0.95, hiPitch: 0.1, hiFov: 6,
};
try {
  for (const [k, v] of new URLSearchParams(location.search)) if (k.startsWith('t.') && k.slice(2) in T && isFinite(+v)) T[k.slice(2)] = +v;
} catch (e) { }
