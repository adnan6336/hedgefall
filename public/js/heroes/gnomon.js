// GNOMON — a warrior of time. Blue and gold armour over bare arms, an empty helmet with a golden crest, an hourglass on his
// chest, the sign for "without end" on his back, and a hammer that is never without lightning.
import { Model } from '../mesh.js';
import { clip } from '../rig.js';
import { human, chain, fist, common, plate, cover, facing, METAL } from './kit.js';

const BLUE = 0x1736d6, HI = 0x3763f6, LO = 0x0e2290, DEEP = 0x0b1a6a, GOLD = 0xf4c044, GOLD2 = 0xc08a28, SKIN = 0xeeb28a, SKIN1 = 0xfccba2, SKIN2 = 0xd0906a, NAVY = 0x25285f, NAVY2 = 0x30357e, NAVY3 = 0x1c1c4e, TEAL = 0x54ecee, TEAL2 = 0xc4ffff, STEEL = 0x2c5fb4, STEEL2 = 0x4c84d6, STEEL3 = 0x1c3f86, VOID = 0x04050b;
const S = [.36, 1.79, 0], E = [.53, 1.43, -.03], R = [.60, 1.08, .05], T = [.155, 1.12, 0], K = [.19, .64, .03], A = [.215, .16, -.02], HAND = [.60, 1.045, .05], HEAD = 1.27;
const bones = human({ hips: [1.16], spine: [1.34], chest: [1.56], neck: [1.90], head: [1.97, .02], sh: S, el: E, wr: R, th: T, kn: K, an: A, wpn: 'R' }, [...chain(['tf1', 'tf2'], 'hips', [[0, 1.16, .21], [0, .97, .235]]), ...chain(['tb1', 'tb2'], 'hips', [[0, 1.16, -.20], [0, .96, -.225]])]);
const D = Math.PI / 180, mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), metal = (m, c, soft = .35) => m.paint(c, { soft, ...METAL });
/** A point on a rounded box seen from above: a in degrees, 0 is ahead, 90 his left. */
const round = (a, rx, rz, y, q = 2.7, z = 0) => { const s = Math.sin(a * D), c = Math.cos(a * D), e = 2 / q; return [Math.sign(s) * Math.abs(s) ** e * rx, y, z + Math.sign(c) * Math.abs(c) ** e * rz]; };
const turn = n => Array.from({ length: n }, (_, k) => k * 360 / n), loop = L => [...L, L[0], L[1]];
/** A bright stone in a golden setting, both cut like a kite, facing +Z. */
const kite = (m, w, up, dn, o = {}) => { metal(m, GOLD, .15); m.extrude([[0, -dn], [w, 0], [0, up], [-w, 0]], o.d || .05, { inset: w * .22, rim: .35, rimCol: GOLD2 }); m.paint(TEAL, { glow: .85, soft: .1 }); m.extrude([[0, -dn * .62], [w * .6, 0], [0, up * .62], [-w * .6, 0]], (o.d || .05) + .03, { inset: w * .2, rim: .4, rimCol: TEAL }); m.paint(TEAL2, { glow: .95, soft: .1 }); m.extrude([[0, -dn * .2], [w * .22, up * .12], [0, up * .4], [-w * .22, up * .12]], (o.d || .05) + .038); };

