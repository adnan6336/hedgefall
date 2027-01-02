// Every number of the game in one place. The rules (sim.js) and the hover texts (data.js) both read from here,
// so what a player reads about a skill is what it really does.
// Balance: change a number, run tools/balance.mjs, raise VER in wire.js.

// atk.melee / atk.range: how far an attack reaches, from the hero's middle to the edge of whoever he hits. An attack only starts
// inside that reach, and once it has started it lands (see LEASH and Sim.strike).
export const HEROES = {
  gnomon:  { hp: 965,  sp: 5.15, r: .58, atk: { melee: 2.2, arc: 1.15, dmg: 88, cd: .95, wind: .27 }, mv: .72 },
  fathom:  { hp: 1055, sp: 4.7,  r: .62, atk: { melee: 2.1, arc: 1.05, dmg: 86, cd: 1.05, wind: .32 }, mv: .72 },
  flick:   { hp: 820,  sp: 5.35, r: .46, atk: { melee: 1.65, arc: 1.15, dmg: 47, cd: .46, wind: .13 }, mv: .9 },
  neva:    { hp: 785,  sp: 5.15, r: .46, atk: { range: 9.4, dmg: 71, cd: .82, wind: .24, v: 24, kind: 'arrow' }, mv: .62 },
  tatters: { hp: 865,  sp: 5.1,  r: .48, atk: { range: 10, dmg: 96, cd: 1.25, wind: .28, v: 34, kind: 'shot' }, mv: .64 },
  rollo:   { hp: 1100, sp: 4.95, r: .6,  atk: { melee: 2.05, arc: 1.1, dmg: 95, cd: 1.0, wind: .28 }, mv: .74 },
  wick:    { hp: 790,  sp: 5.1,  r: .46, atk: { range: 8.8, dmg: 72, cd: .95, wind: .24, v: 21, kind: 'ember' }, mv: .62 },
  morel:   { hp: 905,  sp: 5.0, r: .5,  atk: { range: 8.4, dmg: 69, cd: .95, wind: .26, v: 20, kind: 'spore' }, mv: .62 },
  digby:   { hp: 890,  sp: 5.0,  r: .52, atk: { melee: 1.9, arc: 1.1, dmg: 75, cd: .85, wind: .22 }, mv: .76 },
  saffi:   { hp: 880,  sp: 5.3,  r: .48, atk: { melee: 2.0, arc: 1.2, dmg: 77, cd: .68, wind: .17 }, mv: .84 },
};
/** A blow that has begun still lands on somebody who walks this much further away. Only a leap, a push or a trick gets out of it. */
export const LEASH = 2.6;
// An attack click counts for a small circle around the pointer (click). Once the target is gone, or the hero has arrived, he
// guards the place: whoever comes this close to it (r) is attacked, and he follows them no further than this beyond it (leash).
export const GUARD = { click: 1.9, r: 6.5, leash: 3, next: 8 }; // next: with auto attack, how far he looks for the next one
export const ORDER = Object.keys(HEROES), NAME = Object.fromEntries(ORDER.map(k => [k, k[0].toUpperCase() + k.slice(1)]));

