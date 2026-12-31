// GNOMON — a walking sundial. Warm carved stone over a dark core, gold trim, a sun of rays behind his head, glowing sand.
import { Model, mixc } from '../mesh.js';
import { clip } from '../rig.js';
import { Vector3 } from 'three';
import { human, chain, fist, limb, common, plate, gem, ray, teeth, star, bar, METAL } from './kit.js';

const STONE = 0xcf6640, HI = 0xe7834f, LO = 0x9b4438, EDGE = 0xffb27a, CORE = 0x35284a, CORE2 = 0x594470, CREAM = 0xf5dfb8, PALE = 0xfff4da, GOLD = 0xf7b93d, GOLD2 = 0xc47c2b, TEAL = 0x3fe8ce, TEAL2 = 0xc9fff2, NAVY = 0x2b3d8a, NAVY2 = 0x3d56b4;
const DIAL = [0, 1.93, -.25], TILT = 64, AXIS = new Vector3(0, Math.cos(TILT * Math.PI / 180), Math.sin(TILT * Math.PI / 180));
const bones = human({ hips: [.94], spine: [1.12], chest: [1.36], neck: [1.80, .08], head: [1.88, .12], sh: [.60, 1.66, 0], el: [.79, 1.24, -.04], wr: [.86, .84, .05], th: [.25, .90, 0], kn: [.29, .54, .03], an: [.30, .17, -.03], wpn: 'R' },
  [...chain(['tf1', 'tf2'], 'hips', [[0, .90, .31], [0, .64, .36]]), ...chain(['tb1', 'tb2'], 'hips', [[0, .90, -.29], [0, .62, -.33]]), ['eyes', 'head', [0, 2.06, .39]], ['dial', 'chest', DIAL]]);

