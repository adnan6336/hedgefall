// What travels between a player and the room. Both ends use this file, so they always agree.
// Raise VER when rules or messages change: old open tabs are then told to reload.
import { target } from './orders.js';
export const VER = '14', TICK = 1 / 60, SNAP = 2; // the room thinks 60 times a second and reports every second tick
const R = Math.round, C = v => R(v * 100), M = v => R(v * 1000);
export { EDGES } from './carry.js';

// ---- one tick of a player's hands: steering, pointer, buttons, whom a skill is for, a new order (see orders.js)
export const packIn = u => { const f = (u.hit ? 1 : 0) | (u.q ? 2 : 0) | (u.e ? 4 : 0) | (u.r ? 8 : 0) | (u.item ? 16 : 0) | (u.use ? 32 : 0) | (u.near ? 64 : 0) | (u.ax === undefined ? 128 : 0) | (u.uq ? 256 : 0) | (u.ue ? 512 : 0) | (u.ur ? 1024 : 0), a = [C(u.mx || 0), C(u.mz || 0), u.ax === undefined ? 0 : C(u.ax), u.az === undefined ? 0 : C(u.az), f]; if (u.tg || u.cmd) a.push(u.tg ? [u.tg.k, u.tg.id] : 0); if (u.cmd) a.push(u.cmd.map(v => typeof v === 'number' && !Number.isInteger(v) ? C(v) / 100 : v)); return a; };
const lim = (v, a) => Number.isFinite(v) ? Math.max(-a, Math.min(a, v)) : 0;
export function readIn(a) {
  if (!Array.isArray(a)) return {}; const f = a[4] | 0, u = { mx: lim(a[0] / 100, 1), mz: lim(a[1] / 100, 1), hit: !!(f & 1), q: !!(f & 2), e: !!(f & 4), r: !!(f & 8), item: !!(f & 16), use: !!(f & 32), near: !!(f & 64), uq: !!(f & 256), ue: !!(f & 512), ur: !!(f & 1024) };
  if (!(f & 128)) { u.ax = lim(a[2] / 100, 120); u.az = lim(a[3] / 100, 120); } else u.near = false; if (Array.isArray(a[5])) u.tg = target({ k: a[5][0], id: a[5][1] }); if (Array.isArray(a[6])) u.cmd = a[6].slice(0, 4); return u;
}

// ---- heroes as everyone sees them
const DASH = h => h.dash ? h.dash.soft ? 8192 : 4096 : 0;
const heroOut = h => [C(h.x), C(h.z), C(h.yaw), C(h.vx), C(h.vz), R(h.hp), h.max, h.lvl, h.xp, h.kills, h.deaths, C(Math.max(0, h.dead)),
  (h.stun > .14 ? 1 : 0) | (h.froz ? 2 : 0) | (h.slowT > 0 ? 4 : 0) | (h.guard > .1 ? 8 : 0) | (h.winter > 0 ? 16 : 0) | (h.invis > 0 ? 32 : 0) | (h.reveal > 0 ? 64 : 0) | (h.shield > 0 ? 128 : 0) | (h.root > 0 ? 256 : 0) | (h.haste > 0 ? 512 : 0) | (h.giant > 0 ? 1024 : 0) | (h.pull ? 2048 : 0) | DASH(h) | (h.untouch > 0 ? 16384 : 0) | (h.bub > 0 ? 32768 : 0)
  | (h.sleep > 0 ? 1 << 16 : 0) | (h.fury > 0 ? 1 << 17 : 0) | (h.phase > 0 ? 1 << 18 : 0) | (h.shell > 0 ? 1 << 19 : 0) | (h.spin > 0 ? 1 << 20 : 0) | (h.burnT > 0 ? 1 << 21 : 0) | (h.canopy > 0 ? 1 << 22 : 0) | (h.run ? h.run.k === 'dig' ? 1 << 24 : 1 << 23 : 0),
  h.opening ? h.opening.i + 1 : 0, h.opening ? C(h.opening.t) : 0, h.key === 'tatters' && h.act && h.act.k === 'r' && !h.act.done ? [C(h.act.aim), C(h.act.t), h.act.tg ? h.act.tg.id : -1] : 0, h.rk ? 1 + h.rk.q + h.rk.e * 5 + h.rk.r * 25 : 0];