function torso(m) {
  const half = { spine: .5, chest: .5 }, low = { hips: .5, spine: .5 };
  // ---- bare waist: a soft trunk with the muscles laid on
  m.paint(SKIN, { soft: .55 }); cover(m, [[.205, .150, 1.20], [.200, .148, 1.32], [.218, .158, 1.44], [.250, .176, 1.56], [.262, .184, 1.70]].map(([x, z, y]) => turn(14).map(a => round(a, x, z, y, 2.5))), { closed: true, ws: [low, low, 'spine', half, 'chest'], colf: (i, k) => k > 2 && k < 5 || k > 8 && k < 11 ? SKIN2 : SKIN });
  m.mirror(() => {
    m.paint(SKIN1, { soft: .3 }); for (const [y, w, h, z, b] of [[1.560, .126, .104, .146, half], [1.462, .122, .096, .138, 'spine'], [1.370, .114, .092, .129, { hips: .2, spine: .8 }]]) { m.on(b); m.at([w * .5 - .003, y, z], [0, 7, 0], null, () => m.box([0, 0, 0], [w, h, .056], { b: .017, edge: SKIN2 })); }
    m.paint(SKIN, { soft: .45 }); m.on('spine'); m.at([.168, 1.44, .070], [0, 58, -6], null, () => m.box([0, 0, 0], [.13, .27, .05], { b: .022, edge: SKIN2 }));
    m.on('spine').paint(SKIN1, { soft: .4 }); m.at([.058, 1.45, -.138], [0, 180, 0], null, () => m.box([0, 0, 0], [.082, .30, .045], { b: .02, edge: SKIN2 })); m.at([.150, 1.48, -.105], [0, 132, 0], null, () => m.box([0, 0, 0], [.10, .22, .045], { b: .02, edge: SKIN2 }));
  });
  // ---- neck and the slope to the shoulders
  m.paint(SKIN, { soft: .6 }); m.loft([{ p: [0, 1.83, -.01], r: [.17, .125], w: 'chest' }, { p: [0, 1.89, -.005], r: [.118, .108], w: 'chest' }, { p: [0, 1.95, .005], r: [.088, .092], w: 'neck' }, { p: [0, 2.05, .02], r: [.086, .092], w: 'head' }], { n: 10, cap: null });

  // ---- the breastplate: short, arched at the bottom, cut deep at the neck
  m.on('chest').paint(BLUE, { soft: .3 }); const edge = a => 1.598 + .042 * Math.max(-.75, Math.cos(2 * a * D)), neck = a => 1.935 - .062 * Math.max(0, Math.cos(a * D)) ** 3, A16 = turn(16);
  cover(m, [A16.map(a => round(a, .235, .165, edge(a) + .02)), A16.map(a => round(a, .276, .200, edge(a))), A16.map(a => round(a, .322, .240, 1.695)), A16.map(a => round(a, .346, .258, 1.765)), A16.map(a => round(a, .338, .238, 1.835)), A16.map(a => round(a, .255, .192, 1.897)), A16.map(a => round(a, .140, .128, neck(a), 2.2))], { closed: true, colf: (i, k) => i === 0 ? DEEP : i === 1 ? LO : i === 4 || i === 5 ? HI : k === 4 || k === 12 || k === 3 || k === 11 ? LO : BLUE });
  metal(m, GOLD, .25); m.tube(loop(turn(16).map(a => round(a, .284, .207, edge(a)))), .025, { n: 5, cap: null, ph: .5, ref: [0, 1, 0] }); m.tube(loop(turn(14).map(a => round(a, .150, .137, neck(a) + .004, 2.2))), .021, { n: 5, cap: null, ph: .5, ref: [0, 1, 0] });
  m.mirror(() => {
    m.on('chest').paint(BLUE, { soft: .12 }); m.at([.172, 1.755, .238], [-7, 21, 0], null, () => { m.extrude([[-.10, -.075], [-.02, -.115], [.105, -.065], [.135, .045], [.085, .095], [-.10, .085]], .075, { inset: .032, rim: .2, rimCol: HI }); metal(m, GOLD, .2); for (const [x, y, w] of [[.030, .022, .115], [.022, -.032, .082]]) m.at([x, y, .040], [0, 0, 25], null, () => m.box([0, 0, 0], [w, .026, .024], { b: .007 })); });
    m.paint(LO, { soft: .2 }); m.at([.215, 1.74, -.212], [5, 158, 0], null, () => m.extrude([[-.10, -.09], [.09, -.10], [.12, .04], [.06, .11], [-.10, .10]], .06, { inset: .03, rim: .2, rimCol: BLUE })); // shoulder blade
  });
  // the hourglass
  m.at([0, 1.748, .272], [-5, 0, 0], null, () => {
    metal(m, GOLD, .15); m.extrude([[-.092, -.108], [.092, -.108], [.092, -.078], [.060, 0], [.092, .078], [.092, .108], [-.092, .108], [-.092, .078], [-.060, 0], [-.092, -.078]], .062, { inset: .014, rim: .3, rimCol: GOLD2 });
    m.paint(TEAL, { glow: .85, soft: .1 }); m.extrude([[-.064, -.082], [.064, -.082], [.060, -.062], [.016, 0], [-.016, 0], [-.060, -.062]], .084); m.extrude([[-.016, 0], [.016, 0], [.060, .062], [.064, .082], [-.064, .082], [-.060, .062]], .084); m.paint(TEAL2, { glow: .95, soft: .1 }); m.extrude([[-.050, -.070], [.030, -.070], [0, -.024]], .092); m.extrude([[-.030, .052], [0, .010], [.030, .052]], .092);
  });
  // the sign for "without end": one line that crosses itself
  const eight = (k, z) => Array.from({ length: 30 }, (_, i) => { const t = (i / 28) * Math.PI * 2, q = 1 / (1 + Math.sin(t) ** 2); return [Math.cos(t) * q * .168 * k, 1.765 + Math.sin(t) * Math.cos(t) * q * .205 * k, z + Math.abs(Math.cos(t) * q) * .016]; });
  metal(m, GOLD, .4); m.tube(eight(1, -.268), .031, { n: 6, cap: null, ref: [0, 0, 1] }); m.paint(TEAL, { glow: .85, soft: .5 }); m.tube(eight(1, -.285), .0185, { n: 5, cap: null, ref: [0, 0, 1] });
}

