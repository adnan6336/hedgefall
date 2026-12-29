// Pieces every hero shares: the humanoid skeleton, a gripping hand, and the common clips.
import { clip } from '../rig.js';

// o: hips, spine, chest, neck, head = [y,z]; sh, el, wr, th, kn, an = left-side joints; wpn = [side,[x,y,z]]
export function human(o, extra = []) {
  const m = p => [-p[0], p[1], p[2]], j = v => [0, v[0], v[1] || 0], B = [['root', null, [0, 0, 0]], ['hips', 'root', j(o.hips)], ['spine', 'hips', j(o.spine)], ['chest', 'spine', j(o.chest)], ['neck', 'chest', j(o.neck)], ['head', 'neck', j(o.head)]];
  for (const [s, f] of [['L', p => p], ['R', m]]) B.push(['ua' + s, 'chest', f(o.sh)], ['fa' + s, 'ua' + s, f(o.el)], ['hand' + s, 'fa' + s, f(o.wr)], ['th' + s, 'hips', f(o.th)], ['sh' + s, 'th' + s, f(o.kn)], ['foot' + s, 'sh' + s, f(o.an)]);
  if (o.wpn) { const s = o.wpn; B.push(['wpn', 'hand' + s, s === 'L' ? o.wr : m(o.wr)]); }
  for (const e of extra) { if (e[1] && e[1].endsWith('*') || e[0].endsWith('*')) for (const [s, f] of [['L', p => p], ['R', m]]) B.push([e[0].replace('*', s), e[1].replace('*', s), f(e[2])]); else B.push(e); }
  return B;
}
export const chain = (names, parent, pts) => names.map((n, i) => [n, i ? names[i - 1] : parent, pts[i]]);

// a fist curled round a rod that runs along Z (left hand; mirror() makes the right one)
export function fist(m, at, s, col, o = {}) {
  const [x, y, z] = at, n = o.fingers || 4, fw = .2 * s / n; m.on('hand_');
  m.paint(col, { soft: o.soft ?? .5 }); m.box([x + .035 * s, y - .005 * s, z], [.1 * s, .2 * s, .23 * s], { b: .035 * s });
  for (let i = 0; i < n; i++) { const fz = z + (i - (n - 1) / 2) * .225 * s / n; m.tube([[x + .045 * s, y - .06 * s, fz], [x + .02 * s, y - .125 * s, fz], [x - .055 * s, y - .12 * s, fz], [x - .085 * s, y - .05 * s, fz], [x - .055 * s, y - .01 * s, fz]], [fw * .55, fw * .62, fw * .6, fw * .55, fw * .4], { n: 5, cap: [0, fw * .2], sq: 2.6 }); }
  m.tube([[x + .02 * s, y + .06 * s, z + .1 * s], [x - .02 * s, y + .02 * s, z + .15 * s], [x - .075 * s, y - .02 * s, z + .12 * s]], [.038 * s, .042 * s, .03 * s], { n: 5, cap: [0, .02 * s] });
}
// limb helper: rings from joint to joint with blended weights at the bend
export function limb(m, a, b, c, ra, rb, rc, wa, wb, o = {}) {
  const L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], X = { [wa]: .5, [wb]: .5 }, k = o.k || 1, col = o.col, col2 = o.col2 || col;
  m.loft([
    { p: L(a, b, o.s0 ?? -.12), r: ra.map ? ra : [ra, ra], w: wa, col }, { p: L(a, b, .35), r: o.r1 || rb, w: wa, col: o.stripe || col }, { p: L(a, b, .8), r: rb, w: { [wa]: .85, [wb]: .15 }, col }, { p: b, r: o.rj || (rb.map ? rb : rb * 1.02), w: X, col: col2 },
    { p: L(b, c, .2), r: rb, w: { [wa]: .15, [wb]: .85 }, col: col2 }, { p: L(b, c, .62), r: o.r2 || rc, w: wb, col: col2 }, { p: L(b, c, o.s1 ?? 1), r: rc, w: wb, col: col2 }], { n: o.n || 8, sq: o.sq || 2.2, cap: [o.round || 0, 0], ph: .5 });
}
export const arc = (r, a0, a1, n, f) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return f ? f(Math.cos(a) * r, Math.sin(a) * r, i) : [Math.cos(a) * r, Math.sin(a) * r]; });