const MORE = [['sleep', 1 << 16], ['fury', 1 << 17], ['phase', 1 << 18], ['shell', 1 << 19], ['spin', 1 << 20], ['burnT', 1 << 21], ['canopy', 1 << 22]];
export function heroIn(h, a, body) { // body: also take the place in the garden
  if (body) { h.x = a[0] / 100; h.z = a[1] / 100; h.yaw = a[2] / 100; h.vx = a[3] / 100; h.vz = a[4] / 100; }
  h.hp = a[5]; h.max = a[6]; h.lvl = a[7]; h.xp = a[8]; h.kills = a[9]; h.deaths = a[10]; h.dead = a[11] / 100; const f = a[12], on = (b, v = 1) => f & b ? v : 0;
  h.froz = !!on(2); h.guard = on(8); h.shield = on(128); h.untouch = on(16384); h.reveal = on(64); for (const [k, b] of MORE) h[k] = on(b); h.opening = a[13] ? { i: a[13] - 1, t: a[14] / 100 } : null; h.lastF = f; { const n = a[16] - 1; h.rk = n < 0 ? null : { q: n % 5, e: (n / 5 | 0) % 5, r: n / 25 | 0 }; }
  if (body) { h.stun = on(1); h.slowT = on(4); h.slow = 0; h.winter = on(16); h.invis = on(32); h.root = on(256); h.haste = on(512); h.giant = on(1024); h.bub = on(32768); h.run = f & 3 << 23 ? { k: f & 1 << 24 ? 'dig' : 'roll', a: h.yaw, t: 1 } : null; h.pull = on(2048) ? { by: -1 } : null; h.dash = f & 12288 ? { soft: !!(f & 8192), t: 1 } : null; h.act = a[15] ? { k: 'r', aim: a[15][0] / 100, t: a[15][1] / 100, w: 1.1, done: false, tg: a[15][2] >= 0 ? { k: 'hero', id: a[15][2] } : null } : null; }
}

// ---- my own hero in full, so my screen can carry on from exactly here
const TIMERS = ['stun', 'root', 'slowT', 'slow', 'haste', 'giant', 'winter', 'invis', 'hold', 'guard', 'reveal', 'amb', 'untouch', 'bub', 'sleep', 'fury', 'phase', 'shell', 'spin'];
export function meOut(h, ord) {
  return [M(h.x), M(h.z), M(h.vx), M(h.vz), M(h.yaw), TIMERS.map(k => M(Math.max(0, h[k] || 0))), ['atk', 'q', 'e', 'r'].map(k => M(h.cd[k])),
    h.act ? [h.act.k, M(h.act.t), M(h.act.w), M(h.act.d), M(h.act.mv), M(h.act.aim ?? h.yaw), h.act.done ? 1 : 0, h.act.tg ? [h.act.tg.k, h.act.tg.id] : 0, h.act.item || 0, h.act.free ? 1 : 0, h.act.px === undefined ? 0 : [C(h.act.px), C(h.act.pz)]] : 0,
    h.dash ? [M(h.dash.vx), M(h.dash.vz), M(h.dash.t), h.dash.ghost ? 1 : 0, M(h.dash.x || 0), M(h.dash.z || 0), h.dash.soft ? 1 : 0] : 0, h.pull ? 1 : 0, h.item || 0, h.line.map(b => [b.k, M(b.t), M(b.age), b.tg ? [b.tg.k, b.tg.id] : 0, M(b.x), M(b.z), M(b.a)]), h.combo, h.wellT ? M(h.wellT) : 0, h.run ? [h.run.k, M(h.run.t), M(h.run.a)] : 0, ord ? ord.out() : 0];
}
export function meIn(h, a) {
  h.x = a[0] / 1000; h.z = a[1] / 1000; h.vx = a[2] / 1000; h.vz = a[3] / 1000; h.yaw = a[4] / 1000; TIMERS.forEach((k, i) => h[k] = a[5][i] / 1000); ['atk', 'q', 'e', 'r'].forEach((k, i) => h.cd[k] = a[6][i] / 1000);
  const c = a[7]; h.act = c ? { k: c[0], t: c[1] / 1000, w: c[2] / 1000, d: c[3] / 1000, mv: c[4] / 1000, aim: c[5] / 1000, done: !!c[6], tg: c[7] ? { k: c[7][0], id: c[7][1] } : null, item: c[8] || undefined, free: !!c[9], ...(c[10] ? { px: c[10][0] / 100, pz: c[10][1] / 100 } : {}) } : null;
  const d = a[8]; h.dash = d ? { vx: d[0] / 1000, vz: d[1] / 1000, t: d[2] / 1000, ghost: !!d[3], x: d[4] / 1000, z: d[5] / 1000, soft: !!d[6] } : null; h.pull = a[9] ? { by: -1 } : null; h.item = a[10] || null; h.line = a[11].map(b => ({ k: b[0], t: b[1] / 1000, age: b[2] / 1000, tg: b[3] ? { k: b[3][0], id: b[3][1] } : null, x: b[4] / 1000, z: b[5] / 1000, a: b[6] / 1000 })); h.combo = a[12]; h.wellT = a[13] / 1000; h.run = a[14] ? { k: a[14][0], t: a[14][1] / 1000, a: a[14][2] / 1000, hit: [], seen: new Set() } : null;
}