function helmet(m) {
  const X = .178, Z = .212, P = (a, k, y) => [Math.sin(a * D) * X * k, y, Math.cos(a * D) * Z * k], at = (x, k = 1) => Z * Math.sqrt(Math.max(.02, 1 - (x / X) ** 2)) * k, ang = p => Math.atan2(p[0] / X, p[2] / Z) / D;
  const rim = [[0, .242, 1], [.055, .284, 1], [.118, .295, 1], [.152, .262, 1], [.153, .205, 1], [.120, .158, 1], [.112, .095, .99], [.094, .022, .97], [0, -.022, .97]].map(([x, y, k]) => [x, y, at(x, k)]);
  m.on('head'); m.at([0, 1.948, .02], null, .95, () => {
    m.paint(VOID, { glow: 1, soft: 1 }); m.loft([{ p: [0, -.012, .035], r: [.05, .09] }, { p: [0, .04, .02], r: [.115, .165] }, { p: [0, .16, .015], r: [.150, .182] }, { p: [0, .28, .01], r: [.150, .180] }, { p: [0, .33, 0], r: [.08, .1] }], { n: 12, cap: 0 }); // nobody inside
    // dome
    const cols = [0, 18, 41.5, 58.6, 79, 100, 120, 140, 160, 180, 200, 220, 240, 260, 281, 301.4, 318.5, 342], brow = a => { const q = a > 180 ? 360 - a : a; return q < 10 ? .242 : q < 30 ? .284 : q < 50 ? .295 : .262; };
    m.paint(BLUE, { soft: .35 }); cover(m, [cols.map(a => P(a, 1, brow(a))), cols.map(a => P(a, .985, .325)), cols.map(a => P(a, .88, .375)), cols.map(a => P(a, .66, .414)), cols.map(a => P(a, .34, .438)), cols.map(a => P(a, .01, .444))], { closed: true, colf: (i, k) => i > 1 ? HI : (k >> 1) % 2 ? BLUE : 0x2346ea });
    // neck guard, and a cheek on each side
    const back = [100, 120, 140, 160, 180, 200, 220, 240, 260], dip = a => .028 * Math.max(0, -Math.cos(a * D)); m.paint(LO, { soft: .3 }); cover(m, [back.map(a => P(a, 1.10, .052 - dip(a))), back.map(a => P(a, 1.02, .115 - dip(a) * .6)), back.map(a => P(a, 1, .19)), back.map(a => P(a, 1, .262))], { colf: i => i ? BLUE : LO });
    m.mirror(() => { const row = (p, y) => { const a = ang(p); return [0, .34, .67, 1].map(u => { const q = P(a + (100 - a) * u, 1 + .03 * Math.sin(u * 3.14), p[1] + (y - p[1]) * u); return u ? q : p; }); }; m.paint(BLUE, { soft: .2 }); cover(m, [row(rim[7], .052), row(rim[6], .100), row(rim[5], .150), row(rim[4], .205), row(rim[3], .262)], { colf: (i, k) => i < 2 ? k ? LO : BLUE : i === 2 ? HI : BLUE }); });
    // gold: round the face, and a band to the back of the head
    metal(m, GOLD, .2); const L = [...rim, ...rim.slice(1, -1).reverse().map(p => [-p[0], p[1], p[2]])].map(p => [p[0] * 1.02, p[1], p[2] * 1.02 + .004]); m.tube(loop(L), .0215, { n: 5, cap: null, ph: .5, ref: [0, 0, 1] });
    m.tube([62, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 298].map(a => P(a, 1.03, .262 - .020 * Math.max(0, -Math.cos(a * D)))), .016, { n: 5, cap: 0, ref: [0, 1, 0] }); m.mirror(() => m.at([.166, .225, .095], [0, 60, 0], null, () => m.box([0, 0, 0], [.055, .085, .03], { b: .01 })));
    m.at([0, .318, .212], [-20, 0, 0], null, () => kite(m, .052, .112, .088));
    // the crest: seven folded blades that fan out from the brow to the nape
    const C = [0, .205, -.012], dir = t => [0, Math.cos(t * D), -Math.sin(t * D)], B = [[-36, .42, .035], [-18, .525, .075], [4, .545, .115], [27, .525, .130], [50, .490, .120], [73, .450, .095], [97, .395, .062], [126, .285, .015]], inn = t => t < 60 ? .200 : .190, pt = (t, r, x) => { const d = dir(t); return [x, C[1] + d[1] * r, C[2] + d[2] * r]; };
    for (let i = 0; i < B.length - 1; i++) { const [t0, r0, w0] = B[i], [t1, r1, w1] = B[i + 1], e = t1 + 4, R0 = r0 * 1.05, R1 = r1 * .95, W0 = w0 * 1.1, W1 = w1 * .74, a = .046, b = .030, lit = { col: 0xffd468 }, mid = { col: i % 2 ? GOLD : 0xe9b23a }, dark = { col: GOLD2 }; metal(m, GOLD, .08);
      for (const s of [1, -1]) { facing(m, [pt(t0, inn(t0), s * a), pt(e, inn(t1), s * b), pt(e, R1 * .84, s * W1), pt(t0, R0 * .84, s * W0)], [s, -.3 * dir(t0)[1], 0], mid); facing(m, [pt(t0, R0 * .84, s * W0), pt(e, R1 * .84, s * W1), pt(e, R1, 0), pt(t0, R0, 0)], [s * .5, dir((t0 + t1) / 2)[1], dir((t0 + t1) / 2)[2]], lit); }
      const face = (t, r, w, q, n, o) => facing(m, [pt(t, inn(t), q), pt(t, r * .84, w), pt(t, r, 0), pt(t, r * .84, -w), pt(t, inn(t), -q)], dir(n), o); face(t0, R0, W0, a, t0 - 90, mid); face(e, R1, W1, b, t1 + 90, dark); }
  });
}

