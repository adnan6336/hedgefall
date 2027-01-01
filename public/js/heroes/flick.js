// FLICK — a chameleon pickpocket. Swivel eyes, curled tail, two hooked knives, one very long tongue.
import { Model, mixc, dim } from '../mesh.js';
import { clip, CX, clamp } from '../rig.js';
import { human, chain, fist, limb, common } from './kit.js';

const SKIN = 0xf0527c, SKIN2 = 0xc93a72, BELLY = 0xffd9b8, STRIPE = 0x29c7b7, CREST = 0xffa23a, SCARF = 0xffd23e, SCARF2 = 0xe8a51f, LEATHER = 0x5b3a4a, STEEL = 0xe6f0f5, STEEL2 = 0x9db4c4, DARK = 0x33223d;
const D = Math.PI / 180;
const tail = [[0, .68, -.20], [0, .60, -.40], [0, .58, -.62], [0, .66, -.83], [0, .83, -.97], [0, 1.04, -1.0]];
const bones = human({ hips: [.68, -.06], spine: [.82, -.05], chest: [1.0, .04], neck: [1.20, .14], head: [1.27, .22], sh: [.23, 1.13, .06], el: [.43, .89, -.06], wr: [.47, .66, .10], th: [.13, .66, -.06], kn: [.20, .43, .15], an: [.20, .24, -.10], wpn: 'R' },
  [...chain(['t1', 't2', 't3', 't4', 't5', 't6'], 'hips', tail), ['jaw', 'head', [0, 1.30, .30]], ['eyeL', 'head', [.17, 1.45, .32]], ['eyeR', 'head', [-.17, 1.45, .32]], ['wpnL', 'handL', [.47, .66, .10]], ...chain(['sc1', 'sc2', 'sc3'], 'chest', [[.10, 1.17, -.08], [.13, 1.10, -.28], [.14, 1.05, -.48]]), ...chain(['sd1', 'sd2', 'sd3'], 'chest', [[-.06, 1.15, -.10], [-.07, 1.04, -.27], [-.07, .96, -.43]])]);