// clips shared by everyone; heroes pass their own arm poses so nobody moves alike
export function common(o) {
  const { L, R, down = .7, wob = 1 } = o;
  return {
    stun: clip(1.1, [[0, { cr: [14, 8 * wob, 6], dr: [16, 14, 12], sr: [6, 0, 0], hp: [0, -.06, 0], lp: L, rp: R }], [.55, { cr: [14, -8 * wob, -6], dr: [16, -14, -12], sr: [6, 0, 0], hp: [0, -.09, 0], lp: [L[0], L[1] - .03, L[2]], rp: [R[0], R[1] - .03, R[2]] }], [1.1, { cr: [14, 8 * wob, 6], dr: [16, 14, 12], sr: [6, 0, 0], hp: [0, -.06, 0], lp: L, rp: R }]], { loop: true, in: .1 }),
    pull: clip(.4, [[0, { cr: [-26, 0, 0], sr: [-14, 0, 0], dr: [18, 0, 0], hp: [0, .06, -.05], lp: [L[0] + .15, L[1] + .55, L[2] + .3], rp: [R[0] - .15, R[1] + .5, R[2] + .3], fl: [0, .12, .25], fr: [0, .2, .12] }], [.4, { cr: [-22, 6, 0], sr: [-12, 0, 0], dr: [14, 6, 0], hp: [0, .1, -.05], lp: [L[0] + .15, L[1] + .6, L[2] + .25], rp: [R[0] - .15, R[1] + .45, R[2] + .32], fl: [0, .18, .2], fr: [0, .12, .2] }]], { loop: true, in: .06, legs: 0 }),
    death: clip(1.15, [[0, {}], [.16, { hp: [0, .06, -.12], hr: [-14, 0, 0], cr: [-16, 10, 0], dr: [-18, 0, 8], lp: [L[0] + .2, L[1] + .45, L[2] + .2], rp: [R[0] - .2, R[1] + .5, R[2] + .1], fl: [0, .02, .1], fr: [0, .1, .14] }, 'o'], [.52, { hp: [0, -down * .72, -.45], hr: [-62, 0, 0], cr: [-8, 6, 0], dr: [16, 0, 4], lp: [L[0] + .34, L[1] + .35, L[2] - .1], rp: [R[0] - .3, R[1] + .4, R[2] - .1], fl: [.06, .16, .42], fr: [-.04, .3, .5], tl: [-50, 0, 0], tr: [-60, 0, 0] }, 'i'], [.64, { hp: [0, -down * .93, -.52], hr: [-84, 0, 0], cr: [4, 0, 0], dr: [-10, 10, 0], lp: [L[0] + .4, L[1] + .3, L[2] - .22], rp: [R[0] - .36, R[1] + .3, R[2] - .22], fl: [.1, .05, .5], fr: [-.08, .1, .46], tl: [-70, 10, 0], tr: [-70, 10, 0] }, 'o'], [.78, { hp: [0, -down * .88, -.52], hr: [-81, 0, 0], cr: [-3, 0, 0], dr: [4, 16, 0], fl: [.1, .09, .5], fr: [-.08, .06, .46] }], [1.15, { hp: [0, -down * .93, -.52], hr: [-86, 0, 0], cr: [2, 0, 0], dr: [-4, 24, 0], lp: [L[0] + .42, L[1] + .26, L[2] - .25], rp: [R[0] - .38, R[1] + .24, R[2] - .25], fl: [.12, .02, .5], fr: [-.1, .02, .46], tl: [-72, 16, 0], tr: [-72, 16, 0] }]], { hold: true, legs: 0, in: .05 }),
  };
}