function arms(m) {
  m.mirror(() => {
    // bare, strong arms
    const u = t => mix(S, E, t), f = t => mix(E, R, t); m.paint(SKIN, { soft: .5 });
    m.loft([{ p: u(-.05), r: [.100, .108], w: 'ua_' }, { p: u(.30), r: [.116, .124], w: 'ua_', col: SKIN1 }, { p: u(.58), r: [.117, .126], w: 'ua_', col: SKIN }, { p: u(.84), r: [.090, .094], w: { ua_: .85, fa_: .15 }, col: SKIN2 }, { p: E, r: [.088, .092], w: { ua_: .5, fa_: .5 }, col: SKIN }, { p: f(.16), r: [.106, .108], w: { ua_: .12, fa_: .88 }, col: SKIN1 }, { p: f(.42), r: [.100, .104], w: 'fa_' }, { p: f(1), r: [.064, .070], w: 'fa_', col: SKIN }], { n: 9, sq: 2.3, cap: 0, ph: .5 });
    m.on('ua_').paint(SKIN1, { soft: .4 }); m.at(mix(u(.44), [0, 0, 1], 0).map((v, i) => v + [.012, 0, .075][i]), [-6, 8, 23], null, () => m.box([0, 0, 0], [.125, .185, .09], { b: .036, edge: SKIN })); // biceps
    // shoulder: a cap over a second plate, both with a broad golden edge
    m.skin = { chest: .3, ua_: .7 }; m.at([.398, 1.795, -.002], [3, 0, -22], [.93, .95, 1.03], () => {
      m.paint(BLUE, { soft: .2 }); plate(m, [[.145, -.02], [.194, -.085], [.202, -.158]], -180, 180, { n: 9, t: .04, rim: GOLD, rr: .020, cols: [DEEP, BLUE], in: DEEP });
      m.paint(HI, { soft: .14 }); plate(m, [[.001, .150], [.105, .132], [.186, .066], [.226, -.030], [.230, -.070]], -180, 180, { n: 9, t: .04, rim: GOLD, rr: .027, cols: [HI, HI, BLUE, LO], in: null });
      m.at([.210, .018, 0], [0, 90, 0], null, () => m.at([0, 0, 0], [-27, 0, 0], null, () => kite(m, .056, .074, .074, { d: .045 })));
    });
    // bracer: wide at the elbow, narrow at the wrist
    m.on('fa_').paint(BLUE, { soft: .16 }); m.loft([{ p: f(.27), r: [.108, .112], col: DEEP }, { p: f(.30), r: [.137, .143], col: BLUE }, { p: f(.62), r: [.112, .118], col: BLUE }, { p: f(.94), r: [.086, .094], col: LO }, { p: f(.97), r: [.066, .072] }], { n: 8, sq: 2.5, cap: null, ph: .5, colf: (i, k) => i === 0 || i === 3 ? DEEP : k % 4 === 1 ? HI : k % 2 ? BLUE : LO });
    metal(m, GOLD, .25); const band = (a, b, r) => m.loft([{ p: f(a), r: r * .86 }, { p: f(a + .01), r: [r, r * 1.05] }, { p: f(b - .01), r: [r, r * 1.05] }, { p: f(b), r: r * .86 }], { n: 8, sq: 2.5, cap: null, ph: .5 }); band(.25, .37, .152); band(.88, .98, .102);
    m.at(f(.60).map((v, i) => v + [.108, .018, 0][i]), [0, 90, 0], null, () => m.at([0, 0, 0], [9, 0, 0], null, () => kite(m, .050, .078, .078, { d: .042 })));
    fist(m, HAND, .98, SKIN, { fingers: 4, soft: .4 }); if (m.S === 'L') { m.on('hand_').paint(SKIN2, { soft: .4 }); m.ico([.592, .985, .05], [.038, .038, .09], 0); }
  });
}

