// NEVA — a small archer in a very big parka. Knitted hat, copper braids, a bow cut from ice.
import * as THREE from 'three';
import { Model, mixc, dim } from '../mesh.js';
import { clip, CX, clamp } from '../rig.js';
import { human, chain, fist, limb, common } from './kit.js';

const PARKA = 0x4fb3ee, PARKA2 = 0x3a93d6, FUR = 0xfff3df, FUR2 = 0xf0dcc0, HAT = 0xf4574e, HAT2 = 0xd63f47, SKIN = 0xffd3ae, HAIR = 0xc9582b, HAIR2 = 0xa8431f, MITT = 0xf4574e, LEG = 0x37456f, BOOT = 0x8a5a3c, ICE = 0xaef0ff, ICE2 = 0x6fd4f7, WOOD = 0x9c6a42, DARK = 0x2a2340;
const bones = human({ hips: [.68], spine: [.80], chest: [.96], neck: [1.17, 0], head: [1.24, .02], sh: [.23, 1.08, 0], el: [.39, .88, -.05], wr: [.47, .67, .04], th: [.125, .64, 0], kn: [.14, .38, .03], an: [.14, .13, -.02], wpn: 'L' },
  [['eyes', 'head', [0, 1.50, .33]], ['pom', 'head', [0, 1.93, -.03]], ['brL1', 'head', [.27, 1.38, -.02]], ['brL2', 'brL1', [.31, 1.20, .02]], ['brL3', 'brL2', [.32, 1.04, .05]], ['brR1', 'head', [-.27, 1.38, -.02]], ['brR2', 'brR1', [-.31, 1.20, .02]], ['brR3', 'brR2', [-.32, 1.04, .05]], ['str', 'wpn', [.47, .87, .04]], ['arw', 'str', [.47, .87, .04]], ['hemF', 'hips', [0, .68, .12]], ['hemB', 'hips', [0, .68, -.12]]]);
const furRing = (m, c, R, r, n, w, o = {}) => { // a lumpy fleece roll
  const T = 5, ids = []; m.gid++; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, k = i % 2 ? 1.12 : .84, row = []; for (let j = 0; j < T; j++) { const t = j / T * 6.2832 + .3, rr = r * k * (j % 2 ? 1 : .9), q = [c[0] + Math.cos(a) * (R[0] + Math.cos(t) * rr), c[1] + (o.tilt ? Math.sin(a) * o.tilt : 0) + Math.sin(t) * rr * 1.05, c[2] + Math.sin(a) * (R[1] + Math.cos(t) * rr)]; row.push(m.vert(...q, w)); } ids.push(row); }
  m.paint(FUR, { soft: .5 }); for (let i = 0; i < n; i++) for (let j = 0; j < T; j++) { const i2 = (i + 1) % n, j2 = (j + 1) % T; m.quad(ids[i][j], ids[i][j2], ids[i2][j2], ids[i2][j], { col: (i + j) % 3 ? FUR : FUR2 }); } };