// c cooldown · w wind-up before it happens · d whole move · mv speed while doing it · the rest is what it does.
// dmg one hit · tick damage every quarter second · r radius · range how far · t how long it lasts · slow 0..1 for slowT seconds
// type: how it is aimed.
//   unit  at somebody: it follows them and always arrives, unless they get out of it with a trick of their own
//   line  straight ahead: it hits what is in its way, so it can miss
//   area  a place on the ground: everybody in the circle · place: a spot, nobody has to be there
//   self  nothing to aim: it happens at once, on or around the hero · dir: only the direction counts
// Every skill has four levels; the player raises them himself, with the points his hero gets (POINTS, GATE). The numbers here are for its first level. What hurts
// or heals grows with GROW.skill, the cooldown gets shorter with GROW.cool, and "up" is added to the numbers it names at every further level.
export const SKILLS = {
  gnomon: {
    q: { type: 'place', c: 10.5, w: .02, d: .24, mv: 0, range: 6.5, back: .55, ago: 2.5, up: { range: .5, back: .1 } },
    e: { type: 'self', c: 8.5, w: .30, d: .90, mv: .1, dmg: 125, r: 4.3, slow: .38, slowT: 1.8, up: { slow: .04 } },
    r: { type: 'area', c: 44, w: .10, d: .36, mv: 0, range: 6, r: 4.6, t: 2.4, up: { t: .3 } } },
  fathom: {
    q: { type: 'line', c: 10.5, w: .24, d: .80, mv: .15, dmg: 90, range: 11.5 },
    e: { type: 'self', c: 11.5, w: .25, d: .45, mv: .6, tick: 13, r: 2.9, t: 4.6, cut: .18, slow: .20, up: { cut: .04, slow: .03 } },
    r: { type: 'self', c: 42, w: .12, d: 2.6, mv: .5, tick: 27, r: 5.2, t: 2.45, slow: .25 } },
  flick: {
    q: { type: 'self', c: 12.5, w: .10, d: .30, mv: 1, t: 3.9, dmg: 60, fast: .2, up: { t: .4 } },
    e: { type: 'unit', c: 9.5, w: .10, d: .24, mv: .1, dmg: 65, range: 8.2, stun: .36, up: { stun: .06 } },
    r: { type: 'self', c: 54, w: .05, d: .1, mv: 0, dmg: 60, n: 6, r: 6.2 } },
  neva: {
    q: { type: 'line', c: 8.5, w: .28, d: .55, mv: .3, dmg: 70, n: 5, range: 8, slow: .33, slowT: 1.5, up: { slow: .04 } },
    e: { type: 'place', c: 13.5, w: .24, d: .50, mv: .1, range: 6.5, t: 3.3, up: { t: .5 } },
    r: { type: 'self', c: 42, w: .20, d: .45, mv: .6, t: 4.6, rate: 2.4, slow: .28, up: { t: .6, slow: .03 } } },
  tatters: {
    q: { type: 'area', c: 10.5, w: .24, d: .50, mv: .3, tick: 17, r: 2.5, t: 3.6, range: 9.5, slow: .30, up: { slow: .03 } },
    e: { type: 'dir', c: 10.5, w: .02, d: .42, mv: 0, dmg: 100, r: 2.3, t: 5, hp: 150, slow: .4, slowT: 1.2 },
    r: { type: 'unit', c: 42, w: 1.1, d: 1.5, mv: 0, dmg: 230, range: 17, v: 52 } },
  rollo: {
    q: { type: 'dir', c: 11.5, w: .22, d: .30, mv: .1, dmg: 90, t: 1.25, v: 11.5, stun: .45, up: { stun: .07 } },
    e: { type: 'self', c: 12.5, w: .10, d: 2.4, mv: .45, t: 2.3, cut: .6, dmg: 65, share: .5, most: 180, r: 3.0, up: { cut: .05 } },
    r: { type: 'area', c: 44, w: .20, d: .95, mv: 0, dmg: 235, range: 8, r: 3.7, stun: .9, air: .55, up: { stun: .1 } } },
  wick: {
    q: { type: 'line', c: 8, w: .24, d: .48, mv: .3, dmg: 110, range: 10, r: 2.1, v: 17 },
    e: { type: 'area', c: 12.5, w: .26, d: .50, mv: .2, dmg: 90, range: 8.5, r: 2.0, wait: .6, stun: 1.0, up: { stun: .1 } },
    r: { type: 'line', c: 44, w: .50, d: .85, mv: 0, dmg: 270, range: 15, r: 1.9, v: 12, burn: 105, burnT: 3 } },
  morel: {
    q: { type: 'area', c: 9.5, w: .24, d: .48, mv: .3, heal: 43, dps: 46, r: 2.8, t: 3.5, range: 8 },
    e: { type: 'area', c: 13.5, w: .24, d: .50, mv: .3, dmg: 65, range: 8.5, r: 2.2, sleep: 1.7, up: { sleep: .2 } },
    r: { type: 'self', c: 46, w: .40, d: .75, mv: .1, heal: 60, r: 5.6, t: 6, cut: .25, slow: .35, up: { cut: .05 } } },
  digby: {
    q: { type: 'place', c: 11.5, w: .24, d: .50, mv: .2, dmg: 31, every: .8, range: 7.5, hp: 190, t: 9, reach: 3, up: { t: 1 } },
    e: { type: 'dir', c: 12.5, w: .22, d: .30, mv: 0, dmg: 100, r: 2.0, t: 1.5, v: 8.6, stun: .5, up: { stun: .07 } },
    r: { type: 'line', c: 42, w: .34, d: .65, mv: .1, dmg: 290, range: 17, r: 3.1, v: 10 } },
  saffi: {
    q: { type: 'line', c: 8.5, w: .20, d: .42, mv: .4, dmg: 70, range: 7.6, v: 17 },
    e: { type: 'self', c: 11.5, w: .08, d: 1.35, mv: .95, tick: 22, r: 2.35, t: 1.2 },
    r: { type: 'self', c: 44, w: .34, d: .70, mv: .2, dmg: 110, n: 8, range: 6.6, v: 15, hang: .35 } },
};
/** At these levels of his the hero gets a skill point. Twelve points: just enough for three skills with four levels each. */
export const POINTS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18];
/** The level a hero must have before a skill can be raised to its own level 1, 2, 3 and 4. The first one opens it. */
export const GATE = { q: [1, 3, 5, 7], e: [1, 3, 5, 7], r: [6, 10, 14, 18] }, OPENS = { q: 1, e: 1, r: 6 };
const TIER = { q: [1, 5, 9, 13], e: [3, 7, 11, 15], r: [6, 10, 14, 18] }; // how strong the four levels of a skill are: as strong as a hero of this level needs them
const spent = rk => rk.q + rk.e + rk.r;
/** How many points a hero of this level still has to give out. rk: the levels of his skills, { q, e, r }. */
export const points = (rk, lvl) => POINTS.reduce((n, l) => n + (lvl >= l ? 1 : 0), 0) - spent(rk);
/** May he raise this skill now? */
export const mayRaise = (rk, k, lvl) => rk[k] < 4 && lvl >= GATE[k][rk[k]] && points(rk, lvl) > 0;
/** What a computer raises next: the big skill first, then the one that is behind. null: nothing. */
export const advise = (rk, lvl) => ['r', ...(rk.q <= rk.e ? ['q', 'e'] : ['e', 'q'])].find(k => mayRaise(rk, k, lvl)) || null;
const plan = [];
/** The skills of somebody who raises them like a computer, at any level. */
export function ranksAt(lvl) { if (plan[lvl]) return plan[lvl]; const rk = { q: 0, e: 0, r: 0 }; for (let l = 1; l <= lvl; l++) for (let k; (k = advise(rk, l));) rk[k]++; return plan[lvl] = rk; }
/** A press counts only when the skill is ready; on cooldown it does nothing, and nothing happens later by itself. These three ticks are only for
 *  the room, whose clock can be a moment behind the player's. */
