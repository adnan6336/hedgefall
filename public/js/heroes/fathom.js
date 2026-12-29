// FATHOM — a deep-sea diver far from the sea. Round canvas suit, brass helmet, throws his own anchor.
import { Model, mixc, dim } from '../mesh.js';
import { clip } from '../rig.js';
import { human, chain, fist, limb, common } from './kit.js';

const SUIT = 0xf4c02c, SUIT2 = 0xe09a1c, BRASS = 0xd98a3a, BRASS2 = 0xa85c2a, BRIGHT = 0xffcf7a, NAVY = 0x274a6b, DEEP = 0x173048, TEAL = 0x35a79c, IRON = 0x56627a, IRON2 = 0x7c8aa3, CREAM = 0xfdf0d2, ROPE = 0xe8cf9b;
const bones = human({ hips: [.90], spine: [1.08], chest: [1.34], neck: [1.70, .02], head: [1.76, .03], sh: [.50, 1.50, 0], el: [.74, 1.16, -.05], wr: [.82, .82, .05], th: [.24, .78, 0], kn: [.27, .48, .03], an: [.28, .17, -.03], wpn: 'R' },
  [['belly', 'spine', [0, 1.06, .1]], ['eyes', 'head', [0, 2.0, .40]], ...chain(['ho1', 'ho2'], 'chest', [[.17, 1.78, -.44], [.24, 1.98, -.40]]), ...chain(['ch1', 'ch2', 'ch3'], 'hips', [[-.50, .92, .10], [-.53, .76, .11], [-.53, .60, .12]])]);