function hips(m) {
  m.on('hips').paint(NAVY, { soft: .45 }); m.loft([{ p: [0, 1.02, 0], r: [.13, .13] }, { p: [0, 1.08, 0], r: [.215, .175] }, { p: [0, 1.20, 0], r: [.228, .176] }, { p: [0, 1.31, 0], r: [.214, .164] }, { p: [0, 1.318, 0], r: [.196, .148] }], { n: 12, sq: 2.5, cap: 0 });
  metal(m, GOLD, .25); m.loft([{ p: [0, 1.184, 0], r: [.222, .172] }, { p: [0, 1.190, 0], r: [.252, .202] }, { p: [0, 1.252, 0], r: [.248, .198] }, { p: [0, 1.258, 0], r: [.218, .168] }], { n: 12, sq: 2.5, cap: null });
  const hex = (r, k = 1) => Array.from({ length: 6 }, (_, i) => [Math.cos(i * 60 * D) * r * k, Math.sin(i * 60 * D) * r]); m.at([0, 1.222, .208], [-3, 0, 0], null, () => { metal(m, GOLD, .15); m.extrude(hex(.086), .062, { inset: .016, rim: .3, rimCol: GOLD2 }); m.paint(BLUE, { soft: .1 }); m.extrude(hex(.054), .078, { inset: .012, rim: .4, rimCol: HI }); });
  m.at([0, 1.235, -.196], [3, 180, 0], null, () => { metal(m, GOLD, .15); m.extrude([[-.125, -.055], [.125, -.055], [.092, .075], [-.092, .075]], .045, { inset: .012, rim: .3, rimCol: GOLD2 }); m.paint(BLUE, { soft: .1 }); m.extrude([[-.092, -.040], [.092, -.040], [.070, .052], [-.070, .052]], .060, { inset: .012, rim: .4, rimCol: HI }); });
  m.mirror(() => { m.skin = { hips: .6, th_: .4 }; m.paint(BLUE, { soft: .18 }); m.at([.012, 0, 0], null, [1, 1, .84], () => plate(m, [[.236, 1.192], [.290, 1.085], [.322, .965]], 34, 146, { n: 6, t: .035, rim: GOLD, rr: .021, sides: 1, cols: [HI, BLUE], in: DEEP })); });
  for (const [a, b, z, dz, w] of [['tf1', 'tf2', .215, .045, .100], ['tb1', 'tb2', -.200, -.045, .118]]) { // cloth in front and behind
    const sh = [[1, -1], [1, 1], [-1, 1], [-1, -1]].reverse(), W = y => y > 1.12 ? 'hips' : y > 1.0 ? a : y > .92 ? { [a]: .5, [b]: .5 } : b, Y = [[1.19, 0, 1], [1.08, .5, 1.08], [.96, 1, 1.18], [.85, 1.15, 1.28], [.765, 1.2, 1.36]];
    m.paint(NAVY, { soft: .4 }); m.loft(Y.map(([y, k, q]) => ({ p: [0, y, z + dz * k], r: [w * q, .012], w: W(y), col: NAVY2 })), { shape: sh, cap: 0, straight: true });
    metal(m, GOLD, .25); const e = Y.map(([y, k, q]) => [w * q, y, z + dz * k]), ws = Y.map(q => W(q[0])); m.mirror(() => m.tube(e, .017, { n: 4, ws, ph: .5 })); const q = e[4]; m.tube([[-q[0] - .012, q[1], q[2]], [0, q[1] - .004, q[2]], [q[0] + .012, q[1], q[2]]], .021, { n: 4, w: b, ph: .5, cap: .004 });
  }
}