const metal = (m, c, soft = .45) => m.paint(c, { soft, ...METAL });
const slab = (m, c, s, o = {}) => m.box(c, s, { edge: EDGE, ...o }); // a stone block with worn, lighter edges
function model() {
  const m = new Model(bones);
  // ---- the dark core that shows between the stones
  m.paint(CORE, { soft: .5 }); m.loft([{ p: [0, .80, 0], r: [.27, .22], w: 'hips' }, { p: [0, .94, 0], r: [.31, .25], w: 'hips' }, { p: [0, 1.08, 0], r: [.25, .21], w: { hips: .5, spine: .5 } }, { p: [0, 1.2, 0], r: [.27, .22], w: 'spine' }, { p: [0, 1.36, 0], r: [.40, .27], w: 'chest' }], { n: 10, cap: 0 });
  // belly: three rows of dark stone, then ribs of the warm one
  m.on('spine'); m.mirror(() => { m.paint(CORE2, { soft: .25 }); m.box([.075, 1.235, .235], [.135, .105, .07], { b: .022, edge: 0x7c659a }); m.box([.07, 1.12, .225], [.125, .10, .07], { b: .022, edge: 0x7c659a }); m.paint(STONE, { soft: .3 }); m.at([.245, 1.22, .03], [0, 0, -10], null, () => slab(m, [0, 0, 0], [.19, .12, .42], { b: .04 })); m.paint(LO, { soft: .3 }); m.at([.225, 1.095, .02], [0, 0, -4], null, () => m.box([0, 0, 0], [.17, .085, .38], { b: .03, edge: STONE })); });

  // ---- chest: a broad block that narrows to the waist, two carved breast plates, the hourglass between them
  m.on('chest').paint(STONE, { soft: .3 });
  m.loft([{ p: [0, 1.27, -.01], r: [.34, .25], col: LO }, { p: [0, 1.36, .0], r: [.47, .315], col: STONE }, { p: [0, 1.55, .0], r: [.60, .35], col: STONE }, { p: [0, 1.70, -.02], r: [.62, .33], col: HI }, { p: [0, 1.80, -.04], r: [.50, .27], col: HI }, { p: [0, 1.86, -.04], r: [.27, .21], col: HI }], { n: 10, sq: 4, cap: [.01, .01], ph: .5 });
  m.mirror(() => {
    m.paint(HI, { soft: .18 }); m.at([.355, 1.515, .325], [-9, 17, 0], null, () => { m.extrude([[-.205, -.17], [.02, -.245], [.215, -.10], [.25, .12], [.14, .235], [-.10, .235], [-.205, .13]], .13, { inset: .042, rim: .25, rimCol: EDGE });
      metal(m, GOLD, .3); for (const [x, y, w] of [[.045, .115, .20], [.06, .055, .14], [.075, -.005, .085]]) bar(m, [x, y, .068], [w, .028, .024]); });
    m.on('chest').paint(LO, { soft: .3 }); m.at([.50, 1.40, -.02], [0, 0, 24], null, () => slab(m, [0, 0, 0], [.13, .26, .40], { b: .045, edge: STONE })); // flank
  });
  // the niche and the hourglass
  m.paint(0x2a1b33, { soft: .2 }); m.box([0, 1.52, .30], [.33, .56, .12], { b: .03 });
  m.at([0, 1.31, .385], null, null, () => {
    metal(m, GOLD, .5); for (const y of [0, .42]) m.lathe([[0, y - .035], [.135, y - .035], [.16, y - .02], [.17, y], [.16, y + .02], [.135, y + .035], [0, y + .035]], { n: 9 }); for (const x of [-.14, .14]) { m.tube([[x, 0, .045], [x, .42, .045]], .021, { n: 5, cap: null }); m.ico([x, .21, .045], .034, 0); }
    m.paint(TEAL, { glow: .95, soft: .7 }); m.lathe([[.112, .035], [.122, .09], [.088, .15], [.022, .205], [.022, .215], [.06, .26]], { n: 8 }); m.paint(TEAL2, { glow: .82, soft: .7 }); m.lathe([[.06, .26], [.112, .33], [.118, .385]], { n: 8 });
  });
  // collar
  metal(m, GOLD, .4); m.tube(Array.from({ length: 10 }, (_, i) => { const a = (-125 + i * 250 / 9) * Math.PI / 180; return [Math.sin(a) * .315, 1.835 + (1 - Math.cos(a)) * .045, .02 + Math.cos(a) * .27]; }), .042, { n: 5, cap: .01 });
  m.at([0, 1.80, .315], [-14, 0, 0], null, () => gem(m, .042, TEAL, GOLD));

  // ---- the sundial on his back: dish, hour marks, rays like a sun, a hand that goes round
  m.paint(LO, { soft: .25 }); slab(m, [0, 1.60, -.33], [.46, .40, .20], { b: .06, edge: STONE }); metal(m, GOLD2, .3); m.box([0, 1.74, -.38], [.20, .30, .14], { b: .035 }); m.at([0, 1.52, -.435], [0, 180, 0], null, () => gem(m, .06, TEAL, GOLD));
  m.at(DIAL, [TILT, 0, 0], null, () => {
    metal(m, GOLD, .5); m.lathe([[0, -.055, CORE], [.36, -.06, GOLD2], [.58, -.045, GOLD2], [.655, -.015, GOLD], [.665, .025, GOLD], [.63, .055, GOLD], [.575, .045, GOLD]], { n: 24 });
    m.paint(CREAM, { soft: .4 }); m.lathe([[.575, .045, PALE], [.55, .03, CREAM], [.40, .022, CREAM], [.385, .022, HI]], { n: 24 }); metal(m, GOLD, .3); m.lathe([[.40, .022], [.392, .042], [.355, .042], [.345, .02]], { n: 24 }); m.paint(HI, { soft: .4 }); m.lathe([[.35, .02, HI], [0, .012]], { n: 12 });
    for (let i = 0; i < 12; i++) { m.paint(i % 3 ? CORE2 : NAVY, { soft: .2 }); m.at([0, .04, 0], [0, i * 30, 0], null, () => bar(m, [0, 0, .487], [i % 3 ? .026 : .062, .024, i % 3 ? .075 : .115])); }
    for (let i = 0; i < 12; i++) { const c = Math.cos(i * 30 * Math.PI / 180); if (c > .3) continue; m.at([0, .004, 0], [0, i * 30, 0], null, () => m.at([0, 0, .635], [90, 0, 0], null, () => { metal(m, i % 2 ? GOLD2 : GOLD, .1); ray(m, i % 2 ? .13 : .19, i % 2 ? .15 : .28, .055, { rim: GOLD }); })); }
    m.on('dial').paint(TEAL, { glow: .95, soft: .1 }); m.at([0, .052, 0], [90, 0, 0], null, () => m.extrude([[-.028, -.08], [.028, -.08], [.036, .22], [0, .37], [-.036, .22]], .016, { inset: .006, rim: .4 })); m.on('chest'); metal(m, GOLD, .4); m.lathe([[.07, .02], [.07, .07], [.03, .095], [0, .095]], { n: 8 });
  });

  // ---- head: a stone helmet, a pale carved mask, a square beard, and the fin that gives him his name
  m.on('head').paint(STONE, { soft: .3 });
  m.loft([{ p: [0, 1.86, .10], r: [.19, .18], col: LO }, { p: [0, 1.94, .11], r: [.245, .235], col: STONE }, { p: [0, 2.08, .11], r: [.268, .25], col: STONE }, { p: [0, 2.20, .10], r: [.245, .235], col: HI }, { p: [0, 2.285, .075], r: [.16, .155], col: HI }], { n: 10, sq: 3.2, cap: [.01, .02], ph: .5 });
  m.paint(0x24172e, { soft: .2 }); m.box([0, 2.055, .325], [.40, .13, .08], { b: .02 }); // the shadow behind the eyes
  // mask: nose and cheeks in one piece, brow above
  m.paint(CREAM, { soft: .15 }); m.at([0, 1.985, .355], [4, 0, 0], null, () => { m.extrude([[-.035, .15], [.035, .15], [.05, .045], [.19, .06], [.205, -.02], [.13, -.115], [0, -.135], [-.13, -.115], [-.205, -.02], [-.19, .06], [-.05, .045]], .10, { inset: .024, rim: .2, rimCol: PALE }); m.paint(PALE, { soft: .1 }); m.loft([{ p: [0, .14, .045], r: [.026, .03] }, { p: [0, .02, .075], r: [.036, .045] }, { p: [0, -.025, .055], r: [.04, .03] }], { n: 5, cap: 0 }); });
  m.paint(CORE, { soft: .2 }); m.box([0, 1.905, .408], [.15, .022, .03], { b: .006 });
  m.mirror(() => {
    m.on('eyes').paint(TEAL, { glow: 1, soft: .1 }); m.at([.115, 2.062, .372], [0, 12, 0], null, () => m.extrude([[-.062, -.026], [.048, -.032], [.072, .036], [-.052, .012]], .03));
    m.on('head').paint(HI, { soft: .2 }); m.at([.125, 2.135, .36], [10, 16, 11], null, () => slab(m, [0, 0, 0], [.27, .085, .13], { b: .026 })); // brow
    m.paint(STONE, { soft: .25 }); m.at([.255, 1.985, .17], [0, 0, -5], null, () => slab(m, [0, 0, 0], [.075, .25, .27], { b: .026 })); metal(m, GOLD, .3); m.at([.30, 2.03, .15], [0, 90, 0], null, () => { m.at([0, 0, 0], [90, 0, 0], null, () => m.lathe([[.085, -.02], [.085, .022], [.05, .035], [0, .035]], { n: 8 })); });
  });
  metal(m, GOLD, .3); m.at([0, 2.165, .372], [-8, 0, 0], null, () => gem(m, .036, TEAL, GOLD)); 
  for (const [x, l] of [[-.10, .10], [0, .15], [.10, .10]]) { m.paint(x ? CREAM : PALE, { soft: .2 }); m.at([x, 1.865 - l / 2 + .03, .365], [-8, x * 60, 0], null, () => m.box([0, 0, 0], [.092, l, .085], { b: .02, edge: PALE })); } // beard
  // fin: a gold frame round a pale blade
  metal(m, GOLD, .15); m.at([0, 2.22, .06], [0, 90, 0], null, () => { m.extrude([[-.30, -.02], [.27, -.02], [.235, .06], [-.13, .52], [-.235, .575], [-.30, .54]], .085, { inset: .02, rim: .4, rimCol: GOLD }); m.paint(CREAM, { soft: .1 }); m.extrude([[-.235, .05], [.165, .05], [-.155, .43], [-.235, .47]], .112, { inset: .012, rim: .6, rimCol: PALE }); });

  // ---- arms: a two-part shoulder with a gold rim, a dark upper arm, a gauntlet that widens to the wrist
  m.mirror(() => {
    limb(m, [.60, 1.66, 0], [.79, 1.24, -.04], [.86, .84, .05], [.15, .15], [.12, .12], [.12, .12], 'ua_', 'fa_', { col: CORE, col2: CORE, n: 8, s0: -.05 });
    const W = { chest: .3, ua_: .7 }; m.skin = W;
    m.at([.695, 1.655, -.005], [4, 0, -20], [1, 1, 1.06], () => {
      m.paint(STONE, { soft: .22 }); plate(m, [[.215, -.02], [.31, -.10], [.335, -.215]], -180, 180, { n: 11, t: .05, rim: GOLD, rr: .024, cols: [LO, STONE], in: CORE });
      m.paint(HI, { soft: .22 }); plate(m, [[.001, .215], [.13, .195], [.255, .115], [.335, -.01], [.345, -.075]], -180, 180, { n: 11, t: .05, rim: GOLD, rr: .03, cols: [HI, HI, HI, STONE], in: null });
      m.at([.24, .135, 0], [0, 90, 0], null, () => m.at([0, 0, 0], [-52, 0, 0], null, () => { metal(m, GOLD, .15); m.extrude(star(.078, .13, 8), .035); m.at([0, 0, .012], null, null, () => gem(m, .046, TEAL, GOLD, { n: 8 })); }));
    });
    m.on('ua_'); metal(m, GOLD2, .4); m.at([.755, 1.335, -.027], [2, 0, 24], null, () => m.lathe([[.115, -.04], [.15, -.03], [.15, .03], [.115, .04]], { n: 8 }));
    m.on('fa_').paint(STONE, { soft: .25 });
    m.loft([{ p: [.79, 1.215, -.035], r: [.135, .15], col: LO }, { p: [.80, 1.14, -.02], r: [.185, .20], col: STONE }, { p: [.835, .98, .02], r: [.235, .25], col: HI }, { p: [.85, .90, .038], r: [.235, .25], col: HI }, { p: [.856, .865, .045], r: [.16, .17], col: LO }], { n: 10, sq: 3.2, cap: 0, ph: .5 });
    metal(m, GOLD, .35); m.at([.851, .895, .04], [9, 0, 7], [1, 1, 1.06], () => m.lathe([[.215, -.045], [.268, -.034], [.268, .028], [.225, .045]], { n: 10 })); m.at([.797, 1.16, -.022], [9, 0, 7], null, () => m.lathe([[.165, -.03], [.212, -.02], [.212, .02], [.165, .03]], { n: 8 }));
    m.paint(HI, { soft: .15 }); m.at([1.045, 1.035, .01], [0, 90, 0], null, () => { m.at([0, 0, 0], [8, 0, 0], null, () => { m.extrude([[-.085, -.10], [.085, -.10], [.10, .04], [0, .20], [-.10, .04]], .07, { inset: .022, rim: .3, rimCol: EDGE }); m.at([0, .0, .03], null, null, () => gem(m, .045, TEAL, GOLD, { n: 6 })); }); });
    fist(m, [.86, .80, .05], 1.3, CORE2, { fingers: 3, soft: .3 }); m.on('hand_').paint(HI, { soft: .2 }); m.at([.965, .765, .05], [0, 0, 6], null, () => slab(m, [0, 0, 0], [.065, .16, .27], { b: .022 })); if (m.S === 'L') { m.paint(CORE, { soft: .2 }); m.ico([.85, .735, .05], [.05, .05, .13], 0); } // back of the hand; the empty one is closed
  });

  // ---- belt with a clock for a buckle, plates over the hips, a cloth front and back
  m.on('hips'); metal(m, GOLD, .4); m.loft([{ p: [0, .895, 0], r: [.335, .275] }, { p: [0, .905, 0], r: [.385, .32] }, { p: [0, 1.0, 0], r: [.37, .305] }, { p: [0, 1.01, 0], r: [.31, .25] }], { n: 10, cap: null });
  m.paint(NAVY, { soft: .3 }); m.loft([{ p: [0, .93, 0], r: [.394, .329] }, { p: [0, .97, 0], r: [.390, .325] }], { n: 10, cap: null });
  m.at([0, .955, .335], [-4, 0, 0], null, () => { metal(m, GOLD, .15); m.extrude(teeth(.125, .158, 10, .42), .06); m.paint(CREAM, { soft: .1 }); m.at([0, 0, .03], [90, 0, 0], null, () => m.lathe([[.10, 0], [.092, .014], [0, .014]], { n: 14 })); m.paint(NAVY); bar(m, [0, .03, .05], [.02, .075, .012]); m.at([.02, 0, .05], [0, 0, -90], null, () => bar(m, [0, .012, 0], [.02, .055, .012])); metal(m, GOLD); m.ico([0, 0, .05], .02, 0); });
  m.mirror(() => { m.skin = { hips: .55, th_: .45 }; m.at([.03, 0, 0], null, null, () => { m.paint(STONE, { soft: .22 }); plate(m, [[.33, .94], [.385, .80], [.40, .68]], 42, 138, { n: 5, t: .05, rim: GOLD, rr: .022, sides: 1, cols: [HI, STONE], in: CORE }); }); m.on('hips'); m.at([.235, .905, .245], [0, 24, 0], null, () => { m.paint(HI, { soft: .2 }); m.extrude([[-.085, .03], [.085, .03], [.085, -.12], [0, -.20], [-.085, -.12]], .06, { inset: .02, rim: .3, rimCol: EDGE }); }); });
  for (const [a, b, z, dz, w] of [['tf1', 'tf2', .33, .05, .145], ['tb1', 'tb2', -.30, -.05, .19]]) {
    const sh = [[1, -1], [1, 1], [-1, 1], [-1, -1]].reverse(), s = Math.sign(z), W = (y) => y > .85 ? 'hips' : y > .7 ? a : y > .6 ? { [a]: .5, [b]: .5 } : b;
    m.paint(NAVY, { soft: .4 }); m.loft([[.92, 0, 1, NAVY2], [.80, .5, 1.05, NAVY], [.66, 1, 1.12, NAVY], [.50, 1.15, 1.2, NAVY], [.42, 1.2, 1.2, NAVY]].map(([y, k, q, col]) => ({ p: [0, y, z + dz * k], r: [w * q, .014], w: W(y), col })), { shape: sh, cap: 0, straight: true });
    metal(m, GOLD, .2); m.loft([[.52, 1.13, 1.2], [.455, 1.18, 1.24]].map(([y, k, q]) => ({ p: [0, y, z + dz * k], r: [w * q, .024], w: b })), { shape: sh, cap: 0, straight: true }); m.mirror(() => m.tube([[w * .92, .90, z], [w * .97, .80, z + dz * .5], [w * 1.03, .66, z + dz], [w * 1.1, .52, z + dz * 1.13]], .013, { n: 4, ws: ['hips', a, { [a]: .5, [b]: .5 }, b] }));
    m.at([0, .70, z + dz * .85 + s * .018], [0, s < 0 ? 180 : 0, 0], null, () => { m.skin = a; metal(m, GOLD, .1); m.extrude(star(.048, .092, 8), .014); });
  }

  // ---- legs: dark thighs with a plate, a sun on the knee, greaves that widen to heavy feet
  m.mirror(() => {
    limb(m, [.25, .90, 0], [.29, .54, .03], [.30, .17, -.03], [.17, .18], [.14, .15], [.145, .155], 'th_', 'sh_', { col: CORE, col2: CORE, n: 8 });
    m.on('th_').paint(STONE, { soft: .22 }); m.at([.285, .72, .085], [-4, 14, 0], null, () => slab(m, [0, 0, 0], [.24, .22, .22], { b: .05, taper: [1.06, 1.04] }));
    m.on('sh_').paint(HI, { soft: .2 }); m.at([.292, .555, .165], [-6, 6, 0], null, () => { m.extrude([[-.095, -.07], [0, -.13], [.095, -.07], [.10, .05], [0, .12], [-.10, .05]], .085, { inset: .026, rim: .3, rimCol: EDGE }); m.at([0, 0, .035], null, null, () => { metal(m, GOLD, .15); m.extrude(star(.04, .072, 8), .03); }); });
    m.paint(STONE, { soft: .22 }); m.loft([{ p: [.30, .175, -.005], r: [.20, .215], col: LO }, { p: [.298, .27, .0], r: [.215, .235], col: STONE }, { p: [.293, .39, .02], r: [.185, .205], col: HI }, { p: [.29, .475, .03], r: [.155, .17], col: STONE }], { n: 8, sq: 3.4, cap: 0, ph: .5 });
    m.paint(HI, { soft: .15 }); m.at([.297, .315, .215], [-9, 4, 0], null, () => m.extrude([[-.06, -.12], [.06, -.12], [.075, .05], [0, .13], [-.075, .05]], .05, { inset: .018, rim: .3, rimCol: EDGE }));
    metal(m, GOLD, .35); m.loft([{ p: [.30, .16, -.005], r: [.19, .205] }, { p: [.30, .168, -.005], r: [.228, .245] }, { p: [.30, .212, -.005], r: [.224, .241] }, { p: [.30, .22, -.005], r: [.19, .205] }], { n: 8, sq: 3.4, cap: null, ph: .5 });
    m.on('foot_').paint(STONE, { soft: .22 }); slab(m, [.30, .10, -.01], [.36, .17, .36], { b: .05, taper: [.88, .9] }); m.paint(HI, { soft: .2 }); m.at([.303, .09, .235], [0, 3, 0], null, () => { slab(m, [0, 0, 0], [.35, .16, .24], { b: .045, taper: [.80, .62] }); metal(m, GOLD, .2); m.at([0, .012, .098], [-24, 0, 0], null, () => m.extrude([[-.075, -.05], [.075, -.05], [.09, .035], [0, .08], [-.09, .035]], .05, { inset: .012, rim: .4 })); }); m.paint(CORE, { soft: .2 }); m.box([.302, .02, .09], [.385, .04, .56], { b: .014 });
  });

  // ---- the pendulum: a great bob in a gold frame, two horns that hold it, a weight at the other end
  m.on('wpn'); m.at([-.86, .80, .05], null, null, () => {
    m.paint(CORE2, { soft: .6 }); m.tube([[0, 0, -.44], [0, 0, 1.0]], .042, { n: 6, ref: [0, 1, 0] }); m.paint(NAVY, { soft: .3 }); m.tube([[0, 0, -.22], [0, 0, .22]], .054, { n: 6 });
    metal(m, GOLD, .4); for (const [z, r] of [[-.25, .07], [.25, .07], [.52, .06], [.80, .085]]) m.tube([[0, 0, z - .032], [0, 0, z + .032]], r, { n: 7, cap: .012 });
    m.at([0, 0, -.52], null, null, () => { metal(m, GOLD, .15); m.at([0, 0, 0], [0, 90, 0], null, () => m.extrude(teeth(.075, .112, 7, .45), .07)); m.paint(TEAL, { glow: .9, soft: .1 }); m.ico([0, 0, 0], .058, 0); });
    m.at([0, 0, 1.28], [0, 0, 90], null, () => { // the bob: its flat sides look left and right
      metal(m, GOLD, .4); m.lathe([[.20, -.085, GOLD2], [.235, -.105, GOLD], [.345, -.095, GOLD], [.40, -.05, GOLD], [.415, 0, GOLD], [.40, .05, GOLD], [.345, .095, GOLD], [.235, .105, GOLD2], [.20, .085]], { n: 18 });
      m.paint(CREAM, { soft: .3 }); m.lathe([[0, -.07], [.205, -.085]], { n: 12 }); m.lathe([[.205, .085], [0, .07]], { n: 12 });
      for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) m.at([0, .088 * s, 0], [0, i * 45, 0], null, () => { m.paint(i % 2 ? CORE2 : NAVY, { soft: .1 }); bar(m, [0, 0, .155], [.024, .02, i % 2 ? .04 : .07]); }); m.paint(TEAL, { glow: .92, soft: .08 }); m.at([0, .07 * s, 0], [s > 0 ? 0 : 180, 0, 0], null, () => m.lathe([[.098, .01], [.065, .05], [0, .062]], { n: 8 })); metal(m, GOLD, .3); m.at([0, .07 * s, 0], [s > 0 ? 0 : 180, 0, 0], null, () => m.lathe([[.128, .005], [.122, .032], [.10, .032], [.095, .01]], { n: 8 })); }
    });
    for (const s of [-1, 1]) { metal(m, GOLD, .2); m.at([0, 0, .86], [0, 0, 0], null, () => m.at([0, 0, 0], [90, 0, 0], null, () => m.at([0, 0, 0], [0, 90, 0], null, () => m.extrude([[.03 * s, -.03], [.22 * s, .0], [.46 * s, .16], [.60 * s, .44], [.60 * s, .74], [.49 * s, .47], [.35 * s, .26], [.05 * s, .10]], .085, { inset: .018, rim: .3, rimCol: GOLD2 })))); }
    metal(m, GOLD, .1); m.at([0, 0, 1.665], null, null, () => m.loft([{ p: [0, 0, 0], r: [.05, .085] }, { p: [0, 0, .05], r: [.045, .075] }, { p: [0, 0, .24], r: .004 }], { n: 4, cap: 0 }));
  });
  return m;
}
const RI = [-.70, -.18, .34];
const clips = {
  ...common({ L: [.62, -.45, .25], R: [-.62, -.35, .28], down: .66 }),
  // wide flat sweep, right to left
  atk1: Object.assign(clip(.72, [[0, {}], [.18, { hr: [0, -14, 0], cr: [2, -46, -4], sr: [0, -14, 0], dr: [0, 44, 0], rp: [-.86, .12, -.22], rr: [-28, -128, -40], lp: [.42, .02, .5], lr: [-80, 0, 0], hp: [-.05, -.05, -.06] }, 'o'], [.27, { hr: [6, 10, 0], cr: [8, 18, 3], sr: [2, 8, 0], dr: [0, -16, 0], rp: [-.30, -.02, .86], rr: [4, -12, -80], lp: [.70, -.1, .1], hp: [0, -.09, .12] }, 'l'], [.38, { hr: [6, 18, 0], cr: [8, 48, 4], sr: [2, 14, 0], dr: [0, -44, 0], rp: [.34, .0, .68], rr: [6, 78, -90], lp: [.80, -.1, -.1], hp: [0, -.09, .10] }, 'o'], [.46, { cr: [6, 50, 4], rp: [.36, .02, .64], rr: [4, 92, -90], hp: [0, -.08, .08] }], [.72, { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: [-62, 8, 0], lp: [.70, -.44, .16], lr: [0, 0, 0], hp: [0, 0, 0] }]]), { hit: .27 }),
  // overhead slam
  atk2: Object.assign(clip(.76, [[0, {}], [.20, { cr: [-20, -14, 0], sr: [-10, 0, 0], dr: [14, 10, 0], rp: [-.36, .62, -.02], rr: [-138, 6, 0], lp: [.60, .1, .42], lr: [-60, 0, 0], hp: [0, .04, -.10] }, 'o'], [.31, { hr: [12, 0, 0], cr: [26, 10, 0], sr: [16, 4, 0], dr: [-22, 0, 0], rp: [-.26, -.10, .84], rr: [-22, 6, 0], lp: [.72, -.2, -.1], hp: [0, -.16, .18] }, 'i'], [.40, { hr: [12, 0, 0], cr: [24, 10, 0], sr: [15, 4, 0], rp: [-.26, -.12, .82], rr: [-17, 6, 0], hp: [0, -.17, .18] }], [.76, { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: [-62, 8, 0], lp: [.70, -.44, .16], lr: [0, 0, 0], hp: [0, 0, 0] }]]), { hit: .31 }),
  q: clip(.42, [[0, { hr: [30, 0, 0], cr: [12, -16, 0], sr: [10, 0, 0], dr: [-36, 0, 0], hp: [0, -.22, .22], rp: [-.72, .0, -.40], rr: [-20, -160, 0], lp: [.46, .14, .62], lr: [-90, 0, 0], fl: [0, .1, .34], fr: [0, .22, -.48], tr: [50, 0, 0] }, 'o'], [.26, { hr: [28, 0, 0], cr: [10, -10, 0], hp: [0, -.22, .20], rp: [-.74, -.05, -.36], rr: [-20, -158, 0], lp: [.44, .16, .60], fl: [0, .06, .30], fr: [0, .16, -.44] }], [.42, { hr: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], hp: [0, 0, 0], rp: RI, rr: [-62, 8, 0], lp: [.70, -.44, .16], lr: [0, 0, 0], fl: [0, 0, 0], fr: [0, 0, 0], tr: [0, 0, 0] }]], { legs: 0, in: .04 }),
  // plants the pendulum and lets the hand of the clock sweep round
  e: clip(.95, [[0, {}], [.18, { cr: [-14, 0, 0], dr: [-14, 0, 0], rp: [-.30, .55, .30], rr: [-100, 20, 0], lp: [.40, .58, .30], lr: [-150, 0, 0], hp: [0, .05, 0] }, 'o'], [.32, { cr: [18, 0, 0], sr: [10, 0, 0], dr: [-10, 0, 0], rp: [-.26, .14, .62], rr: [62, 0, 0], lp: [.26, .16, .62], lr: [-60, -30, 0], hp: [0, -.14, .04] }, 'i'], [.78, { cr: [16, 0, 0], sr: [9, 0, 0], rp: [-.26, .16, .62], rr: [65, 0, 0], lp: [.26, .18, .62], hp: [0, -.13, .04] }], [.95, { cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: [-62, 8, 0], lp: [.70, -.44, .16], lr: [0, 0, 0], hp: [0, 0, 0] }]]),
  r: clip(1.1, [[0, {}], [.22, { hp: [0, -.2, 0], cr: [28, 0, 0], sr: [14, 0, 0], dr: [10, 0, 0], rp: [-.36, -.36, .5], rr: [-20, 40, 0], lp: [.36, -.36, .5], lr: [-40, 0, 0] }, 'o'], [.42, { hp: [0, .10, 0], cr: [-26, 0, 0], sr: [-10, 0, 0], dr: [-14, 0, 0], rp: [-.80, .62, .12], rr: [-92, -40, 0], lp: [.86, .62, .12], lr: [-170, 0, 0] }, 'b'], [.86, { hp: [0, .06, 0], cr: [-24, 0, 0], sr: [-10, 0, 0], dr: [-10, 0, 0], rp: [-.82, .60, .10], rr: [-92, -40, 0], lp: [.88, .60, .10], lr: [-170, 0, 0] }], [1.1, { hp: [0, 0, 0], cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: [-62, 8, 0], lp: [.70, -.44, .16], lr: [0, 0, 0] }]]),
  item: clip(.5, [[0, {}], [.16, { cr: [-8, 40, 0], dr: [4, -30, 0], lp: [.62, .42, -.22], lr: [-150, 0, 0] }, 'o'], [.28, { cr: [12, -22, 0], dr: [-4, 16, 0], lp: [.30, .20, .82], lr: [-70, 0, 0] }, 'i'], [.5, { cr: [0, 0, 0], dr: [0, 0, 0], lp: [.70, -.44, .16], lr: [0, 0, 0] }]]),
  open: clip(.8, [[0, { cr: [20, 0, 0], sr: [12, 0, 0], dr: [6, 0, 0], hp: [0, -.12, 0], lp: [.24, -.3, .62], lr: [-60, 0, 0] }], [.4, { cr: [24, 6, 0], sr: [12, 0, 0], dr: [6, -6, 0], hp: [0, -.15, 0], lp: [.20, -.22, .66], lr: [-70, 0, 0] }], [.8, { cr: [20, 0, 0], sr: [12, 0, 0], dr: [6, 0, 0], hp: [0, -.12, 0], lp: [.24, -.3, .62], lr: [-60, 0, 0] }]], { loop: true }),
  win: clip(2.4, [[0, { rp: RI, rr: [-62, 8, 0], lp: [.70, -.44, .16], lr: [0, 0, 0] }], [.35, { cr: [-10, -12, 0], dr: [-12, 0, 0], rp: [-.64, .74, .06], rr: [-88, 0, 0], lp: [.56, -.24, .30], lr: [-40, -40, 0], hp: [0, .04, 0] }, 'b'], [1.0, { cr: [-12, -12, 0], dr: [-14, 0, 0], rp: [-.62, .80, .06], rr: [-88, 0, 0], lp: [.54, -.24, .32], hp: [0, .05, 0] }], [1.3, { cr: [16, 0, 0], sr: [8, 0, 0], dr: [-10, 0, 0], rp: [-.42, .02, .60], rr: [66, 0, 0], lp: [.56, -.3, .22], hp: [0, -.08, 0] }, 'i'], [2.1, { cr: [10, 0, 0], sr: [5, 0, 0], dr: [-12, 0, 0], rp: [-.42, .04, .60], rr: [75, 0, 0], lp: [.56, -.3, .22], hp: [0, -.06, 0] }], [2.4, { cr: [0, 0, 0], sr: [0, 0, 0], dr: [0, 0, 0], rp: RI, rr: [-62, 8, 0], lp: [.70, -.44, .16], lr: [0, 0, 0], hp: [0, 0, 0] }]]),
};
export default {
  key: 'gnomon', name: 'Gnomon', bones, model, clips, height: 2.5, footLen: .32, elbow: [.6, -.3, -.75], stance: [1.12, .07, 12],
  gait: { speed: 5, stride: 2.05, duty: .5, lift: .20, bob: .055, lean: 16, twist: 9, roll: 5, shift: .06, push: 26, kick: 30, toe: 18, swing: [.42, .10], swingR: .3, settle: .05, breath: 1.4, width: .95 },
  carry: { idle: { rp: RI, rr: [-62, 8, 0], lp: [.70, -.44, .16], lr: [0, 0, 0] }, run: { rp: [-.66, -.02, .30], rr: [-104, 10, 0], lp: [.62, -.30, .24], lr: [-30, 0, 0] } },
  // the head ticks round like a clock hand when he stands still
  style(r, k) { const n = Math.floor(k.t * 1.1), u = Math.min(1, (k.t * 1.1 - n) * 7), seq = [0, 12, 24, 12, 0, -14, -24, -10], a = seq[n % 8], b = seq[(n + 1) % 8], c = 1.7, e = 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; r.add('dr', 0, (1 - k.W) * (a + (b - a) * e), 0); },
  extra(an) { an.lq[an.id.dial].setFromAxisAngle(AXIS, an.time * -.55); }, // the hand of the sundial goes round
  geoOpts: { grad: [.1, 1.9, [.80, .76, .86], [1.05, 1.04, 1.0]] },
  springs: [{ bones: ['tf1', 'tf2'], tip: [0, -.18, .01], k: 60, c: 6, g: 9, max: 60 }, { bones: ['tb1', 'tb2'], tip: [0, -.18, -.01], k: 60, c: 6, g: 9, max: 60 }],
};