export function anchor(m) { // local x = forward
    m.paint(IRON2, { soft: .5 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = a + Math.PI / 4; m.tube([[-.33 + Math.cos(a) * .085, Math.sin(a) * .085, 0], [-.33 + Math.cos(b) * .085, Math.sin(b) * .085, 0]], .024, { n: 5, cap: null, ref: [0, 0, 1] }); }
    m.paint(IRON, { soft: .5 }); m.tube([[-.26, 0, 0], [.3, 0, 0], [.92, 0, 0]], [.045, .055, .075], { n: 6, ref: [0, 0, 1] }); m.paint(ROPE, { soft: .5 }); m.tube([[-.14, 0, 0], [.14, 0, 0]], .066, { n: 6, ref: [0, 0, 1] });
    m.paint(BRASS, { soft: .4 }); m.tube([[.24, -.27, 0], [.24, .27, 0]], .04, { n: 6, cap: [.02, .02] }); m.ico([.24, .29, 0], .062, 0); m.ico([.24, -.29, 0], .062, 0);
    const pts = [], rr = []; for (let i = 0; i <= 8; i++) { const a = (-112 + i * 28) * Math.PI / 180; pts.push([.50 + Math.cos(a) * .44, Math.sin(a) * .47, 0]); rr.push([.05 + .035 * (1 - Math.abs(i - 4) / 4), .055 + .045 * (1 - Math.abs(i - 4) / 4)]); }
    m.paint(IRON2, { soft: .5 }); m.tube(pts, rr, { n: 6, ref: [0, 0, 1], cap: .02 });
    for (const s of [1, -1]) m.at([pts[8][0], s * pts[8][1], 0], [0, 0, s * 12], [1, s, 1], () => { m.paint(IRON2, { soft: .3 }); m.extrude([[-.17, .03], [-.02, .14], [.14, .02], [.02, -.12], [-.05, -.10]], .13, { inset: .04, rim: .3 }); });
}

function model() {
  const m = new Model(bones), bel = (a, k) => p => { const f = Math.max(0, Math.min(1, (p[2] - .05) / .45)) * k; return { ...Object.fromEntries(Object.entries(a).map(([b, v]) => [b, v * (1 - f)])), belly: f + 1e-4 }; };
  // the suit: one big soft pear, seams picked out darker
  m.paint(SUIT, { soft: .85 });
  m.loft([{ p: [0, .66, 0], r: [.30, .28], w: 'hips' }, { p: [0, .74, .01], r: [.45, .43], w: 'hips' }, { p: [0, .88, .03], r: [.57, .56], w: bel({ hips: 1 }, .5) }, { p: [0, 1.05, .05], r: [.615, .61], w: bel({ hips: .5, spine: .5 }, .9) }, { p: [0, 1.22, .03], r: [.585, .57], w: bel({ spine: .8, chest: .2 }, .6) }, { p: [0, 1.40, .0], r: [.52, .47], w: 'chest' }, { p: [0, 1.55, -.01], r: [.44, .37], w: 'chest' }, { p: [0, 1.66, 0], r: [.30, .28], w: 'chest' }],
    { n: 16, cap: 0, ph: .5, straight: true, colf: (i, k) => k === 3 || k === 11 ? SUIT2 : i === 0 ? SUIT2 : SUIT });
  // stitched patch and pressure gauge
  m.on('belly').paint(TEAL, { soft: .4 }); m.at([-.30, 1.13, .565], [-6, -29, 8], null, () => { m.box([0, 0, 0], [.19, .17, .03], { b: .012 }); m.paint(CREAM); for (const x of [-.07, 0, .07]) for (const y of [-.095, .095]) m.box([x, y, .004], [.012, .045, .02], { b: .003 }); });
  // weight belt
  m.on('hips').paint(NAVY, { soft: .6 }); m.loft([{ p: [0, .83, .02], r: [.545, .53] }, { p: [0, .835, .02], r: [.595, .585] }, { p: [0, .94, .03], r: [.625, .615] }, { p: [0, .945, .03], r: [.57, .56] }], { n: 16, cap: null, ph: .5, w: bel({ hips: 1 }, .35) });
  for (const a of [-62, -32, 32, 62, 118, 150, -118, -150]) m.at([Math.sin(a * Math.PI / 180) * .605, .885, .03 + Math.cos(a * Math.PI / 180) * .595], [0, a, 0], null, () => { m.paint(IRON, { soft: .3 }); m.box([0, 0, .02], [.15, .15, .09], { b: .025, w: Math.abs(a) < 90 ? { hips: .8, belly: .2 } : 'hips' }); });
  m.paint(BRASS, { soft: .5 }); m.at([0, .89, .645], [90, 0, 0], null, () => { m.lathe([[0, -.02], [.11, -.02], [.125, .02], [.11, .045], [.09, .035]], { n: 12, w: { hips: .7, belly: .3 } }); m.paint(CREAM, { glow: .25 }); m.lathe([[.09, .035], [0, .04]], { n: 12, w: { hips: .7, belly: .3 } }); m.paint(0xd8433b); m.at([0, .045, 0], [0, 35, 0], null, () => m.box([0, 0, -.03], [.016, .01, .08], { b: .003, w: { hips: .7, belly: .3 } })); });
  // corselet: brass collar plate with bolts
  m.on('chest').paint(BRASS, { soft: .6 }); m.at([0, 1.53, 0], null, [1, 1, .9], () => { m.lathe([[.40, -.06, BRASS2], [.50, -.03, BRASS], [.505, .02, BRIGHT], [.43, .08, BRASS], [.33, .15, BRASS], [.31, .20, BRASS2], [.25, .22]], { n: 16, ph: .5 }); m.paint(BRIGHT, { soft: .4 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + .31; m.ico([Math.cos(a) * .455, .055, Math.sin(a) * .455], .032, 0); } });
  // helmet
  m.on('head'); m.at([0, 1.99, .03], null, null, () => {
    m.paint(BRASS, { soft: .85 }); m.lathe([[.27, -.29, BRASS2], [.33, -.26, BRIGHT], [.335, -.215, BRASS2], [.355, -.19, BRASS], [.40, -.06, BRASS], [.405, .06, BRASS], [.365, .20, BRASS], [.27, .315, BRASS], [.14, .385, BRASS], [0, .40]], { n: 16, ph: .5 });
    m.paint(BRASS2, { soft: .4 }); m.tube([[0, .30, .27], [0, .42, .0], [0, .30, -.28], [0, .05, -.42]], .028, { n: 5, ref: [1, 0, 0] });
    // valve wheel on top
    m.paint(BRIGHT, { soft: .5 }); m.lathe([[.07, .38], [.06, .46], [.0, .47]], { n: 8 }); m.at([0, .48, 0], null, null, () => { m.paint(0xd8433b, { soft: .5 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = a + Math.PI / 4; m.tube([[Math.cos(a) * .10, 0, Math.sin(a) * .10], [Math.cos(b) * .10, 0, Math.sin(b) * .10]], .02, { n: 5, cap: null, ref: [0, 1, 0] }); } m.box([0, 0, 0], [.19, .02, .03], { b: .006 }); m.box([0, 0, 0], [.03, .02, .19], { b: .006 }); });
    const port = (r, z, big) => { m.paint(BRASS2, { soft: .5 }); m.lathe([[r * .9, z - .10, BRASS2], [r * 1.28, z - .06, BRASS], [r * 1.30, z, BRIGHT], [r * 1.18, z + .045, BRIGHT], [r * 1.0, z + .04, BRASS2], [r * .98, z + .005]], { n: big ? 14 : 10, ph: .5 }); m.paint(DEEP, { soft: .8, glow: .25 }); m.lathe([[r * .98, z + .005, DEEP], [r * .7, z + .03, big ? 0x1d4a63 : DEEP], [0, z + .045]], { n: big ? 14 : 10, ph: .5 }); m.paint(BRIGHT, { soft: .3 }); const nb = big ? 8 : 6; for (let i = 0; i < nb; i++) { const a = (i + .5) / nb * 6.283; m.ico([Math.cos(a) * r * 1.24, z + .02, Math.sin(a) * r * 1.24], big ? .026 : .02, 0); } };
    m.at([0, 0, 0], [90, 0, 0], null, () => port(.20, .385, 1)); for (const s of [1, -1]) m.at([0, .03, 0], [90, 78 * s, 0], null, () => { port(.10, .385); m.paint(BRASS); m.box([0, .425, 0], [.2, .018, .022], { b: .005 }); m.box([0, .425, 0], [.022, .018, .2], { b: .005 }); });
  });
  // the pair of eyes looking out
  m.on('eyes').paint(0xfaffff, { glow: 1, soft: .6 }); for (const s of [1, -1]) m.at([s * .066, 2.0, .468], [0, s * 8, 0], null, () => { m.paint(0xf7ffff, { glow: 1 }); m.at([0, 0, 0], [90, 0, 0], [1, 1, 1.35], () => m.lathe([[.046, -.01], [.044, .012], [0, .018]], { n: 8 })); m.paint(0x15263a, { glow: 1 }); m.at([-s * .008, -.004, .014], [90, 0, 0], [1, 1, 1.3], () => m.lathe([[.024, 0], [.022, .01], [0, .012]], { n: 7 })); });
  // tanks and hose
  m.on('chest'); m.mirror(() => { m.at([.175, 1.32, -.545], null, null, () => { m.paint(TEAL, { soft: .75 }); m.lathe([[0, -.36, dim(TEAL, .8)], [.11, -.33, TEAL], [.155, -.25, TEAL], [.155, -.1, CREAM], [.155, -.04, TEAL], [.155, .22, TEAL], [.11, .31, TEAL], [.04, .34]], { n: 10 }); m.paint(BRASS, { soft: .5 }); m.lathe([[.05, .32], [.055, .40], [0, .42]], { n: 6 }); m.lathe([[.158, .10], [.17, .105], [.17, .15], [.158, .155]], { n: 10 }); }); });
  m.paint(NAVY, { soft: .4 }); m.box([0, 1.34, -.45], [.42, .10, .12], { b: .03 }); m.box([0, 1.16, -.50], [.42, .06, .06], { b: .02 });
  m.tube([[.175, 1.70, -.54], [.19, 1.82, -.52], [.23, 1.95, -.46], [.24, 2.02, -.38], [.20, 2.06, -.30]], [.05, .055, .055, .055, .05], { n: 7, ws: ['chest', { chest: .4, ho1: .6 }, { ho1: .6, ho2: .4 }, { ho2: .5, head: .5 }, 'head'] });
  // arms
  m.mirror(() => {
    m.paint(SUIT, { soft: .8 }); limb(m, [.42, 1.53, 0], [.74, 1.16, -.05], [.82, .86, .04], [.19, .19], [.165, .165], [.15, .15], 'ua_', 'fa_', { col: SUIT, n: 10, s0: .02, sq: 2 });
    m.on('ua_').paint(BRASS, { soft: .5 }); m.at([.585, 1.38, -.02], [4, 0, 36], null, () => m.lathe([[.17, -.04, BRASS2], [.205, -.03, BRASS], [.205, .03, BRIGHT], [.17, .04]], { n: 10 }));
    m.on('fa_'); m.at([.805, .925, .022], [12, 0, 15], null, () => { m.paint(BRASS, { soft: .5 }); m.lathe([[.16, -.01], [.19, -.005], [.19, .045], [.14, .05]], { n: 10 }); m.paint(NAVY, { soft: .6 }); m.lathe([[.13, -.13], [.185, -.10], [.195, -.02], [.165, .0]], { n: 10 }); });
    fist(m, [.82, .78, .05], 1.35, NAVY, { fingers: 3, soft: .6 });
  });
  // legs and lead boots
  m.mirror(() => {
    m.paint(SUIT, { soft: .8 }); limb(m, [.24, .80, 0], [.27, .48, .03], [.28, .22, -.02], [.24, .25], [.205, .215], [.20, .21], 'th_', 'sh_', { col: SUIT, n: 10, s0: -.15, sq: 2.2 });
    m.on('sh_').paint(NAVY, { soft: .5 }); m.at([.28, .30, 0], null, [1, 1, 1.05], () => m.lathe([[.17, -.06], [.225, -.055], [.225, .02], [.18, .03]], { n: 10 }));
    m.on('foot_').paint(IRON, { soft: .45 }); m.loft([{ p: [.285, .13, -.20], r: [.13, .10] }, { p: [.285, .15, -.08], r: [.175, .135] }, { p: [.29, .14, .10], r: [.185, .125] }, { p: [.30, .115, .27], r: [.175, .10] }, { p: [.30, .095, .345], r: [.12, .07] }], { n: 8, sq: 3, cap: [.02, .02], ph: .5, ref: [0, 1, 0] });
    m.paint(DEEP, { soft: .3 }); m.box([.29, .03, .07], [.40, .06, .62], { b: .02 }); m.paint(BRASS, { soft: .5 }); m.loft([{ p: [.30, .118, .20], r: [.185, .115] }, { p: [.30, .118, .27], r: [.187, .112] }, { p: [.30, .10, .355], r: [.13, .08] }], { n: 8, sq: 3, cap: [null, .015], ph: .5, ref: [0, 1, 0] });
    m.paint(ROPE, { soft: .4 }); m.at([.287, .16, -.01], [0, 0, 0], null, () => m.box([0, .10, .0], [.33, .035, .26], { b: .014 }));
  });
  // spare chain hanging at the hip
  const link = (y, z, b, i) => m.at([-.525, y, z], [0, i % 2 ? 90 : 0, 0], null, () => { m.on(b).paint(i % 2 ? IRON2 : IRON, { soft: .4 }); for (const [a, c, d, e] of [[-.04, .055, .04, .055], [.04, .055, .045, -.055], [.045, -.055, -.045, -.055], [-.045, -.055, -.04, .055]]) m.tube([[a, c, 0], [d, e, 0]], .016, { n: 4, cap: [.006, .006], ref: [0, 0, 1] }); });
  ['hips', 'ch1', 'ch1', 'ch2', 'ch2', 'ch3', 'ch3'].forEach((b, i) => link(.92 - i * .085, .10 + i * .004, b, i));
  // anchor, along the grip
  m.on('wpn'); m.at([-.82, .78, .05], [0, -90, 0], null, () => anchor(m));
  return m;
}
const RI = [-.52, .02, .44], RR = [-128, 6, 0], LI = [.74, -.40, .16];
const back = { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], hp: [0, 0, 0], rp: RI, rr: RR, lp: LI, lr: [0, 0, 0] };
const clips = {
  ...common({ L: [.66, -.42, .24], R: [-.66, -.36, .28], down: .5, wob: 1.4 }),
  atk1: Object.assign(clip(.86, [[0, {}], [.22, { cr: [-18, -16, 0], sr: [-10, -6, 0], dr: [12, 12, 0], rp: [-.42, .56, -.02], rr: [-150, 0, 0], lp: [.62, .10, .40], hp: [0, .05, -.1] }, 'o'], [.34, { hr: [10, 0, 0], cr: [22, 12, 0], sr: [14, 6, 0], dr: [-20, -6, 0], rp: [-.24, -.06, .80], rr: [-20, 8, 0], lp: [.78, -.1, -.2], hp: [0, -.14, .16] }, 'i'], [.46, { hr: [10, 0, 0], cr: [20, 12, 0], sr: [13, 6, 0], rp: [-.24, -.08, .78], rr: [-14, 8, 0], hp: [0, -.15, .16] }], [.86, back]]), { hit: .34 }),
  atk2: Object.assign(clip(.84, [[0, {}], [.22, { hr: [0, -14, 0], cr: [0, -44, 0], sr: [0, -16, 0], dr: [0, 44, 0], rp: [-.88, .02, -.16], rr: [-14, -120, -30], lp: [.5, .1, .5], hp: [-.05, -.04, -.05] }, 'o'], [.34, { hr: [5, 14, 0], cr: [7, 26, 0], sr: [3, 10, 0], dr: [0, -30, 0], rp: [-.10, -.02, .86], rr: [4, 14, -80], lp: [.84, .05, -.05], hp: [0, -.08, .12] }, 'l'], [.44, { hr: [5, 18, 0], cr: [7, 50, 0], sr: [3, 14, 0], dr: [0, -50, 0], rp: [.30, .02, .72], rr: [4, 74, -80], lp: [.86, .08, -.14] }, 'o'], [.84, back]]), { hit: .32 }),
  // winds the anchor up over his head and lets go; both hands haul on the chain afterwards
  q: clip(1.15, [[0, {}], [.13, { cr: [-10, -50, 0], sr: [-6, -14, 0], dr: [4, 52, 0], rp: [-.78, .55, -.28], rr: [-120, -90, 0], lp: [.34, .22, .66], lr: [-90, 0, 0], hp: [0, -.02, -.12] }, 'o'], [.25, { hr: [8, 8, 0], cr: [18, 34, 0], sr: [10, 12, 0], dr: [-14, -34, 0], rp: [-.02, .16, .88], rr: [-10, 0, 0], lp: [.78, 0, -.1], lr: [0, 0, 0], hp: [0, -.10, .22], fl: [0, 0, -.12], fr: [0, 0, .26] }, 'i'], [.55, { hr: [4, 6, 0], cr: [10, 26, 0], sr: [6, 10, 0], dr: [-8, -26, 0], rp: [-.06, .06, .86], rr: [-10, 0, 0], lp: [.10, -.02, .70], lr: [-80, -30, 0], hp: [0, -.10, .10] }], [.75, { hr: [-4, 0, 0], cr: [-14, 6, 0], sr: [-10, 0, 0], dr: [12, 0, 0], rp: [-.26, -.08, .52], rr: [-20, 0, 0], lp: [.16, -.02, .76], lr: [-80, -20, 0], hp: [0, -.14, -.14] }], [.93, { cr: [-18, -10, 0], sr: [-10, 0, 0], rp: [-.24, .02, .74], lp: [.24, -.12, .44], hp: [0, -.14, -.18] }], [1.15, { ...back, fl: [0, 0, 0], fr: [0, 0, 0] }]]),
  e: clip(.7, [[0, {}], [.16, { cr: [-16, 0, 0], sr: [-12, 0, 0], dr: [-10, 0, 0], hp: [0, .05, .06], lp: [.80, .10, .20], lr: [-60, 40, 0], rp: [-.70, .16, .24], rr: [-112, -20, 0] }, 'o'], [.30, { cr: [16, 0, 0], sr: [10, 0, 0], dr: [6, 0, 0], hp: [0, -.14, 0], lp: [.40, -.32, .66], lr: [-50, -40, 0], rp: [-.56, .0, .42], rr: RR }, 'i'], [.44, { cr: [-6, 0, 0], sr: [-4, 0, 0], dr: [-6, 0, 0], hp: [0, .03, 0], lp: [.62, -.24, .56] }, 'b'], [.7, back]]),
  // whirlpool: spins with the anchor held out
  r: clip(.62, [[0, { b: [0, 0, 0], hr: [0, 0, 6], cr: [4, 0, 10], hp: [0, -.12, 0], rp: [-.98, .02, .12], rr: [0, -90, 0], lp: [.92, .10, .10], lr: [0, 60, 90], fl: [.14, .02, 0], fr: [-.14, 0, 0], a: [0, 0, 0] }], [.31, { b: [0, 180, 0], hr: [0, 0, -6], cr: [4, 0, -4], hp: [0, -.08, 0], fl: [.14, .0, 0], fr: [-.14, .03, 0] }, 'l'], [.62, { b: [0, 360, 0], hr: [0, 0, 6], cr: [4, 0, 10], hp: [0, -.12, 0], rp: [-.98, .02, .12], rr: [0, -90, 0], lp: [.92, .10, .10], fl: [.14, .02, 0], fr: [-.14, 0, 0] }, 'l']], { loop: true, legs: 0, in: .15, out: .25 }),
  item: clip(.55, [[0, {}], [.18, { cr: [-8, 40, 0], dr: [4, -30, 0], lp: [.66, .46, -.22], lr: [-150, 0, 0] }, 'o'], [.30, { cr: [12, -22, 0], dr: [-4, 16, 0], lp: [.28, .20, .84], lr: [-70, 0, 0] }, 'i'], [.55, { cr: [0, 0, 0], dr: [0, 0, 0], lp: LI, lr: [0, 0, 0] }]]),
  open: clip(.8, [[0, { cr: [18, 0, 0], sr: [12, 0, 0], hp: [0, -.12, -.05], lp: [.26, -.34, .72], lr: [-60, 0, 0] }], [.4, { cr: [22, 8, 0], sr: [12, 0, 0], hp: [0, -.15, -.05], lp: [.20, -.26, .76], lr: [-70, 0, 0] }], [.8, { cr: [18, 0, 0], sr: [12, 0, 0], hp: [0, -.12, -.05], lp: [.26, -.34, .72], lr: [-60, 0, 0] }]], { loop: true }),
  win: clip(1.7, [[0, { rp: RI, rr: RR, lp: LI, lr: [0, 0, 0] }], [.22, { cr: [10, 0, 0], hp: [0, -.16, 0], rp: [-.58, -.1, .4], rr: [-110, 0, 0], lp: [.6, -.3, .4] }], [.50, { cr: [-16, 0, 6], dr: [-14, 0, 0], hp: [0, .34, 0], rp: [-.62, .62, .1], rr: [-100, 0, 0], lp: [.66, .74, .1], lr: [-160, 0, 0], fl: [.08, .32, -.1], fr: [-.08, .34, -.06], tl: [30, 0, 0], tr: [30, 0, 0] }, 'o'], [.78, { cr: [14, 0, 0], sr: [6, 0, 0], dr: [-6, 0, 0], hp: [0, -.18, 0], rp: [-.66, .2, .3], rr: [-115, 0, 0], lp: [.76, .1, .3], lr: [-60, 0, 0], fl: [.06, 0, 0], fr: [-.06, 0, 0], tl: [0, 0, 0], tr: [0, 0, 0] }, 'i'], [1.05, { cr: [-4, 0, 0], sr: [0, 0, 0], hp: [0, .02, 0], lp: [.74, -.2, .3] }, 'b'], [1.7, { ...back, fl: [0, 0, 0], fr: [0, 0, 0] }]]),
};
export default {
  key: 'fathom', name: 'Fathom', bones, model, clips, height: 2.5, footLen: .34, elbow: [.65, -.3, -.7], stance: [1.12, .06, 18],
  gait: { speed: 4.6, stride: 1.75, duty: .54, lift: .17, bob: .05, lean: 9, twist: 13, roll: 10, shift: .10, push: 22, kick: 22, toe: 20, swing: [.36, .05], swingR: .2, settle: .04, breath: 1.6, width: 1.05, toeOut: 12 },
  carry: { idle: { rp: RI, rr: RR, lp: LI, lr: [0, 0, 0] }, run: { rp: [-.50, .06, .42], rr: [-136, 4, 0], lp: [.76, -.32, .20], lr: [-14, 0, 0] } },
  springs: [{ bones: ['belly'], tip: [0, -.02, .5], k: 260, c: 9, g: 0, max: 9, drag: 0 }, { bones: ['ch1', 'ch2', 'ch3'], tip: [0, -.18, 0], k: 34, c: 4, g: 12, max: 75 }, { bones: ['ho1', 'ho2'], tip: [0, .10, .1], k: 220, c: 14, g: 0, max: 14, drag: 0 }],
};