function legs(m) {
  m.mirror(() => {
    const u = t => mix(T, K, t), f = t => mix(K, A, t), y = v => f((K[1] - v) / (K[1] - A[1])); m.paint(NAVY, { soft: .45 });
    m.loft([{ p: u(-.10), r: [.112, .135], w: { hips: .4, th_: .6 } }, { p: u(.22), r: [.140, .152], w: 'th_', col: NAVY2 }, { p: u(.55), r: [.126, .138], w: 'th_' }, { p: u(.84), r: [.098, .106], w: { th_: .85, sh_: .15 }, col: NAVY3 }, { p: K, r: [.094, .102], w: { th_: .5, sh_: .5 } }, { p: f(.18), r: [.092, .100], w: { th_: .12, sh_: .88 }, col: NAVY3 }, { p: f(.6), r: [.084, .094], w: 'sh_' }, { p: f(1), r: [.07, .08], w: 'sh_' }], { n: 9, sq: 2.3, cap: 0, ph: .5 });
    m.skin = { th_: .5, sh_: .5 }; m.paint(NAVY2, { soft: .25 }); m.at([.19, .662, .108], [-4, 5, 0], null, () => m.extrude([[-.05, -.05], [.05, -.05], [.062, .03], [.035, .07], [-.035, .07], [-.062, .03]], .05, { inset: .018, rim: .3 }));
    // greave: flares under the knee, a bright ridge down the shin, a golden V on top
    m.on('sh_').paint(BLUE, { soft: .18 }); m.loft([{ p: y(.598), r: [.100, .106] }, { p: y(.590), r: [.122, .130] }, { p: y(.515), r: [.150, .156] }, { p: y(.395), r: [.122, .130] }, { p: y(.275), r: [.091, .104] }, { p: y(.205), r: [.086, .102] }], { n: 8, sq: 2.5, cap: null, ph: .5, colf: (i, k) => i === 0 ? DEEP : i === 1 ? HI : k === 1 || k === 2 ? BLUE : k % 2 ? LO : DEEP });
    m.paint(HI, { soft: .12 }); m.at([.200, .405, .126], [7.5, 3, 0], null, () => m.extrude([[-.030, -.175], [.030, -.175], [.040, .03], [.066, .115], [0, .155], [-.066, .115], [-.040, .03]], .058, { inset: .018, rim: .2, rimCol: BLUE }));
    metal(m, GOLD, .2); m.tube(loop(turn(10).map(a => { const q = round(a, .134, .142, 0, 2.4), v = .592 + (a < 20 || a > 340 ? -.052 : a < 40 || a > 320 ? .006 : .030), c = y(v); return [c[0] + q[0], v, c[2] + q[2]]; })), .025, { n: 5, cap: null, ph: .5, ref: [0, 1, 0] });
    m.at([.197, .520, .176], [6, 3, 0], null, () => m.extrude([[-.021, .03], [.021, .03], [.016, -.105], [0, -.145], [-.016, -.105]], .034, { inset: .008, rim: .3, rimCol: GOLD2 }));
    m.loft([{ p: y(.186), r: [.086, .098] }, { p: y(.190), r: [.112, .126] }, { p: y(.236), r: [.108, .122] }, { p: y(.240), r: [.084, .096] }], { n: 8, sq: 2.6, cap: null, ph: .5 });
    // boot
    m.on('foot_').paint(BLUE, { soft: .2 }); m.box([.215, .105, -.012], [.185, .15, .225], { b: .04, edge: HI, taper: [.9, .86] }); m.at([.220, .085, .135], [13, 2, 0], null, () => m.box([0, 0, 0], [.178, .11, .17], { b: .035, edge: HI, top: HI })); metal(m, GOLD, .2); m.at([.224, .072, .226], [0, 3, 0], null, () => m.box([0, 0, 0], [.186, .092, .130], { b: .034, taper: [.78, .66] })); m.paint(NAVY3, { soft: .2 }); m.box([.221, .018, .085], [.205, .036, .435], { b: .013 });
  });
}

function hammer(m) { // along Z from the hand, its two faces up and down along Y
  const eight = { n: 8, ph: .5 }; m.on('wpn'); m.at([-HAND[0], HAND[1] - .055, HAND[2]], null, null, () => {
    m.paint(NAVY, { soft: .5 }); m.tube([[0, 0, -.42], [0, 0, 1.02]], .043, { n: 7, ref: [0, 1, 0] }); m.paint(NAVY3, { soft: .3 }); m.tube(Array.from({ length: 31 }, (_, i) => { const a = i * 1.05; return [Math.cos(a) * .041, Math.sin(a) * .041, -.34 + i * .035]; }), .011, { n: 4, cap: 0 });
    metal(m, GOLD, .2); for (const [z, h, r] of [[-.385, .07, .068], [.80, .055, .066], [.945, .06, .078], [1.01, .07, .100]]) m.tube([[0, 0, z - h / 2], [0, 0, z + h / 2]], r, { n: 8, cap: .008 });
    m.at([0, 0, -.485], [0, 90, 0], null, () => { const hex = r => Array.from({ length: 6 }, (_, i) => [Math.cos(i * 60 * D) * r, Math.sin(i * 60 * D) * r]); metal(m, GOLD, .15); m.extrude(hex(.108), .115, { inset: .022, rim: .45, rimCol: GOLD2 }); m.paint(TEAL, { glow: .85, soft: .1 }); m.extrude(hex(.058), .135, { inset: .014, rim: .7, rimCol: TEAL }); });
    m.at([0, 0, HEAD], null, .90, () => {
      m.paint(STEEL, { soft: .1 }); m.lathe([[.18, -.30, STEEL3], [.252, -.215, STEEL], [.252, .215, STEEL], [.18, .30, STEEL3]], { ...eight, colf: (i, k) => i === 1 ? [STEEL, STEEL2, STEEL, STEEL3][k % 4] : STEEL3 });
      metal(m, GOLD, .12); for (const s of [1, -1]) m.lathe([[.20, .252], [.290, .258, GOLD], [.300, .290, 0xffd568], [.290, .322, GOLD], [.20, .328]].map(([r, y, c]) => [r, y * s, c]).sort((a, b) => a[1] - b[1]), eight);
      m.paint(BLUE, { soft: .1 }); m.lathe([[.262, .325, BLUE], [.262, .385, HI], [.165, .492, HI], [0, .496]], { ...eight, colf: (i, k) => i === 1 ? k % 2 ? HI : BLUE : i === 2 ? HI : k % 2 ? BLUE : LO }); m.lathe([[0, -.496, HI], [.165, -.492, BLUE], [.262, -.385, BLUE], [.262, -.325]], { ...eight, colf: (i, k) => i === 1 ? k % 2 ? HI : BLUE : i === 0 ? HI : k % 2 ? BLUE : LO });
    });
  });
}