function model() {
  const m = new Model(bones);
  const band = (i, k, n) => { const a = (k + .5) / n; const front = a > .17 && a < .34; return front ? BELLY : (i % 2 ? SKIN : SKIN); };
  // body: slim, hunched, cream belly
  m.paint(SKIN, { soft: .7 });
  m.loft([{ p: [0, .58, -.07], r: [.12, .11], w: 'hips' }, { p: [0, .66, -.07], r: [.175, .16], w: 'hips' }, { p: [0, .76, -.055], r: [.165, .15], w: { hips: .6, spine: .4 } }, { p: [0, .87, -.02], r: [.165, .15], w: 'spine' }, { p: [0, 1.0, .03], r: [.20, .17], w: { spine: .3, chest: .7 } }, { p: [0, 1.10, .07], r: [.215, .165], w: 'chest' }, { p: [0, 1.19, .12], r: [.15, .13], w: 'chest' }, { p: [0, 1.27, .19], r: [.115, .115], w: { neck: .7, head: .3 } }],
    { n: 12, cap: 0, ph: 0, colf: (i, k, n) => { const a = ((k + .5) / n * 360); if (a > 50 && a < 130) return BELLY; if ((i === 2 || i === 4) && (a > 190 && a < 350)) return STRIPE; return SKIN; } });
  // spine ridge
  m.paint(CREST, { soft: .2 }); for (const [y, z, w, s] of [[.74, -.235, 'hips', .8], [.86, -.19, 'spine', .95], [.98, -.16, 'chest', 1.05], [1.09, -.12, 'chest', .95]]) { m.skin = w; m.at([0, y, z], [-62, 0, 0], s, () => m.loft([{ p: [0, -.02, 0], r: [.022, .065] }, { p: [0, .09, -.03], r: .004 }], { n: 4, cap: 0 })); }
  // head: big wedge with a casque that sweeps up and back
  m.on('head').paint(SKIN, { soft: .65 });
  m.loft([{ p: [0, 1.36, -.02], r: [.12, .10] }, { p: [0, 1.38, .08], r: [.20, .175] }, { p: [0, 1.385, .22], r: [.235, .185] }, { p: [0, 1.36, .38], r: [.205, .15] }, { p: [0, 1.325, .53], r: [.14, .10] }, { p: [0, 1.30, .63], r: [.075, .06] }], { n: 10, cap: [.02, .02], ph: 0, ref: [0, 1, 0], colf: (i, k, n) => { const a = (k + .5) / n * 360; return a > 190 && a < 350 ? BELLY : i === 1 && (a < 60 || a > 120 && a < 180) ? STRIPE : SKIN; } });
  m.paint(SKIN2, { soft: .35 }); m.at([0, 1.52, .16], [0, -90, 0], null, () => m.extrude([[-.26, -.10], [.24, -.08], [.20, .03], [.02, .11], [-.18, .22], [-.31, .25], [-.35, .19], [-.32, .04]], .11, { inset: .036, rim: .25, rimCol: CREST }));
  m.mirror(() => { m.paint(CREST, { soft: .3 }); m.tube([[.05, 1.50, .52], [.13, 1.52, .40], [.19, 1.545, .22], [.14, 1.60, .05]], [.012, .026, .03, .016], { n: 5, cap: [.01, .01] }); m.paint(DARK, { soft: .2 }); m.box([.035, 1.345, .665], [.022, .016, .02], { b: .005 }); });
  // jaw with a smirk
  m.on('jaw').paint(BELLY, { soft: .6 }); m.loft([{ p: [0, 1.27, .16], r: [.17, .06] }, { p: [0, 1.255, .34], r: [.175, .065] }, { p: [0, 1.255, .50], r: [.125, .05] }, { p: [0, 1.262, .61], r: [.066, .032] }], { n: 8, cap: [.01, .012], ref: [0, 1, 0] });
  m.mirror(() => { m.on('head').paint(DARK, { soft: .2 }); m.tube([[.05, 1.292, .645], [.13, 1.29, .52], [.195, 1.30, .36], [.215, 1.345, .24]], [.007, .009, .009, .004], { n: 4 }); });
  // turret eyes: each on its own bone so they roam separately
  m.mirror((s, S) => {
    m.on('eye' + S); m.at([.17, 1.45, .32], [0, 58, 0], null, () => m.at([0, 0, 0], [90, 0, 0], null, () => {
      m.paint(SKIN2, { soft: .6 }); m.lathe([[.135, -.03, SKIN], [.13, .03, STRIPE], [.108, .075, SKIN2], [.085, .105, SKIN2], [.075, .115]], { n: 10 }); m.paint(0xfffbe8, { glow: .55, soft: .7 }); m.lathe([[.078, .105], [.062, .14], [0, .152]], { n: 10 }); m.paint(DARK, { glow: .6, soft: .4 }); m.lathe([[.036, .138], [.030, .160], [0, .166]], { n: 8 });
    }));
  });
  // tail: tapering, striped, ending in a spiral
  const pts = [[0, .70, -.10], ...tail.slice(1), [0, 1.18, -.90]], rad = [.125, .115, .10, .086, .074, .064, .056], tw = ['hips', { t1: .5, t2: .5 }, { t2: .5, t3: .5 }, { t3: .5, t4: .5 }, { t4: .5, t5: .5 }, { t5: .5, t6: .5 }, 't6'];
  m.paint(SKIN, { soft: .7 }); const fine = [], fr = [], fw = []; for (let i = 0; i < pts.length - 1; i++) for (const u of [0, .5]) { fine.push(pts[i].map((v, k) => v + (pts[i + 1][k] - v) * u)); fr.push(rad[i] + (rad[i + 1] - rad[i]) * u); const nm = ['hips', 't1', 't2', 't3', 't4', 't5', 't6']; fw.push(u ? nm[Math.min(6, i + 1)] : tw[i]); }
  for (let i = 0; i <= 11; i++) { const a = (28 + i * 40) * D, r = .175 * (1 - i / 13); fine.push([0, 1.12 + Math.sin(a) * r * 1.0, -.80 - Math.cos(a) * r]); fr.push(.054 * (1 - i / 15)); fw.push('t6'); }
  m.loft(fine.map((p, i) => ({ p, r: fr[i], w: fw[i], col: i % 4 === 2 ? STRIPE : SKIN })), { n: 7, cap: [0, .02], ref: [1, 0, 0] });
  // scarf: wrapped twice, two long ends
  m.on('chest').paint(SCARF, { soft: .5 }); for (const [y, z, r, t, c] of [[1.205, .125, .155, 24, SCARF], [1.165, .10, .175, 16, SCARF2]]) m.at([0, y, z], [t, 0, 0], null, () => { const q = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2; q.push([Math.cos(a) * r, .012 * Math.sin(a * 3), Math.sin(a) * r * .9]); } m.paint(c); m.tube(q, [...Array(11)].map((_, i) => .042 + .008 * (i % 2)), { n: 6, cap: null, ref: [0, 1, 0], w: { chest: .6, neck: .4 } }); });
  const rect = [[1, -1], [1, 1], [-1, 1], [-1, -1]].reverse();
  for (const [ns, p0, c, e] of [[['sc1', 'sc2', 'sc3'], [[.10, 1.18, -.06], [.13, 1.10, -.28], [.14, 1.05, -.48], [.14, 1.02, -.68]], SCARF, CREST], [['sd1', 'sd2', 'sd3'], [[-.06, 1.16, -.08], [-.07, 1.04, -.27], [-.07, .96, -.43], [-.07, .90, -.58]], SCARF2, CREST]]) {
    m.paint(c, { soft: .5 }); const L = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t); m.loft([{ p: p0[0], r: [.05, .02], w: 'chest' }, { p: L(p0[0], p0[1], .5), r: [.07, .014], w: ns[0] }, { p: p0[1], r: [.08, .012], w: { [ns[0]]: .5, [ns[1]]: .5 } }, { p: p0[2], r: [.088, .012], w: { [ns[1]]: .5, [ns[2]]: .5 } }, { p: L(p0[2], p0[3], .8), r: [.094, .012], w: ns[2], col: e }, { p: p0[3], r: [.094, .012], w: ns[2] }], { shape: rect, cap: 0, straight: true, ref: [0, 1, .3] });
  }
  // belt, pouches, chest strap
  m.on('hips').paint(LEATHER, { soft: .4 }); m.loft([{ p: [0, .675, -.068], r: [.165, .15] }, { p: [0, .68, -.068], r: [.198, .183] }, { p: [0, .735, -.062], r: [.19, .176] }, { p: [0, .74, -.06], r: [.155, .14] }], { n: 12, cap: null }); m.paint(CREST); m.box([0, .707, .125], [.07, .062, .025], { b: .012 });
  m.mirror(s => { m.paint(s > 0 ? 0x7a4e58 : LEATHER, { soft: .35 }); m.at([.205, .665, -.02], [0, 70, 0], null, () => { m.box([0, 0, 0], [.13, .13, .07], { b: .02 }); m.paint(CREST); m.box([0, .015, .038], [.03, .03, .015], { b: .005 }); }); });
  m.paint(LEATHER, { soft: .4 }); m.tube([[.17, 1.14, .13], [.10, 1.04, .212], [-.03, .92, .20], [-.13, .80, .10]], .024, { n: 5, ws: ['chest', 'chest', 'spine', { spine: .5, hips: .5 }], sq: 3 });
  // arms
  m.mirror(() => {
    m.paint(SKIN, { soft: .7 }); limb(m, [.19, 1.13, .06], [.43, .89, -.06], [.47, .68, .09], [.078, .082], [.058, .058], [.05, .05], 'ua_', 'fa_', { col: SKIN, n: 8, s0: -.05 }); m.on('ua_').ico([.215, 1.125, .055], [.095, .09, .095], 1);
    m.paint(STRIPE, { soft: .5 }); m.at([.31, 1.01, .0], [22, 0, 42], null, () => m.lathe([[.066, -.02], [.073, -.015], [.073, .015], [.066, .02]], { n: 8 }));
    m.on('fa_').paint(LEATHER, { soft: .5 }); m.at([.458, .755, .035], [35, 0, 10], null, () => { m.lathe([[.055, -.065], [.072, -.05], [.068, .06], [.054, .075]], { n: 8 }); m.paint(CREST); m.lathe([[.069, -.016], [.078, -.012], [.078, .008], [.069, .012]], { n: 8 }); });
    fist(m, [.47, .64, .10], .66, SKIN, { fingers: 3 });
  });
  // digitigrade legs: thigh, shin, long raised foot with splayed toes
  m.mirror(() => {
    m.paint(SKIN, { soft: .7 }); limb(m, [.12, .67, -.07], [.20, .43, .15], [.20, .24, -.10], [.105, .125], [.07, .07], [.046, .046], 'th_', 'sh_', { col: SKIN, r1: [.098, .115], r2: [.052, .055], n: 8, s0: -.05, stripe: STRIPE });
    m.on('foot_').paint(SKIN, { soft: .6 }); m.loft([{ p: [.20, .255, -.115], r: [.045, .042] }, { p: [.20, .17, -.05], r: [.045, .045] }, { p: [.20, .075, .03], r: [.062, .05] }, { p: [.20, .045, .08], r: [.07, .04] }], { n: 8, cap: [.02, .02] });
    m.paint(LEATHER, { soft: .5 }); m.at([.20, .165, -.045], [40, 0, 0], null, () => m.lathe([[.05, -.045], [.06, -.035], [.058, .03], [.047, .04]], { n: 8 }));
    for (const [x, a] of [[-.05, -16], [.012, 4], [.066, 24]]) m.at([.20 + x, .038, .07], [0, a, 0], null, () => { m.paint(SKIN, { soft: .6 }); m.tube([[0, .008, -.02], [0, .012, .07], [0, -.006, .15]], [.032, .034, .028], { n: 6, cap: [0, .01] }); m.paint(CREST); m.tube([[0, -.002, .15], [0, -.018, .20]], [.018, .004], { n: 5, cap: 0 }); });
  });
  // hooked knives
  const knife = () => { m.paint(LEATHER, { soft: .4 }); m.tube([[0, 0, -.12], [0, 0, .09]], .026, { n: 6 }); m.paint(CREST); m.ico([0, 0, -.135], .032, 0); m.box([0, 0, .10], [.035, .12, .03], { b: .01 }); m.at([0, 0, .11], [0, -90, 0], null, () => { m.paint(STEEL, { soft: .15 }); m.extrude([[0, .035], [.10, .055], [.24, .05], [.36, .01], [.45, -.075], [.34, -.045], [.22, -.03], [.10, -.035], [0, -.03]].map(p => [p[0], p[1]]), .035, { inset: .017, rim: .1, rimCol: STEEL2 }); }); };
  m.on('wpn'); m.at([-.47, .64, .10], null, null, knife); m.on('wpnL'); m.at([.47, .64, .10], null, null, knife);
  return m;
}
const RI = [-.40, -.36, .30], LI = [.40, -.34, .34], RR = [-12, 18, 0], LR = [-18, -22, 0];
const back = { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], hp: [0, 0, 0], rp: RI, rr: RR, lp: LI, lr: LR, b: [0, 0, 0] };
const clips = {
  ...common({ L: [.36, -.42, .14], R: [-.36, -.40, .16], down: .44 }),
  // right slash, left slash, both
  atk1: Object.assign(clip(.40, [[0, {}], [.09, { cr: [4, -38, 0], sr: [0, -12, 0], dr: [0, 42, 0], rp: [-.48, .10, -.10], rr: [-30, -100, -50], lp: [.30, -.16, .40], hp: [0, 0, -.05] }, 'o'], [.16, { cr: [10, 30, 0], sr: [4, 12, 0], dr: [-4, -34, 0], rp: [.10, -.12, .62], rr: [10, 40, -80], lp: [.44, -.2, .02], hp: [0, -.05, .14] }, 'l'], [.22, { cr: [10, 42, 0], sr: [4, 14, 0], dr: [-4, -44, 0], rp: [.24, -.16, .50], rr: [10, 80, -80], hp: [0, -.05, .12] }, 'o'], [.40, back]]), { hit: .15 }),
  atk2: Object.assign(clip(.40, [[0, {}], [.09, { cr: [4, 38, 0], sr: [0, 12, 0], dr: [0, -42, 0], lp: [.48, .12, -.10], lr: [-30, 100, 50], rp: [-.30, -.16, .40], hp: [0, 0, -.05] }, 'o'], [.16, { cr: [10, -30, 0], sr: [4, -12, 0], dr: [-4, 34, 0], lp: [-.10, -.12, .62], lr: [10, -40, 80], rp: [-.44, -.2, .02], hp: [0, -.05, .14] }, 'l'], [.22, { cr: [10, -42, 0], sr: [4, -14, 0], dr: [-4, 44, 0], lp: [-.24, -.16, .50], lr: [10, -80, 80], hp: [0, -.05, .12] }, 'o'], [.40, back]]), { hit: .15 }),
  atk3: Object.assign(clip(.46, [[0, {}], [.12, { cr: [-22, 0, 0], sr: [-10, 0, 0], dr: [20, 0, 0], rp: [-.38, .40, -.02], rr: [-120, 0, 0], lp: [.38, .40, -.02], lr: [-120, 0, 0], hp: [0, .16, -.02], fl: [0, .12, -.1], fr: [0, .16, .06] }, 'o'], [.21, { hr: [14, 0, 0], cr: [28, 0, 0], sr: [14, 0, 0], dr: [-26, 0, 0], rp: [.06, -.28, .52], rr: [20, 26, 0], lp: [-.06, -.28, .52], lr: [20, -26, 0], hp: [0, -.12, .20], fl: [0, 0, .12], fr: [0, 0, -.1] }, 'i'], [.28, { hr: [14, 0, 0], cr: [26, 0, 0], rp: [.10, -.32, .46], lp: [-.10, -.32, .46], hp: [0, -.12, .20] }], [.46, { ...back, fl: [0, 0, 0], fr: [0, 0, 0] }]]), { hit: .20 }),
  q: clip(.42, [[0, {}], [.14, { hp: [0, -.20, 0], hr: [16, 0, 0], cr: [22, 0, 0], sr: [10, 0, 0], dr: [-18, 0, 0], rp: [.10, -.06, .40], rr: [-60, 60, 0], lp: [-.10, .02, .42], lr: [-60, -60, 0] }, 'o'], [.42, { ...back }]]),
  // tongue zip: throws the head forward, mouth open, then is dragged along
  e: clip(.5, [[0, { b: [0, 0, 0] }], [.08, { cr: [-14, 0, 0], dr: [-16, 0, 0], hp: [0, .02, -.08], b: [.3, 0, 0], rp: [-.42, -.24, -.1], lp: [.42, -.24, -.1] }, 'o'], [.15, { hr: [14, 0, 0], cr: [16, 0, 0], sr: [10, 0, 0], dr: [-22, 0, 0], hp: [0, -.06, .16], b: [1, 0, 0], rp: [-.46, -.20, -.30], rr: [30, 170, 0], lp: [.46, -.20, -.30], lr: [30, -170, 0] }, 'o'], [.40, { hr: [34, 0, 0], cr: [10, 0, 0], sr: [6, 0, 0], dr: [-40, 0, 0], hp: [0, .06, .10], b: [1, 0, 0], rp: [-.46, -.14, -.36], lp: [.46, -.14, -.36], fl: [0, .16, -.34], fr: [0, .22, -.46], tl: [60, 0, 0], tr: [60, 0, 0] }], [.5, { ...back, fl: [0, 0, 0], fr: [0, 0, 0], tl: [0, 0, 0], tr: [0, 0, 0] }]], { legs: .2, in: .04 }),
  r: clip(.30, [[0, { b: [0, 0, 0], hr: [14, 0, 0], cr: [10, 0, 0], dr: [-10, 0, 0], hp: [0, -.02, 0], rp: [-.60, -.06, .10], rr: [0, -80, -40], lp: [.60, -.06, .10], lr: [0, 80, 40], fl: [.04, .06, .1], fr: [-.04, .14, -.16] }], [.30, { b: [0, 360, 0], hr: [14, 0, 0], cr: [10, 0, 0], dr: [-10, 0, 0], hp: [0, -.02, 0], rp: [-.60, -.06, .10], lp: [.60, -.06, .10], fl: [.04, .06, .1], fr: [-.04, .14, -.16] }, 'l']], { loop: true, legs: 0, in: .05, out: .15 }),
  item: clip(.42, [[0, {}], [.13, { cr: [-10, 40, 0], dr: [4, -34, 0], lp: [.40, .34, -.16], lr: [-150, 0, 0] }, 'o'], [.23, { cr: [14, -26, 0], dr: [-6, 20, 0], lp: [.12, .10, .60], lr: [-70, 0, 0] }, 'i'], [.42, back]]),
  open: clip(.5, [[0, { cr: [22, 0, 0], sr: [10, 0, 0], dr: [4, 0, 0], hp: [0, -.10, 0], lp: [.12, -.30, .48], lr: [-60, 0, 0], rp: [-.12, -.26, .48], rr: [-60, 0, 0] }], [.25, { cr: [24, 6, 0], sr: [10, 0, 0], dr: [4, -6, 0], hp: [0, -.12, 0], lp: [.10, -.22, .52], rp: [-.14, -.34, .44] }], [.5, { cr: [22, 0, 0], sr: [10, 0, 0], dr: [4, 0, 0], hp: [0, -.10, 0], lp: [.12, -.30, .48], rp: [-.12, -.26, .48] }]], { loop: true }),
  win: clip(1.5, [[0, { rp: RI, rr: RR, lp: LI, lr: LR, b: [0, 0, 0] }], [.18, { hp: [0, -.18, 0], cr: [18, 0, 0], rp: [-.4, -.3, .1], lp: [.4, -.3, .1] }], [.62, { hp: [0, .56, 0], hr: [-10, 0, 0], cr: [-10, 0, 0], b: [.4, 360, 0], rp: [-.46, .30, .06], rr: [-90, 0, 0], lp: [.46, .30, .06], lr: [-90, 0, 0], fl: [.05, .52, .1], fr: [-.05, .56, -.1] }, 'o'], [.86, { hp: [0, -.16, 0], cr: [16, 0, 0], sr: [6, 0, 0], dr: [-10, 0, 0], b: [0, 360, 0], rp: [-.52, -.1, .1], rr: [-10, -60, 0], lp: [.52, -.1, .1], lr: [-10, 60, 0], fl: [.08, 0, 0], fr: [-.08, 0, 0] }, 'i'], [1.1, { hp: [0, -.02, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [-6, 0, 14], b: [.35, 360, 0] }], [1.499, { ...back, b: [0, 360, 0], fl: [0, 0, 0], fr: [0, 0, 0] }]]),
};
const T_IDLE = [14, 6, -2, -6, -6, 0], T_RUN = [20, 8, 0, -4, 2, 4];
export default {
  key: 'flick', name: 'Flick', bones, model, clips, height: 1.8, size: 1.14, footLen: .10, elbow: [.6, -.2, -.8], stance: [1.05, .10, 16], kneeOut: .15,
  gait: { speed: 5.8, stride: 2.0, duty: .40, lift: .20, bob: .05, lean: 26, twist: 13, roll: 4, shift: .03, push: 34, kick: 46, toe: 10, swing: [.10, .10], swingR: .4, settle: .10, breath: 2.6, width: .7, toeOut: 6 },
  carry: { idle: { rp: RI, rr: RR, lp: LI, lr: LR }, run: { rp: [-.44, -.16, -.26], rr: [16, -168, 0], lp: [.44, -.16, -.26], lr: [16, 168, 0] } },
  extra(r, P) {
    const e = (o, x, y, z) => o.setFromEuler(r._eu.set(x * D, y * D, z * D)), t = r.time, id = r.id, W = r.run;
    for (let i = 0; i < 6; i++) e(r.lq[id['t' + (i + 1)]], T_IDLE[i] * (1 - W) + T_RUN[i] * W + Math.sin(t * 2.1 - i * .7) * 2.5 * (1 - W), Math.sin(t * 1.7 - i * .75) * (6 + i * 1.2) * (1 - W * .4) + Math.sin(r.phase * 6.283 - i * .8) * 9 * W, 0);
    // each eye looks somewhere of its own, in quick jumps
    const look = (s, k) => { const n = Math.floor(t * s + k), u = Math.min(1, (t * s + k - n) * 9), h = q => { const v = Math.sin(q * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v) - .5; }; return [(h(n - 1) + (h(n) - h(n - 1)) * u) * 44, (h(n + 50) + (h(n + 51) - h(n + 50)) * u) * 70]; };
    const a = look(.8, .3), b = look(.93, 7.7), f = 1 - W * .7; e(r.lq[id.eyeL], a[0] * f, a[1] * f - 22 * W, 0); e(r.lq[id.eyeR], b[0] * f, b[1] * f + 22 * W, 0);
    e(r.lq[id.jaw], clamp(P[CX.b], 0, 1) * 34 + (1 - W) * Math.max(0, Math.sin(t * .9)) * 2, 0, 0);
  },
  springs: [{ bones: ['t1', 't2', 't3', 't4', 't5', 't6'], tip: [0, .14, .10], k: 130, c: 11, g: 0, max: 26, floor: .12 }, { bones: ['sc1', 'sc2', 'sc3'], tip: [0, -.03, -.20], k: 26, c: 5, g: 7, max: 80, drag: .8 }, { bones: ['sd1', 'sd2', 'sd3'], tip: [0, -.06, -.15], k: 26, c: 5, g: 8, max: 80, drag: .8 }],
};