// ---- somebody I have clicked on: what he can do right now, and what works on him
const WORKS = { fury: 'fury', cloak: 'invis', ghost: 'phase', giant: 'giant', boots: 'haste', bark: 'shieldT' };
export const lookOut = h => [h.id, ['q', 'e', 'r'].map(k => C(h.cd[k])), h.item || 0, Object.entries(WORKS).filter(([, k]) => h[k] > 0).map(([n, k]) => [n, C(h[k])])];
/** The same as an object: { cd, item, on: [[treasure, seconds left]] }. */
export const lookIn = a => ({ id: a[0], cd: { q: a[1][0] / 100, e: a[1][1] / 100, r: a[1][2] / 100 }, item: a[2] || null, on: a[3].map(([n, t]) => [n, t / 100]) });

// ---- the garden
const bits = (L, f) => L.reduce((n, v, i) => f(v) ? n | 1 << i : n, 0);
/** Soldiers walk in straight lines, so a report every eighth tick is plenty. */
export const TROOPS = 4;
const troopOut = t => [t.id, t.team | (t.bow ? 2 : 0), R(t.x * 20), R(t.z * 20), R(t.yaw * 20), Math.max(1, R(t.hp / t.max * 100))];
const life = m => Math.max(1, R(m.hp / m.max * 100)), dropOut = d => [d.id, d.kind, C(d.x), C(d.z), C(d.x0), C(d.z0), C(d.t)];
export const dropIn = a => ({ id: a[0], kind: a[1], x: a[2] / 100, z: a[3] / 100, x0: a[4] / 100, z0: a[5] / 100, t: a[6] / 100, life: 24 });
const round = (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v;

export class Packer { // one per match, on the room's side
  constructor(sim) { this.s = sim; this.had = new Map(); this.n = 0; }
  body(all) {
    const s = this.s; return { n: this.n, T: M(s.t), h: s.heroes.map(heroOut), m: s.mobs.map(m => m.alive ? [C(m.x), C(m.z), C(m.yaw), C(m.hop), ...(m.hp < m.max ? [life(m)] : [])] : 0), g: s.gold ? [C(s.gold.x), C(s.gold.z), C(s.gold.yaw), C(s.gold.hop), life(s.gold)] : 0,
      s: s.shots.map(q => [q.id, q.kind, q.owner, C(q.x), C(q.z), q.still > 0 ? 0 : C(q.vx), q.still > 0 ? 0 : C(q.vz), q.back ? 1 : 0, q.frost ? 1 : 0, q.to && q.to.k === 'hero' ? q.to.id + 1 : 0]), l: s.lobs.map(q => [q.id, q.kind, q.owner, C(q.x0), C(q.z0), C(q.x1), C(q.z1), C(q.t), C(q.d)]),
      z: s.zones.map(q => [q.id, q.kind, q.owner, C(q.x), C(q.z), C(q.r), C(q.t), C(q.life), C(q.a0 || 0), q.follow ? 1 : 0]), i: s.ice.map(q => [q.id, C(q.x), C(q.z), C(q.t), C(q.life)]), d: s.decoys.map(q => [q.id, q.owner, C(q.x), C(q.z), C(q.yaw), C(q.t), q.kind === 'turret' ? 1 : 0]),
      w: [bits(s.chests, c => c.open), bits(s.pots, p => p.alive), bits(s.gourds, g => g.alive), bits(s.pears, p => p.alive), bits(s.gourds, g => g.fuse > 0), ...s.gates.map(g => C(g.shut))], ...(s.mode === 'team' ? { W: s.wipes, L: s.last ? 1 : 0 } : {}), ...(s.mode === 'siege' && (all || this.n % TROOPS === 0) ? { k: s.troops.map(troopOut), tw: s.towers.map(t => t.alive ? Math.max(1, R(t.hp)) : 0), wt: C(s.waveT) } : {}) };
  }
  // the part every player gets: state now, what happened since last time, which pickups came and went
  common(events) {
    this.n++; const b = this.body(), dn = [], dx = [], now = new Set(); for (const d of this.s.drops) { now.add(d.id); if (!this.had.has(d.id)) { this.had.set(d.id, 1); dn.push(dropOut(d)); } } for (const id of this.had.keys()) if (!now.has(id)) { this.had.delete(id); dx.push(id); }
    if (dn.length) b.dn = dn; if (dx.length) b.dx = dx; if (events.length) b.e = events; const t = JSON.stringify(b, round); return '{"t":"s",' + t.slice(1, -1);
  }
  full() { return { ...JSON.parse(JSON.stringify(this.body(true), round)), dn: this.s.drops.map(dropOut), len: this.s.len, goal: this.s.goal, need: this.s.need, mode: this.s.mode }; }
}
