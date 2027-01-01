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

// ---------- finer pieces: armour plates with a raised rim, gems, rays, gears
export const METAL = { glow: .04 }; // a trace of glow marks metal, see the shader in rig.js
/** A curved plate: a profile [[r, y], ...] from top to bottom, swept from a0 to a1 degrees round the upright axis (0 is ahead, 90 is outwards).
 *  o.rim: colour of the raised edge, o.rr: how thick it is, o.sides: also up both sides, o.in: colour inside, o.cols: one colour per row */
export function plate(m, prof, a0, a1, o = {}) {
  const n = o.n || 8, t = o.t || .03, D = Math.PI / 180, A = Array.from({ length: n + 1 }, (_, k) => (a0 + (a1 - a0) * k / n) * D), q = (r, y, a) => [Math.sin(a) * r, y, Math.cos(a) * r], w = o.w; m.gid++;
  const out = prof.map(p => A.map(a => m.vert(...q(p[0], p[1], a), w))), ins = prof.map(p => A.map(a => m.vert(...q(Math.max(.001, p[0] - t), p[1] - t * .3, a), w))), R = prof.length;
  for (let i = 0; i < R - 1; i++) for (let k = 0; k < n; k++) { const c = { col: o.cols && o.cols[i] }; if ((i + k) % 2) { m.tri(out[i][k], out[i + 1][k], out[i + 1][k + 1], c); m.tri(out[i][k], out[i + 1][k + 1], out[i][k + 1], c); } else { m.tri(out[i][k], out[i + 1][k], out[i][k + 1], c); m.tri(out[i][k + 1], out[i + 1][k], out[i + 1][k + 1], c); } if (o.in !== null) m.quad(ins[i][k], ins[i][k + 1], ins[i + 1][k + 1], ins[i + 1][k], { col: o.in, glow: 0 }); }
  if (o.rim) { const c = m.col, g = m.glow; m.paint(o.rim, METAL); const rr = o.rr || .022, bot = prof[R - 1], L = []; if (o.sides) for (let i = o.from || 0; i < R - 1; i++) L.push(q(prof[i][0], prof[i][1], A[0])); for (const a of A) L.push(q(bot[0] - t * .4, bot[1], a)); if (o.sides) for (let i = R - 2; i >= (o.from || 0); i--) L.push(q(prof[i][0], prof[i][1], A[n])); m.tube(L, rr, { n: 4, w, ph: .5, cap: 0 }); m.paint(c); m.glow = g; }
}
/** A cut stone in a setting, facing +Z. */
export function gem(m, r, col, set, o = {}) { if (set) { m.paint(set, { soft: .4, ...METAL }); m.at([0, 0, 0], [90, 0, 0], null, () => m.lathe([[r * 1.05, -.02], [r * 1.42, -.012], [r * 1.36, r * .34], [r * 1.02, r * .42]], { n: o.n || 6 })); } m.paint(col, { glow: o.glow ?? .92, soft: .1 }); m.at([0, 0, 0], [90, 0, 0], null, () => m.lathe([[r, r * .2], [r * .62, r * .72], [0, r * .8]], { n: o.n || 6 })); }
/** A flat ray that points along +Y, in the XY plane. */
export const ray = (m, w, len, d, o = {}) => m.extrude([[-w / 2, 0], [w / 2, 0], [w * .12, len], [-w * .12, len]], d, { inset: o.inset ?? w * .16, rim: .3, rimCol: o.rim });
/** A plain little block, for marks and ticks too small to need a bevel. */
export function bar(m, c, s) { m.gid++; const [a, b, d] = s.map(v => v / 2), V = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => [m.vert(c[0] + x * a, c[1] + y * b, c[2] + d), m.vert(c[0] + x * a, c[1] + y * b, c[2] - d)]); m.quad(V[0], V[2], V[4], V[6]); m.quad(V[1], V[7], V[5], V[3]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad(V[i * 2], V[i * 2 + 1], V[j * 2 + 1], V[j * 2]); } }
/** The outline of a star or a small sun with n points. */
export const star = (r0, r1, n) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, r = i % 2 ? r0 : r1; return [Math.sin(a) * r, Math.cos(a) * r]; });
/** The outline of a gear or a sun with n teeth. */
export const teeth = (r0, r1, n, k = .5) => Array.from({ length: n * 4 }, (_, i) => { const a = (Math.floor(i / 4) + [(1 - k) / 2 - .06, (1 - k) / 2 + .02, (1 + k) / 2 - .02, (1 + k) / 2 + .06][i % 4]) / n * Math.PI * 2, r = i % 4 === 1 || i % 4 === 2 ? r1 : r0; return [Math.sin(a) * r, Math.cos(a) * r]; });
/** A skin laid over rows of points, each row going round from ahead (0 degrees) to his left (90) and on, rows from the bottom up. o.closed: the last column joins the first · o.colf(row, column): colour */
export function cover(m, rows, o = {}) { m.gid++; const V = rows.map((R, i) => R.map(p => m.vert(...p, o.ws ? o.ws[i] : o.w))), n = rows[0].length, e = o.closed ? n : n - 1; for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < e; k++) { const j = (k + 1) % n, c = o.colf ? { col: o.colf(i, k) } : undefined, a = V[i][k], b = V[i][j], d = V[i + 1][k], f = V[i + 1][j]; if ((i + k) % 2) { m.tri(a, b, d, c); m.tri(b, f, d, c); } else { m.tri(a, b, f, c); m.tri(a, f, d, c); } } return V; }
/** A flat face from its corners in any order round, turned so that it looks towards d. */
export function facing(m, P, d, o) { const u = [0, 1, 2].map(i => P[1][i] - P[0][i]), v = [0, 1, 2].map(i => P[2][i] - P[0][i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0) P = [...P].reverse(); const I = P.map(p => m.vert(...p)); for (let i = 1; i < I.length - 1; i++) m.tri(I[0], I[i], I[i + 1], o); }