function model() {
  const m = new Model(bones), hem = p => { const f = clamp(p[2] / .22, -1, 1); return f > 0 ? { hips: 1 - f * .75, hemF: f * .75 } : { hips: 1 + f * .75, hemB: -f * .75 }; };
  // puffy parka in quilted rolls
  m.paint(PARKA, { soft: .75 }); const R = [], roll = (y0, y1, a, b, w0, w1, c) => { R.push({ p: [0, y0, 0], r: [a[0] * .94, a[1] * .94], w: w0, col: c }, { p: [0, y0 + (y1 - y0) * .22, 0], r: a, w: w0, col: c }, { p: [0, y0 + (y1 - y0) * .78, 0], r: b, w: w1, col: c }); };
  roll(.50, .64, [.335, .305], [.325, .295], hem, hem, PARKA); roll(.64, .78, [.325, .295], [.305, .272], { hips: .8, spine: .2 }, { hips: .5, spine: .5 }, PARKA2); roll(.78, .93, [.305, .27], [.292, .255], 'spine', { spine: .5, chest: .5 }, PARKA); roll(.93, 1.08, [.29, .25], [.258, .222], 'chest', 'chest', PARKA2); R.push({ p: [0, 1.10, 0], r: [.235, .20], w: 'chest', col: PARKA }, { p: [0, 1.19, 0], r: [.14, .13], w: 'chest', col: PARKA });
  m.loft(R, { n: 14, cap: 0, ph: .5, straight: true });
  furRing(m, [0, .505, 0], [.315, .285], .062, 20, hem);
  // front placket with wooden toggles, pockets
  m.paint(FUR2, { soft: .4 }); m.tube([[0, 1.10, .218], [0, .95, .262], [0, .78, .285], [0, .62, .312], [0, .53, .318]], .026, { n: 5, sq: 3, ws: ['chest', 'chest', 'spine', { hips: 1 }, { hips: .3, hemF: .7 }] });
  for (const [y, z, w] of [[1.02, .262, 'chest'], [.87, .292, { spine: 1 }], [.72, .318, 'hips']]) { m.paint(WOOD, { soft: .3 }); m.at([0, y, z], [0, 0, 78], null, () => m.tube([[0, -.055, 0], [0, .055, 0]], .017, { n: 5, w, cap: .008 })); }
  m.mirror(() => { m.on('hips').paint(PARKA2, { soft: .4 }); m.at([.20, .66, .245], [-4, 38, 0], null, () => { m.box([0, 0, 0], [.13, .11, .04], { b: .018 }); m.paint(FUR); m.box([0, .055, .006], [.15, .035, .05], { b: .014 }); }); });
  // hood lying on her shoulders
  m.on('chest').paint(PARKA2, { soft: .6 }); m.at([0, 1.17, -.17], [-24, 0, 0], null, () => m.lathe([[0, -.13], [.17, -.11], [.24, -.01], [.22, .07], [.12, .055], [0, .0]], { n: 12 })); furRing(m, [0, 1.20, -.045], [.225, .19], .07, 18, 'chest', { tilt: -.05 });
  // head
  m.on('head').paint(SKIN, { soft: .9 }); m.loft([{ p: [0, 1.22, .035], r: [.13, .12] }, { p: [0, 1.28, .04], r: [.235, .215] }, { p: [0, 1.38, .035], r: [.305, .285] }, { p: [0, 1.50, .02], r: [.325, .305] }, { p: [0, 1.62, .01], r: [.31, .295] }, { p: [0, 1.74, 0], r: [.24, .23] }], { n: 14, cap: .01, ph: .5 });
  m.paint(0xffb691, { soft: .6 }); m.ico([0, 1.435, .325], [.03, .024, .028], 1); // nose
  m.mirror(() => { m.paint(0xff9d8a, { soft: .3, glow: .15 }); m.at([.175, 1.415, .262], [8, 34, 0], null, () => m.at([0, 0, 0], [90, 0, 0], [1.3, 1, .8], () => m.lathe([[.042, 0], [.03, .008], [0, .01]], { n: 8 }))); m.paint(SKIN, { soft: .7 }); m.ico([.315, 1.47, .0], [.05, .07, .05], 1); });
  m.paint(0x9c3b3b, { soft: .2 }); m.tube([[-.05, 1.352, .302], [0, 1.338, .315], [.05, 1.352, .302]], .0085, { n: 4, ref: [0, 1, 0] });
  m.on('eyes'); m.mirror((s) => { m.at([.112, 1.495, .305], [2, 17, 0], null, () => m.at([0, 0, 0], [90, 0, 0], [1, 1, 1.5], () => { m.paint(DARK, { soft: .5, glow: .35 }); m.lathe([[.045, -.005], [.043, .012], [0, .018]], { n: 10 }); })); });
  for (const s of [1, -1]) { m.paint(0xffffff, { glow: 1 }); m.at([s * .112 + .016, 1.522, .326], [0, s * 17, 0], null, () => m.at([0, 0, 0], [90, 0, 0], [1, 1, 1.2], () => m.lathe([[.016, 0], [.014, .008], [0, .01]], { n: 6 }))); }
  m.on('head'); m.mirror(() => { m.paint(HAIR2, { soft: .3 }); m.at([.115, 1.595, .30], [0, 18, 5], null, () => m.box([0, 0, 0], [.095, .02, .02], { b: .007 })); });
  // hair: back shell, fringe locks, braids
  m.paint(HAIR, { soft: .55 }); m.loft([{ p: [0, 1.27, -.10], r: [.21, .13] }, { p: [0, 1.36, -.065], r: [.315, .235] }, { p: [0, 1.52, -.04], r: [.345, .275] }, { p: [0, 1.68, -.03], r: [.325, .27] }], { n: 12, cap: 0, ph: .5 });
  for (const [x, y, z, ry, l, w, rz] of [[.02, 1.66, .275, 0, .13, .07, 14], [.12, 1.66, .26, 22, .12, .07, -10], [-.10, 1.66, .265, -20, .15, .075, 18], [.21, 1.655, .20, 48, .17, .065, -12], [-.20, 1.655, .205, -46, .19, .065, 14], [.285, 1.64, .10, 72, .24, .06, -6], [-.285, 1.64, .10, -72, .24, .06, 6]]) m.at([x, y, z], [-6, ry, rz], null, () => { m.paint((x * 100 | 0) % 2 ? HAIR : mixc(HAIR, 0xffa35c, .18), { soft: .4 }); m.loft([{ p: [0, .04, -.015], r: [w, .035] }, { p: [0, -l * .5, .015], r: [w * .8, .03] }, { p: [0, -l, .0], r: [.006, .006] }], { n: 6, cap: 0 }); });
  m.mirror((s, S) => {
    const b = ['br' + S + '1', 'br' + S + '2', 'br' + S + '3'], P = [[.275, 1.40, -.03], [.295, 1.31, 0], [.31, 1.22, .015], [.315, 1.135, .03], [.32, 1.05, .045], [.322, .97, .055]], W = [b[0], b[0], { [b[0]]: .5, [b[1]]: .5 }, b[1], { [b[1]]: .5, [b[2]]: .5 }, b[2]];
    P.forEach((p, i) => { m.paint(i % 2 ? HAIR2 : HAIR, { soft: .45 }); m.at([p[0], p[1] - .02, p[2]], [0, i % 2 ? 35 : -35, 0], null, () => m.ico([0, 0, 0], [.07 - i * .004, .062, .062 - i * .004], 1, { w: W[i] })); });
    m.paint(HAT, { soft: .5 }); m.at([.323, .905, .062], null, null, () => m.lathe([[.034, -.02], [.046, -.012], [.046, .012], [.034, .02]], { n: 8, w: b[2] })); m.paint(HAIR, { soft: .4 }); m.loft([{ p: [.323, .895, .062], r: .032 }, { p: [.324, .85, .066], r: .05 }, { p: [.325, .79, .07], r: .004 }], { n: 6, cap: 0, w: b[2] });
  });
  // knitted hat, ribbed band, pompom
  m.on('head').paint(HAT, { soft: .6 }); m.at([0, 1.62, -.03], [-9, 0, 0], null, () => { m.lathe([[.36, .06, HAT], [.355, .13, HAT], [.30, .235, HAT2], [.20, .305, HAT], [.09, .335, HAT], [0, .34]], { n: 16, ph: .5 }); m.lathe([[.33, .0, FUR2], [.375, .005, FUR], [.39, .045, FUR], [.375, .09, FUR2], [.33, .095]], { n: 16, ph: .5, wob: (k) => k % 2 ? 1 : .965 }); });
  m.on('pom').paint(FUR, { soft: .35 }); m.ico([0, 1.99, -.085], [.105, .10, .105], 1, { jit: .3 });
  // legs and fur boots
  m.mirror(() => {
    limb(m, [.125, .64, 0], [.14, .38, .03], [.14, .15, -.02], [.115, .125], [.092, .098], [.085, .09], 'th_', 'sh_', { col: LEG, n: 8 });
    m.on('sh_').paint(BOOT, { soft: .5 }); m.at([.14, .20, -.008], null, null, () => m.lathe([[.10, -.08], [.118, -.02], [.122, .06], [.10, .07]], { n: 10 })); furRing(m, [.14, .275, -.002], [.10, .105], .046, 12, { sh_: 1 });
    m.on('foot_').paint(BOOT, { soft: .55 }); m.loft([{ p: [.14, .09, -.13], r: [.07, .055] }, { p: [.14, .105, -.06], r: [.105, .095] }, { p: [.142, .09, .06], r: [.112, .085] }, { p: [.146, .075, .16], r: [.10, .066] }, { p: [.147, .066, .215], r: [.06, .045] }], { n: 8, sq: 2.6, cap: [.01, .015], ref: [0, 1, 0], ph: .5 }); m.paint(DARK, { soft: .3 }); m.box([.143, .016, .04], [.21, .032, .37], { b: .012 });
  });
  // sleeves in quilted rolls, fur cuffs, mittens
  m.mirror(() => {
    m.paint(PARKA, { soft: .75 }); const a = [.20, 1.09, 0], e = [.39, .88, -.05], w = [.465, .69, .03], L = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
    m.loft([{ p: L(a, e, -.05), r: .095, w: 'ua_', col: PARKA }, { p: L(a, e, .2), r: .128, w: 'ua_', col: PARKA }, { p: L(a, e, .52), r: .118, w: 'ua_', col: PARKA }, { p: L(a, e, .60), r: .104, w: 'ua_', col: PARKA2 }, { p: L(a, e, .86), r: .115, w: { ua_: .8, fa_: .2 }, col: PARKA2 }, { p: e, r: .112, w: { ua_: .5, fa_: .5 }, col: PARKA2 }, { p: L(e, w, .22), r: .112, w: { ua_: .2, fa_: .8 }, col: PARKA2 }, { p: L(e, w, .42), r: .098, w: 'fa_', col: PARKA }, { p: L(e, w, .62), r: .108, w: 'fa_', col: PARKA }, { p: L(e, w, .95), r: .10, w: 'fa_', col: PARKA }], { n: 9, cap: [.02, 0] });
    m.at([.455, .715, .022], [20, 0, 20], null, () => furRing(m, [0, 0, 0], [.085, .085], .042, 12, 'fa_'));
    m.on('hand_').paint(MITT, { soft: .7 }); m.ico([.468, .635, .045], [.072, .088, .082], 1); m.ico([.435, .655, .115], [.034, .045, .038], 1); m.paint(FUR); m.at([.455, .69, .03], [15, 0, 12], null, () => m.lathe([[.06, -.012], [.072, -.008], [.072, .012], [.06, .016]], { n: 8 }));
  });
  // quiver of icicles
  m.on('chest'); m.at([-.05, 1.0, -.31], [-10, 0, 24], null, () => { m.paint(WOOD, { soft: .5 }); m.lathe([[0, -.24], [.075, -.23], [.092, .16], [.075, .165]], { n: 8 }); m.paint(HAT, { soft: .5 }); m.lathe([[.093, .09], [.105, .095], [.105, .145], [.093, .15]], { n: 8 }); m.lathe([[.08, -.18], [.092, -.175], [.092, -.14], [.083, -.135]], { n: 8 }); for (const [x, z, h] of [[.03, .02, .30], [-.035, .025, .34], [0, -.035, .37], [.04, -.03, .27]]) { m.paint(ICE, { soft: .1, glow: .45 }); m.loft([{ p: [x, .12, z], r: .014 }, { p: [x, h - .08, z], r: .014 }, { p: [x, h - .05, z], r: .032 }, { p: [x, h, z], r: .003 }], { n: 4, cap: 0 }); } });
  m.paint(WOOD, { soft: .4 }); m.tube([[.17, 1.135, -.09], [.13, 1.09, .19], [-.02, .93, .283], [-.19, .77, .23], [-.27, .74, .02], [-.12, .85, -.27]], .02, { n: 5, sq: 3, ws: ['chest', 'chest', { spine: .5, chest: .5 }, 'spine', 'spine', 'chest'] });
  // bow: grip along Z, arrow flies toward -Y of the hand, tilted so it reads from above
  const [hx, hy, hz] = [.47, .64, .045];
  m.on('wpn'); m.at([hx, hy, hz], [0, 34, 0], null, () => {
    m.paint(WOOD, { soft: .4 }); m.tube([[0, 0, -.11], [0, -.012, 0], [0, 0, .11]], [.028, .033, .028], { n: 6, ref: [0, 1, 0] });
    for (const s of [1, -1]) {
      m.paint(ICE2, { soft: .1, glow: .35 }); m.tube([[0, 0, s * .09], [0, -.035, s * .24], [0, .02, s * .42], [0, .12, s * .56], [0, .115, s * .68]], [[.026, .042], [.024, .05], [.02, .042], [.015, .03], [.004, .01]], { n: 4, cap: 0, ref: [0, 1, 0], cols: [ICE2, ICE, ICE2, ICE, ICE] });
      m.paint(ICE, { soft: .05, glow: .5 }); for (const [z, y, l, a] of [[.20, -.06, .12, 30], [.32, -.04, .15, 45], [.44, .0, .11, 58]]) m.at([0, y, s * z], [s * a - 180, 0, 0], null, () => m.loft([{ p: [0, -.02, 0], r: [.016, .03] }, { p: [0, l, 0], r: .003 }], { n: 4, cap: 0 }));
      m.paint(0xffffff, { glow: .8, soft: .3 }); const tip = [0, .12, s * .56], mid = [0, .23, 0], im = new THREE.Vector3(); m.loft([{ p: tip, r: .0055, w: 'wpn' }, { p: mid, r: .0055, w: 'str' }], { n: 3, cap: null });
    }
  });
  // nocked arrow
  m.on('arw').paint(FUR, { glow: .5, soft: .2 }); m.tube([[hx, hy + .25, hz], [hx, hy - .34, hz]], .011, { n: 4 }); m.paint(ICE, { glow: .7, soft: .05 }); m.loft([{ p: [hx, hy - .33, hz], r: .012 }, { p: [hx, hy - .36, hz], r: .04 }, { p: [hx, hy - .50, hz], r: .002 }], { n: 4, cap: 0 }); m.paint(HAT); for (const a of [0, 120, 240]) m.at([hx, hy + .19, hz], [0, a, 0], null, () => m.box([.026, 0, 0], [.04, .09, .006], { b: .002 }));
  return m;
}
const LI = [.38, -.30, .24], LR = [-30, -20, -14], RI = [-.38, -.32, .16], RR = [-10, 0, 0];
const back = { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], hp: [0, 0, 0], rp: RI, rr: RR, lp: LI, lr: LR, a: [0, 0, 0] };
// aiming: chest side-on, bow arm out, string hand at the cheek
const AIM = { hr: [0, -10, 0], sr: [0, -14, 0], cr: [0, -34, 0], dr: [0, 54, 0], lp: [.30, .10, .56], lr: [-90, 58, 0], hp: [0, -.03, -.02] };
const shoot = (d, dr, o = {}) => Object.assign(clip(d, [[0, { a: [0, 1, 0] }], [dr * .45, { ...AIM, rp: [.12, .10, .38], rr: [-90, 58, 0], a: [1, 1, 0] }, 'o'], [dr * .95, { ...AIM, rp: [-.17, .14, .12], rr: [-90, 58, 0], a: [1, 1, 0] }], [dr, { a: [1, 1, 0], rp: [-.18, .14, .11] }, 'l'], [dr + .035, { a: [0, 0, 0], rp: [-.30, .16, .02], rr: [-80, 40, 0], cr: [-3, -36, 0], lp: [.31, .12, .57] }, 'l'], [dr + .14, { ...AIM, rp: [-.34, .12, .0], rr: [-70, 30, 0], a: [0, 0, 0] }], [d, back]]), { hit: dr });
const clips = {
  ...common({ L: [.34, -.36, .14], R: [-.34, -.34, .14], down: .46 }),
  atk1: shoot(.62, .24), atk2: shoot(.62, .24),
  q: Object.assign(clip(.72, [[0, { a: [0, 1, 0] }], [.14, { ...AIM, hr: [-6, -10, 0], hp: [0, -.10, -.05], rp: [.12, .10, .38], rr: [-90, 58, 0], lr: [-90, 58, 60], a: [1, 1, 0] }, 'o'], [.27, { ...AIM, hp: [0, -.12, -.06], lr: [-90, 58, 60], rp: [-.22, .16, .06], rr: [-90, 58, 0], a: [1, 1, 0] }], [.31, { a: [0, 0, 0], rp: [-.42, .22, -.06], cr: [-6, -40, 0], hp: [0, -.02, -.10] }, 'l'], [.46, { ...AIM, lr: [-90, 58, 60], rp: [-.42, .20, -.04], hp: [0, -.02, -.06], a: [0, 0, 0] }], [.72, back]]), { hit: .28 }),
  // stamps and lifts a wall of ice
  e: clip(.62, [[0, {}], [.14, { cr: [22, 0, 0], sr: [12, 0, 0], dr: [-6, 0, 0], hp: [0, -.14, 0], rp: [-.22, -.30, .40], rr: [-60, 0, 0], lp: [.30, -.34, .34] }, 'o'], [.30, { cr: [-20, 0, 0], sr: [-8, 0, 0], dr: [10, 0, 0], hp: [0, .10, 0], rp: [-.30, .42, .34], rr: [-150, 0, 0], lp: [.44, .14, .30], lr: [-60, -20, 0], fl: [0, .06, 0], fr: [0, .02, 0] }, 'b'], [.40, { cr: [-18, 0, 0], sr: [-8, 0, 0], hp: [0, .02, 0], rp: [-.30, .40, .34], fl: [0, 0, 0], fr: [0, 0, 0] }], [.62, back]]),
  r: clip(.6, [[0, {}], [.2, { cr: [-22, 0, 0], sr: [-10, 0, 0], dr: [-12, 0, 0], hp: [0, .12, 0], lp: [.32, .50, .16], lr: [-120, 0, 0], rp: [-.34, .44, .12], rr: [-150, 0, 0], fl: [0, .10, -.04], fr: [0, .16, .04], tl: [30, 0, 0] }, 'b'], [.38, { cr: [-18, 0, 0], hp: [0, .06, 0], lp: [.32, .48, .18], rp: [-.34, .42, .14] }], [.6, { ...back, fl: [0, 0, 0], fr: [0, 0, 0], tl: [0, 0, 0] }]]),
  item: clip(.46, [[0, {}], [.15, { cr: [-10, -40, 0], dr: [4, 34, 0], rp: [-.34, .34, -.18], rr: [-150, 0, 0] }, 'o'], [.26, { cr: [14, 26, 0], dr: [-6, -20, 0], rp: [-.10, .14, .54], rr: [-70, 0, 0] }, 'i'], [.46, back]]),
  open: clip(.7, [[0, { cr: [20, 0, 0], sr: [12, 0, 0], hp: [0, -.10, 0], rp: [-.12, -.24, .46], rr: [-60, 0, 0] }], [.35, { cr: [24, -6, 0], sr: [12, 0, 0], hp: [0, -.13, 0], rp: [-.08, -.16, .50], rr: [-70, 0, 0] }], [.7, { cr: [20, 0, 0], sr: [12, 0, 0], hp: [0, -.10, 0], rp: [-.12, -.24, .46], rr: [-60, 0, 0] }]], { loop: true }),
  win: clip(1.2, [[0, { rp: RI, rr: RR, lp: LI, lr: LR }], [.14, { hp: [0, -.12, 0], cr: [12, 0, 0], lp: [.36, -.2, .2], rp: [-.36, -.2, .2] }], [.40, { hp: [0, .26, 0], cr: [-12, 0, 8], dr: [-8, 0, 10], lp: [.34, .52, .10], lr: [-120, 0, 0], rp: [-.38, .52, .10], rr: [-150, 0, 0], fl: [.05, .22, -.16], fr: [-.02, .30, .06], tl: [50, 0, 0] }, 'o'], [.66, { hp: [0, -.10, 0], cr: [10, 0, 0], dr: [-4, 0, 0], lp: [.42, .20, .2], rp: [-.42, .20, .2], fl: [0, 0, 0], fr: [0, 0, 0], tl: [0, 0, 0] }, 'i'], [.80, { hp: [0, 0, 0], cr: [0, 0, 0], dr: [0, 0, -8] }], [1.2, back]]),
};
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
export default {
  key: 'neva', name: 'Neva', bones, model, clips, height: 2.0, size: 1.1, footLen: .18, weaponHand: 'L', elbow: [.6, -.35, -.7], stance: [1.05, .05, 12],
  gait: { speed: 5.2, stride: 1.75, duty: .42, lift: .17, bob: .055, lean: 13, twist: 11, roll: 5, shift: .04, push: 32, kick: 44, toe: 16, swing: [.08, .30], settle: .05, breath: 2.1, width: .8, toeOut: 2 },
  carry: { idle: { rp: RI, rr: RR, lp: LI, lr: LR }, run: { rp: [-.36, -.26, .18], rr: [-20, 0, 0], lp: [.40, -.22, .16], lr: [-16, -30, -10] } },
  extra(r, P) { // the string follows her hand; the arrow shows only while nocked
    const id = r.id, w = id.wpn, dr = clamp(P[CX.a], 0, 1), rest = r.off[id.str]; r.lp[id.str].copy(rest);
    if (dr > .01) { _v.copy(r.p[id.handR]).sub(r.p[w]).applyQuaternion(_q.copy(r.q[w]).invert()); _v.x = clamp(_v.x, -.05, .05); _v.z = clamp(_v.z, -.05, .05); _v.y = clamp(_v.y - .02, .16, .60); r.lp[id.str].lerp(_v, dr); }
    r.sc[id.arw] = P[CX.a + 1] > .5 ? 1 : .001;
  },
  springs: [{ bones: ['brL1', 'brL2', 'brL3'], tip: [0, -.20, .02], k: 46, c: 5, g: 9, max: 75, drag: .5 }, { bones: ['brR1', 'brR2', 'brR3'], tip: [0, -.20, .02], k: 46, c: 5, g: 9, max: 75, drag: .5 }, { bones: ['pom'], tip: [0, .12, -.03], k: 170, c: 7, g: 0, max: 40, drag: .3 }, { bones: ['hemF'], tip: [0, -.18, .03], k: 150, c: 11, g: 0, max: 24, drag: .3 }, { bones: ['hemB'], tip: [0, -.18, -.03], k: 150, c: 11, g: 0, max: 24, drag: .3 }],
};
