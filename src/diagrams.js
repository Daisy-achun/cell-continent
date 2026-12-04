// "一图看懂": small drawings for the cards, made of code (SVG), in the colours of the clay they explain.
// A diagram is a list of steps, read downwards: [drawing (110 x 70), heading, one or two sentences].
const TEAL = '#3fb6a8', TEAL_D = '#2a8a7f', LINE = '#fff6de', LINE_D = '#b89a63';
const svg = (inner) => `<svg viewBox="0 0 110 70" aria-hidden="true">${inner}</svg>`;
// a thread of clay: a dark line with a lighter one on top of it
const thread = (d, w = 3.2) => `<path d="${d}" fill="none" stroke="${LINE_D}" stroke-width="${w + 2}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${LINE}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const bead = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${TEAL}" stroke="${TEAL_D}" stroke-width="1.6"/><circle cx="${x - r * 0.32}" cy="${y - r * 0.36}" r="${r * 0.28}" fill="#fff" opacity=".35"/>`;
const f1 = (v) => v.toFixed(1);

function helix() {            // two strands crossing, with the rungs between them
  const wave = (s) => { let d = ''; for (let x = 6; x <= 104; x += 2) d += `${x === 6 ? 'M' : 'L'}${x} ${f1(35 + s * 17 * Math.sin((x - 6) * 0.128))}`; return d; };
  let rungs = ''; for (let x = 12; x <= 100; x += 7) { const y = 17 * Math.sin((x - 6) * 0.128); if (Math.abs(y) > 5) rungs += `<path d="M${x} ${f1(35 - y * 0.82)}V${f1(35 + y * 0.82)}" stroke="${LINE_D}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`; }
  return svg(rungs + thread(wave(-1), 2.8) + thread(wave(1), 2.8));
}
function nucleosomes() {      // three spools on a thread, two turns of it round each
  const xs = [21, 55, 89], r = 14.5; let s = thread(`M2 ${35 + 3}Q11 30 ${xs[0] - r} 35M${xs[0] + r} 35Q${(xs[0] + xs[1]) / 2} 43 ${xs[1] - r} 35M${xs[1] + r} 35Q${(xs[1] + xs[2]) / 2} 27 ${xs[2] - r} 35M${xs[2] + r} 35Q104 39 108 33`, 2.6);
  for (const x of xs) s += bead(x, 35, r) + thread(`M${x - r} ${35 - 3}Q${x} ${35 + 4} ${x + r} ${35 - 5}`, 2.4) + thread(`M${x - r} ${35 + 5}Q${x} ${35 + 12} ${x + r} ${35 + 3}`, 2.4);
  return svg(s);
}
function fibre() {            // the string of spools wound into a spring: shorter, and several times as thick
  const at = (t) => [12 + t * 86 + 8 * Math.sin(t * 37.7), 35 - 15 * Math.cos(t * 37.7), Math.cos(t * 37.7 + 1.57)];   // six turns
  let d = ''; for (let i = 0; i <= 240; i++) { const p = at(i / 240); d += `${i ? 'L' : 'M'}${f1(p[0])} ${f1(p[1])}`; }
  const pts = []; for (let i = 0; i <= 54; i++) pts.push(at(i / 54));
  let s = `<rect x="5" y="14" width="100" height="42" rx="21" fill="${TEAL}" opacity=".16"/>`;
  for (const p of pts.filter((p) => p[2] < 0)) s += bead(f1(p[0]), f1(p[1]), 4.4);
  s += thread(d, 1.3);
  for (const p of pts.filter((p) => p[2] >= 0)) s += bead(f1(p[0]), f1(p[1]), 5.2);
  return svg(s);
}
function chromosome() {       // wound as tight as it goes: the X seen under a light microscope, two copies joined at one point
  const arm = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${TEAL_D}" stroke-width="17" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${TEAL}" stroke-width="13.8" stroke-linecap="round"/>`;
  let s = arm(38, 12, 55, 35) + arm(55, 35, 36, 60) + arm(72, 12, 55, 35) + arm(55, 35, 74, 60);
  for (const [x, y] of [[41, 17], [69, 17], [40, 55], [70, 55], [47, 26], [63, 26], [47, 46], [63, 46]]) s += `<circle cx="${x}" cy="${y}" r="2.2" fill="#fff" opacity=".3"/>`;
  return svg(s + `<circle cx="55" cy="35" r="5.4" fill="${TEAL_D}"/>`);
}

export const DIAGRAMS = {
  chromatin: { title: '两米长的线，怎么收进细胞核', steps: [
    [helix(), 'DNA 双螺旋', '一条极细的长链，直径只有 2 纳米。'],
    [nucleosomes(), '绕上“线轴”', 'DNA 在一小团组蛋白上绕将近两圈，成为一颗核小体。一串核小体，就是你脚边的珠子绳。'],
    [fibre(), '再盘，再折', '珠串继续盘绕、折叠，越收越粗，越收越短。平时的染色质大致是这个样子。'],
    [chromosome(), '染色体', '细胞分裂时收得最紧，粗到用光学显微镜就能看见。这时候，它改名叫染色体。'],
  ] },
};