export const READY = .05;
/** What it takes to reach each level. The big skill opens after about two minutes; from there a level comes every 12 to 15 points, so that
 *  a match of five minutes ends around level 14 and a long Base attack reaches level 20. */
export const LEVELS = [0, 5, 12, 21, 31, 42, 54, 66, 78, 91, 104, 117, 131, 145, 159, 174, 189, 204, 219, 235];
/** Experience goes straight to whoever strikes the last blow; nothing is dropped or picked up. A fallen hero is worth hero + his level.
 *  near: every enemy hero close to a falling soldier gets this too (SIEGE.near) · tower: every hero of the other side, wherever he is. */
export const XP = { hero: 3, mob: 3, gold: 8, pot: 2, chest: 3, soldier: 1, near: 1, tower: 6 };
export const GROW = { dmg: .045, hp: .052, skill: .065, cool: .08 }; // health and attacks: per level of the hero · skill: what a skill does, per step in TIER · cool: shorter cooldown per level of the skill
const FORCE = ['dmg', 'tick', 'heal', 'dps', 'burn', 'most'], made = {}, tidy = v => v >= 50 ? Math.round(v / 5) * 5 : Math.round(v), exact = v => Math.round(v * 1000) / 1000;
/** A skill with the numbers of its level 1 to 4, just as a player reads them. */
export function skill(hero, k, rank) {
  const id = hero + k + rank; if (made[id]) return made[id]; const K = SKILLS[hero][k], n = rank - 1, o = { ...K }; for (const f of FORCE) if (K[f]) o[f] = tidy(K[f] * (1 + GROW.skill * (TIER[k][n] - 1)) / (1 + GROW.skill * (TIER[k][0] - 1))); for (const f in K.up || {}) o[f] = exact(K[f] + K.up[f] * n); o.c = Math.round(K.c * (1 - GROW.cool * n) * 2) / 2; return made[id] = o;
}
/** The same for a hero of this level, as the rules need it: whatever he does is multiplied by his strength later on (power and mend in
 *  sim.js), so that part is taken out here. In the end a skill does exactly what stands in skill(). */