function model() { const m = new Model(bones); torso(m); helmet(m); arms(m); hips(m); legs(m); hammer(m); return m; }
const RI = [-.47, -.10, .27], RR = [-126, 16, 0]; // the hammer rests over his shoulder, so that his body can be seen from above
const clips = {
  ...common({ L: [.39, -.44, .23], R: [-.39, -.34, .25], down: .90 }),
  // wide flat sweep, right to left
  atk1: Object.assign(clip(.72, [[0, {}], [.18, { hr: [0, -14, 0], cr: [2, -46, -4], sr: [0, -14, 0], dr: [0, 44, 0], rp: [-.60, .08, -.20], rr: [-28, -128, -40], lp: [.21, -.01, .45], lr: [-80, 0, 0], hp: [-.05, -.05, -.06] }, 'o'], [.27, { hr: [6, 10, 0], cr: [8, 18, 3], sr: [2, 8, 0], dr: [0, -16, 0], rp: [-.10, -.05, .77], rr: [4, -12, -80], lp: [.46, -.12, .09], hp: [0, -.09, .12] }, 'l'], [.38, { hr: [6, 18, 0], cr: [8, 48, 4], sr: [2, 14, 0], dr: [0, -44, 0], rp: [.48, -.03, .61], rr: [6, 78, -90], lp: [.55, -.12, -.09], hp: [0, -.09, .10] }, 'o'], [.46, { cr: [6, 50, 4], rp: [.49, -.01, .58], rr: [4, 92, -90], hp: [0, -.08, .08] }], [.72, { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: RR, lp: [.46, -.43, .14], lr: [0, 0, 0], hp: [0, 0, 0] }]]), { hit: .27 }),
  // overhead slam
  atk2: Object.assign(clip(.76, [[0, {}], [.20, { cr: [-20, -14, 0], sr: [-10, 0, 0], dr: [14, 10, 0], rp: [-.15, .53, -.02], rr: [-138, 6, 0], lp: [.37, .06, .38], lr: [-60, 0, 0], hp: [0, .04, -.10] }, 'o'], [.31, { hr: [12, 0, 0], cr: [26, 10, 0], sr: [16, 4, 0], dr: [-22, 0, 0], rp: [-.06, -.12, .76], rr: [-22, 6, 0], lp: [.48, -.21, -.09], hp: [0, -.16, .18] }, 'i'], [.40, { hr: [12, 0, 0], cr: [24, 10, 0], sr: [15, 4, 0], rp: [-.06, -.14, .74], rr: [-17, 6, 0], hp: [0, -.17, .18] }], [.76, { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: RR, lp: [.46, -.43, .14], lr: [0, 0, 0], hp: [0, 0, 0] }]]), { hit: .31 }),
  q: clip(.42, [[0, { hr: [30, 0, 0], cr: [12, -16, 0], sr: [10, 0, 0], dr: [-36, 0, 0], hp: [0, -.22, .22], rp: [-.48, -.03, -.36], rr: [-20, -160, 0], lp: [.24, .10, .56], lr: [-90, 0, 0], fl: [0, .1, .34], fr: [0, .22, -.48], tr: [50, 0, 0] }, 'o'], [.26, { hr: [28, 0, 0], cr: [10, -10, 0], hp: [0, -.22, .20], rp: [-.50, -.08, -.32], rr: [-20, -158, 0], lp: [.23, .11, .54], fl: [0, .06, .30], fr: [0, .16, -.44] }], [.42, { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], hp: [0, 0, 0], rp: RI, rr: RR, lp: [.46, -.43, .14], lr: [0, 0, 0], fl: [0, 0, 0], fr: [0, 0, 0], tr: [0, 0, 0] }]], { legs: 0, in: .04 }),
  // plants the hammer and lets the hand of the clock sweep round
  e: clip(.95, [[0, {}], [.18, { cr: [-14, 0, 0], dr: [-14, 0, 0], rp: [-.10, .47, .27], rr: [-100, 20, 0], lp: [.19, .49, .27], lr: [-150, 0, 0], hp: [0, .05, 0] }, 'o'], [.32, { cr: [18, 0, 0], sr: [10, 0, 0], dr: [-10, 0, 0], rp: [-.06, .10, .56], rr: [62, 0, 0], lp: [.06, .11, .56], lr: [-60, -30, 0], hp: [0, -.14, .04] }, 'i'], [.78, { cr: [16, 0, 0], sr: [9, 0, 0], rp: [-.06, .11, .56], rr: [65, 0, 0], lp: [.06, .13, .56], hp: [0, -.13, .04] }], [.95, { cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: RR, lp: [.46, -.43, .14], lr: [0, 0, 0], hp: [0, 0, 0] }]]),
  r: clip(1.1, [[0, {}], [.22, { hp: [0, -.2, 0], cr: [28, 0, 0], sr: [14, 0, 0], dr: [10, 0, 0], rp: [-.15, -.35, .45], rr: [-20, 40, 0], lp: [.15, -.35, .45], lr: [-40, 0, 0] }, 'o'], [.42, { hp: [0, .10, 0], cr: [-26, 0, 0], sr: [-10, 0, 0], dr: [-14, 0, 0], rp: [-.55, .53, .11], rr: [-92, -40, 0], lp: [.60, .53, .11], lr: [-170, 0, 0] }, 'b'], [.86, { hp: [0, .06, 0], cr: [-24, 0, 0], sr: [-10, 0, 0], dr: [-10, 0, 0], rp: [-.57, .51, .09], rr: [-92, -40, 0], lp: [.62, .51, .09], lr: [-170, 0, 0] }], [1.1, { hp: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: RR, lp: [.46, -.43, .14], lr: [0, 0, 0] }]]),
  item: clip(.5, [[0, {}], [.16, { cr: [-8, 40, 0], dr: [4, -30, 0], lp: [.39, .35, -.20], lr: [-150, 0, 0] }, 'o'], [.28, { cr: [12, -22, 0], dr: [-4, 16, 0], lp: [.10, .15, .74], lr: [-70, 0, 0] }, 'i'], [.5, { cr: [0, 0, 0], dr: [0, 0, 0], lp: [.46, -.43, .14], lr: [0, 0, 0] }]]),
  open: clip(.8, [[0, { cr: [20, 0, 0], sr: [12, 0, 0], dr: [6, 0, 0], hp: [0, -.12, 0], lp: [.05, -.30, .56], lr: [-60, 0, 0] }], [.4, { cr: [24, 6, 0], sr: [12, 0, 0], dr: [6, -6, 0], hp: [0, -.15, 0], lp: [.01, -.23, .59], lr: [-70, 0, 0] }], [.8, { cr: [20, 0, 0], sr: [12, 0, 0], dr: [6, 0, 0], hp: [0, -.12, 0], lp: [.05, -.30, .56], lr: [-60, 0, 0] }]], { loop: true }),
  win: clip(2.4, [[0, { rp: RI, rr: RR, lp: [.46, -.43, .14], lr: [0, 0, 0] }], [.35, { cr: [-10, -12, 0], dr: [-12, 0, 0], rp: [-.41, .64, .05], rr: [-88, 0, 0], lp: [.33, -.25, .27], lr: [-40, -40, 0], hp: [0, .04, 0] }, 'b'], [1.0, { cr: [-12, -12, 0], dr: [-14, 0, 0], rp: [-.39, .69, .05], rr: [-88, 0, 0], lp: [.32, -.25, .29], hp: [0, .05, 0] }], [1.3, { cr: [16, 0, 0], sr: [8, 0, 0], dr: [-10, 0, 0], rp: [-.21, -.01, .54], rr: [66, 0, 0], lp: [.33, -.30, .20], hp: [0, -.08, 0] }, 'i'], [2.1, { cr: [10, 0, 0], sr: [5, 0, 0], dr: [-12, 0, 0], rp: [-.21, .01, .54], rr: [75, 0, 0], lp: [.33, -.30, .20], hp: [0, -.06, 0] }], [2.4, { cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: RR, lp: [.46, -.43, .14], lr: [0, 0, 0], hp: [0, 0, 0] }]]),
};
export default {
  key: 'gnomon', name: 'Gnomon', bones, model, clips, height: 2.5, footLen: .25, elbow: [.6, -.3, -.75], stance: [1.18, .07, 14],
  gait: { speed: 5, stride: 2.35, duty: .46, lift: .22, bob: .05, lean: 15, twist: 10, roll: 4, shift: .045, push: 28, kick: 40, toe: 18, swing: [.40, .10], swingR: .3, settle: .05, breath: 1.5, width: .9 },
  carry: { idle: { rp: RI, rr: RR, lp: [.46, -.43, .14], lr: [0, 0, 0] }, run: { rp: [-.45, -.08, .27], rr: [-131, 16, 0], lp: [.39, -.30, .22], lr: [-30, 0, 0] } },
  style(r, k) { r.add('dr', 0, (1 - k.W) * 13 * Math.sin(k.t * .55) * Math.abs(Math.sin(k.t * .55)), 0); }, // looks about him when he stands still
  spark: { bone: 'wpn', at: [0, HAND[1] - .055 - R[1], 0], head: HEAD, r: .262, len: .445, from: -.48, color: '#1f8dff' },
  trail: '#56c4ff',
  geoOpts: { grad: [.1, 2.2, [.86, .84, .92], [1.04, 1.04, 1.02]], ao: .62, aoTint: [.52, .38, .46] },
  springs: [{ bones: ['tf1', 'tf2'], tip: [0, -.20, .01], k: 60, c: 6, g: 9, max: 60 }, { bones: ['tb1', 'tb2'], tip: [0, -.20, -.01], k: 60, c: 6, g: 9, max: 60 }],
};