export function skillAt(hero, k, rank, lvl) {
  const id = hero + k + rank + '@' + lvl; if (made[id]) return made[id]; const o = { ...skill(hero, k, Math.max(1, rank)) }, p = 1 + GROW.dmg * (lvl - 1); for (const f of FORCE) if (o[f]) o[f] /= p; return made[id] = o;
}

/** How treasures are aimed, in the same words as the skills. */
export const AIM = { bomb: 'area', comet: 'area', snare: 'place', shove: 'dir', bell: 'unit' };
export const ITEM = {
  bomb: { dmg: 165, r: 2.6, range: 9 }, snare: { dmg: 70, root: 1.7, t: 45 }, boots: { t: 5, fast: .42 }, bark: { hp: 260, t: 7 }, bell: { range: 13, stun: .7 },
  shove: { range: 7.5 }, cloak: { t: 6, fast: .2 }, ghost: { t: 3.5 }, flask: {}, fury: { t: 7, times: 2 },
  giant: { t: 10, hp: .5, dmg: .35, cut: .25 }, comet: { dmg: 340, r: 3.6, range: Infinity, wait: 1.7 } /* anywhere in the garden, and the other side is not warned */,
};
/** Blows it takes to break a chest that nobody has opened. A treasure lying on the ground breaks at the first. */
export const CRACK = 3;
/** What chests hold, and how often; the golden sprout drops one of RARE. */
export const CHEST = { bomb: 3, snare: 2, boots: 2, bark: 3, bell: 2, shove: 3, cloak: 2, ghost: 2, flask: 2, fury: 2 }, RARE = ['giant', 'comet', 'fury', 'flask'];

export const MODES = {
  ffa: { map: 'maze', len: 300, fill: 6 },
  team: { map: 'maze', len: 300, team: true, sizes: [2, 3, 5], back: 10, backLvl: 0, end: 100, rich: 2 }, // back: seconds to respawn · rich: experience counts double, so the big skills open in a short match
  siege: { map: 'lanes', len: Infinity, team: true, sizes: [2, 3, 5], back: 6, backLvl: .9 }, // no time limit: it ends when a Heart breaks
  drill: { map: 'yard', len: 1e6, team: true, sizes: [1], back: 1.5, backLvl: 0 }, // the practice arena, see drill.js
};
export const SIEGE = {
  first: 6, every: 22, melee: 3, ranged: 1, near: 10, // soldiers
  foot: { hp: 250, dmg: 21, cd: 1, reach: 1.15, r: .4, sp: 2.9 }, bow: { hp: 165, dmg: 25, cd: 1.3, reach: 6.2, r: .38, sp: 2.9 }, grow: .09, // stronger every minute
  tower: [{ hp: 2300 }, { hp: 2700 }, { hp: 4200 }], dmg: 96, foot2: 150, cd: 1.0, ramp: .25, skill: .45,
  range: 9.2, step: .5, // how far a tower or a Heart strikes; and how far inside that ring a hero has to be to attack it. Nothing hurts it from outside
  heal: { after: 8, rate: .006 }, // left alone for so many seconds, with no enemy soldier in its ring, a tower or Heart wins back this part of its health every second
  close: .4, // close-up fighters take this much less from towers and soldiers
};
/** Who plays: the people first, then computers until the sides are full. set: { mode, size, level }. */
export const LEVEL = { easy: .25, normal: .6, hard: .95 };
export function cast(set, people, rnd = Math.random) {
  const R = MODES[set.mode], team = !!R.team, sk = LEVEL[set.level] ?? .6, L = people.map(p => ({ ...p, bot: false })), rest = ORDER.filter(k => !L.some(p => p.key === k)); for (let i = rest.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [rest[i], rest[j]] = [rest[j], rest[i]]; }
  if (set.level !== 'none') { const add = t => { const key = rest.shift(); if (key) L.push({ key, name: NAME[key], bot: true, team: t, skill: Math.max(.1, Math.min(1, sk + (rnd() - .5) * .16)) }); }; if (team) for (const t of [0, 1]) for (let n = L.filter(p => p.team === t).length; n < set.size; n++) add(t); else while (L.length < R.fill) add(0); } return L;
}
