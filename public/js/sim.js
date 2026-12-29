// The rules of Hedgefall. No drawing, no sound, no DOM: step(dt, inputs) moves the world and
// fills this.events, which the screen turns into animation. A server could run this file as it is.
import * as M from './map.js';

const { N, CELL, HALF } = M, TAU = Math.PI * 2;
export const HEROES = {
  gnomon: { hp: 920, sp: 5.15, r: .58, atk: { melee: 2.55, arc: 1.15, dmg: 87, cd: .95, wind: .27 }, mv: .72 },
  fathom: { hp: 1055, sp: 4.7, r: .62, atk: { melee: 2.45, arc: 1.05, dmg: 80, cd: 1.05, wind: .32 }, mv: .72 },
  flick: { hp: 730, sp: 5.5, r: .46, atk: { melee: 2.0, arc: 1.15, dmg: 55, cd: .46, wind: .13 }, mv: .9 },
  neva: { hp: 735, sp: 5.15, r: .46, atk: { range: 10.2, dmg: 71, cd: .82, wind: .24, v: 24, kind: 'arrow' }, mv: .62 },
  tatters: { hp: 820, sp: 5.1, r: .48, atk: { range: 11.2, dmg: 106, cd: 1.25, wind: .28, v: 34, kind: 'shot' }, mv: .64 },
};
// c = cooldown, w = wind-up before it happens, d = whole move, mv = speed while doing it
export const SKILLS = {
  gnomon: { q: { c: 10, w: .02, d: .24, mv: 0 }, e: { c: 8, w: .30, d: .90, mv: .1 }, r: { c: 42, w: .42, d: .80, mv: 0 } },
  fathom: { q: { c: 10, w: .24, d: .80, mv: .15 }, e: { c: 11, w: .25, d: .45, mv: .6 }, r: { c: 40, w: .12, d: 2.6, mv: .5 } },
  flick: { q: { c: 12, w: .10, d: .30, mv: 1 }, e: { c: 9, w: .10, d: .24, mv: .1 }, r: { c: 52, w: .05, d: .1, mv: 0 } },
  neva: { q: { c: 8, w: .28, d: .55, mv: .3 }, e: { c: 13, w: .24, d: .50, mv: .1 }, r: { c: 40, w: .20, d: .45, mv: .6 } },
  tatters: { q: { c: 10, w: .24, d: .50, mv: .3 }, e: { c: 10, w: .02, d: .42, mv: 0 }, r: { c: 40, w: 1.1, d: 1.5, mv: 0 } },
};
export const ITEMS = ['bomb', 'snare', 'boots', 'bark', 'bell'], RARE = ['giant', 'comet'];
export const LEVELS = [0, 6, 15, 27, 42, 60, 82, 108];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

export class Sim {
  constructor(o) {
    this.o = o; this.t = 0; this.len = o.length || 300; this.goal = o.goal || 12; this.over = false; this.events = []; this.s = (o.seed || 1) >>> 0; this.uid = 1;
    this.gates = M.spots.D.map(g => ({ ...g, shut: 0 })); this.levers = M.levers.map(l => ({ ...l })); this.wells = M.spots.W.map((w, i) => ({ ...w, to: (i + 2) % 4 }));
    this.wells.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x)); this.wells.forEach((w, i) => w.to = (i + 2) % this.wells.length);
    this.chests = M.spots.C.map((c, i) => ({ ...c, id: i, open: true, t: 2 + (i * 3) % 8, prog: 0 })); this.pots = M.spots.P.map((p, i) => ({ ...p, id: i, alive: true, t: 0, r: .5 })); this.gourds = M.spots.B.map((p, i) => ({ ...p, id: i, alive: true, t: 0, fuse: 0, r: .6 }));
    this.pears = [[9, 11], [11, 15], [15, 13], [13, 9]].map(([r, c], i) => ({ x: M.cx(c), z: M.cz(r), id: i, alive: i % 2 === 0, t: 12 }));
    this.mobs = M.spots.K.map((k, i) => this._mob(k, i)); this.gold = null; this.goldT = 26;
    this.shots = []; this.lobs = []; this.zones = []; this.ice = []; this.decoys = []; this.drops = [];
    this.starts = [...M.spots.s, ...[[8, 1], [1, 16], [16, 23], [23, 8]].map(([r, c]) => ({ x: M.cx(c), z: M.cz(r) }))];
    this.heroes = o.heroes.map((h, i) => this._hero(h, i)); const order = [0, 1, 2, 3, 4, 5, 6, 7]; this.heroes.forEach((h, i) => { const s = this.starts[i < 4 ? i : 4 + (this._r() * 4 | 0)]; this._place(h, s); });
  }
  _r() { this.s = (this.s + 0x6D2B79F5) >>> 0; let t = this.s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  ev(t, o) { this.events.push({ t, ...o }); }
  _hero(h, i) {
    const b = HEROES[h.key]; return { id: i, key: h.key, name: h.name, bot: h.bot, skill: h.skill ?? .6, b, r: b.r, x: 0, z: 0, vx: 0, vz: 0, yaw: 0, max: b.hp, hp: b.hp, lvl: 1, seeds: 0, kills: 0, deaths: 0, streak: 0, dead: 0, cd: { atk: 0, q: 0, e: 0, r: 0 }, act: null, buf: null, item: null, stun: 0, root: 0, slow: 0, slowT: 0, invis: 0, amb: 0, reveal: 0, shield: 0, shieldT: 0, haste: 0, giant: 0, winter: 0, guard: 2, froz: false, dash: null, pull: null, untouch: 0, quiet: 9, hist: [], by: null, byT: 0, combo: 0, dealt: 0, opening: null, ai: {} };
  }
  _mob(k, i) { return { id: i, hx: k.x, hz: k.z, x: k.x, z: k.z, tx: k.x, tz: k.z, yaw: 0, hp: 120, max: 120, r: .42, alive: true, t: 0, wait: 1, hop: 0, cd: 0, mad: null, slow: 0, slowT: 0, stun: 0 }; }
  _place(h, s) { h.x = s.x + (this._r() - .5); h.z = s.z + (this._r() - .5); h.yaw = Math.atan2(-h.x, -h.z); h.vx = h.vz = 0; }

  // ---------- geometry
  gateAt(r, c) { for (const g of this.gates) if (g.r === r && g.c === c) return g; return null; }
  blockedCell(r, c) { if (r < 0 || c < 0 || r >= N || c >= N) return true; if (M.solid[r * N + c]) return true; if (M.grid[r][c] === 'D') return this.gateAt(r, c).shut > 0; return false; }
  opaqueAt(x, z) { const r = M.row(z), c = M.col(x); if (r < 0 || c < 0 || r >= N || c >= N) return true; const ch = M.grid[r][c]; if (ch === 'D') return this.gateAt(r, c).shut > 0; if (!M.opaque[r * N + c]) return false; const rr = M.roundR[ch]; return rr ? Math.hypot(x - M.cx(c), z - M.cz(r)) < rr : true; }
  free(x, z, r) { // could a body of radius r stand here?
    for (let i = M.row(z - r); i <= M.row(z + r); i++) for (let j = M.col(x - r); j <= M.col(x + r); j++) if (this.blockedCell(i, j)) {
      const ch = M.at(i, j), rr = M.roundR[ch], X = M.cx(j), Z = M.cz(i); if (rr) { if (Math.hypot(x - X, z - Z) < rr + r) return false; } else { const dx = x - clamp(x, X - 1, X + 1), dz = z - clamp(z, Z - 1, Z + 1); if (dx * dx + dz * dz < r * r - 1e-4) return false; }
    } return true;
  }
  push(e, r) { // slide a body out of whatever it overlaps
    for (let k = 0; k < 2; k++) for (let i = M.row(e.z - r); i <= M.row(e.z + r); i++) for (let j = M.col(e.x - r); j <= M.col(e.x + r); j++) if (this.blockedCell(i, j)) {
      const ch = M.at(i, j), rr = M.roundR[ch], X = M.cx(j), Z = M.cz(i);
      if (rr) { const dx = e.x - X, dz = e.z - Z, d = Math.hypot(dx, dz) || .01; if (d < rr + r) { e.x = X + dx / d * (rr + r); e.z = Z + dz / d * (rr + r); } continue; }
      const qx = clamp(e.x, X - 1, X + 1), qz = clamp(e.z, Z - 1, Z + 1), dx = e.x - qx, dz = e.z - qz, d2 = dx * dx + dz * dz;
      if (d2 > 1e-8) { if (d2 < r * r) { const d = Math.sqrt(d2); e.x = qx + dx / d * r; e.z = qz + dz / d * r; } }
      else { // centre is inside the cell: leave by the nearest open side
        const o = [[-1, 0, e.x - (X - 1)], [1, 0, X + 1 - e.x], [0, -1, e.z - (Z - 1)], [0, 1, Z + 1 - e.z]].filter(q => !this.blockedCell(i + q[1], j + q[0])).sort((a, b) => a[2] - b[2])[0]; if (o) { if (o[0]) e.x = X + o[0] * (1 + r); else e.z = Z + o[1] * (1 + r); }
      }
    }
    for (const b of this.ice) { const dx = e.x - b.x, dz = e.z - b.z, d = Math.hypot(dx, dz) || .01, q = b.r + r; if (d < q) { e.x = b.x + dx / d * q; e.z = b.z + dz / d * q; } }
    const L = HALF - CELL - r; e.x = clamp(e.x, -L, L); e.z = clamp(e.z, -L, L);
  }
  move(e, dx, dz, r) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .3)); for (let i = 0; i < n; i++) { e.x += dx / n; e.z += dz / n; this.push(e, r); } }
  los(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .45); for (let i = 1; i < n; i++) if (this.opaqueAt(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; }
  walk(x0, z0, x1, z1, r) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .5); for (let i = 1; i <= n; i++) if (!this.free(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, r)) return false; return true; }
  inGrass(h) { const r = M.row(h.z), c = M.col(h.x); return r >= 0 && c >= 0 && r < N && c < N && M.grass[r * N + c] === 1; }
  sees(a, b) { // can a see b? (walls do not hide in this camera; grass and stealth do)
    if (b.dead > 0) return false; const d = Math.hypot(a.x - b.x, a.z - b.z); if (b.invis > 0) return false; if (b.reveal > 0) return true; if (this.inGrass(b)) return d < 2.7; return true;
  }
  target(h) { return h.dead <= 0 && h.untouch <= 0; }

  // ---------- hurting and healing
  power(h) { return (1 + .06 * (h.lvl - 1)) * (h.giant > 0 ? 1.35 : 1); }
  hurt(h, amt, src, o = {}) {
    if (!this.target(h) || this.over) return 0; if (h.guard > 0) { this.ev('block', { id: h.id }); return 0; }
    if (src) amt *= this.power(src); if (h.bub > 0) amt *= .8; if (h.giant > 0) amt *= .75; amt = Math.round(amt);
    if (h.shield > 0) { const a = Math.min(h.shield, amt); h.shield -= a; amt -= a; if (h.shield <= 0) { h.shieldT = 0; this.ev('barkoff', { id: h.id }); } }
    h.hp -= amt; h.quiet = 0; h.hist.push([this.t, amt]); if (src && src !== h) { h.by = src.id; h.byT = 8; src.dealt += amt; if (src.quiet > 1) src.quiet = 1; } h.opening = null; h.hot = (o.dot ? 0 : 1);
    this.ev('hurt', { id: h.id, amt, src: src ? src.id : -1, dot: !!o.dot, crit: !!o.crit, x: h.x, z: h.z }); if (h.hp <= 0) this.kill(h); return amt;
  }
  kill(h) {
    const k = h.by !== null && h.byT > 0 ? this.heroes[h.by] : null; h.hp = 0; h.dead = 3.6 + h.lvl * .3; h.deaths++; h.streak = 0; h.act = h.dash = h.pull = null; h.stun = h.root = h.slowT = h.invis = h.winter = h.giant = h.shield = h.haste = h.bub = 0; this.zones = this.zones.filter(z => !(z.follow && z.owner === h.id));
    this.shots = this.shots.filter(s => !(s.owner === h.id && s.kind === 'anchor')); for (const o of this.heroes) if (o.pull && o.pull.by === h.id) { o.pull = null; o.stun = Math.min(o.stun, .1); }
    this.ev('ko', { id: h.id, by: k ? k.id : -1, x: h.x, z: h.z }); this.spill(h.x, h.z, 3 + h.lvl, 1.6); if (h.item) { this.drop(h.x, h.z, h.item); h.item = null; }
    if (k && k !== h) { k.kills++; k.streak++; if (k.streak > 1) this.ev('streak', { id: k.id, n: k.streak }); if (k.kills >= this.goal) this.finish(); }
  }
  finish() { if (this.over) return; this.over = true; this.rank = [...this.heroes].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.seeds - a.seeds).map(h => h.id); this.ev('over', { win: this.rank[0] }); }
  heal(h, a) { const b = h.hp; h.hp = Math.min(h.max, h.hp + a); if (h.hp - b > 1) this.ev('heal', { id: h.id, amt: Math.round(h.hp - b) }); }
  slowBy(h, k, t) { if (h.guard > 0) return; if (k >= h.slow || h.slowT <= 0) h.slow = k; h.slowT = Math.max(h.slowT, t); }
  stunBy(h, t) { if (h.guard > 0 || !this.target(h)) return; h.stun = Math.max(h.stun, t); if (h.act && !h.act.done) h.act = null; h.dash = null; this.ev('stun', { id: h.id, d: t }); }
  spill(x, z, n, spread = 1) { while (n > 0) { const v = n >= 8 ? 3 : 1; n -= v; const a = this._r() * TAU, d = spread * (.3 + this._r() * .7), p = { x, z }; this.move(p, Math.sin(a) * d, Math.cos(a) * d, .25); this.drops.push({ id: this.uid++, kind: 'seed', v, x: p.x, z: p.z, x0: x, z0: z, t: 0, life: 26 }); } if (this.drops.length > 90) this.drops.splice(0, this.drops.length - 90); }
  drop(x, z, kind) { this.drops.push({ id: this.uid++, kind, x, z, x0: x, z0: z, t: 0, life: 24 }); }
  gain(h, n) {
    h.seeds += n; this.ev('seed', { id: h.id, n }); while (h.lvl < LEVELS.length && h.seeds >= LEVELS[h.lvl]) { h.lvl++; const m = h.b.hp * (1 + .07 * (h.lvl - 1)); h.hp += m - h.max + m * .08; h.max = Math.round(m); h.hp = Math.min(h.max, h.hp); this.ev('level', { id: h.id, lvl: h.lvl }); }
  }
  // everything an area or a swing can touch
  area(x, z, r, owner, fn) { for (const h of this.heroes) if (h.id !== owner && this.target(h) && Math.hypot(h.x - x, h.z - z) < r + h.r) fn(h); }
  smash(x, z, r, src, dmg, test) { // scenery and sprouts
    const T = test || (() => true); for (const p of this.pots) if (p.alive && Math.hypot(p.x - x, p.z - z) < r + p.r && T(p)) this.breakPot(p); for (const g of this.gourds) if (g.alive && !g.fuse && Math.hypot(g.x - x, g.z - z) < r + g.r && T(g)) { g.fuse = .22; g.by = src ? src.id : -1; this.ev('fuse', { i: g.id }); }
    for (const m of this.allMobs()) if (m.alive && Math.hypot(m.x - x, m.z - z) < r + m.r && T(m)) this.hurtMob(m, dmg, src); for (const d of this.decoys) if (!d.gone && (!src || d.owner !== src.id) && Math.hypot(d.x - x, d.z - z) < r + .5 && T(d)) { d.hp -= dmg; this.ev('decoyhit', { i: d.id }); if (d.hp <= 0) this.burst(d); }
  }
  allMobs() { return this.gold ? [...this.mobs, this.gold] : this.mobs; }
  breakPot(p) { p.alive = false; p.t = 22; this.ev('pot', { i: p.id, x: p.x, z: p.z }); this.spill(p.x, p.z, 2, .8); }
  hurtMob(m, dmg, src) {
    dmg = Math.round(dmg * (src ? this.power(src) : 1)); m.hp -= dmg; m.mad = src ? src.id : null; m.madT = 5; this.ev('mobhurt', { i: m.id, gold: !!m.gold, amt: dmg, x: m.x, z: m.z });
    if (m.hp <= 0) { m.alive = false; m.t = 15; this.ev('mobdie', { i: m.id, gold: !!m.gold, x: m.x, z: m.z, by: src ? src.id : -1 }); this.spill(m.x, m.z, m.gold ? 8 : 3, .8); if (m.gold) { this.drop(m.x, m.z, RARE[this._r() * RARE.length | 0]); this.gold = null; this.goldT = 30; } }
  }
  burst(d) { d.gone = true; const o = this.heroes[d.owner]; this.ev('straw', { x: d.x, z: d.z }); this.area(d.x, d.z, 2.3, d.owner, h => { this.hurt(h, 95, o); this.slowBy(h, .4, 1.2); }); }
  boom(x, z, r, dmg, src, o = {}) { this.ev('boom', { x, z, r, kind: o.kind || 'gourd' }); for (const h of this.heroes) if (this.target(h) && Math.hypot(h.x - x, h.z - z) < r + h.r) { const own = src && h.id === src.id; this.hurt(h, own ? dmg * .5 : dmg, src); if (o.knock && h.guard <= 0) { const a = Math.atan2(h.x - x, h.z - z); h.dash = { vx: Math.sin(a) * o.knock, vz: Math.cos(a) * o.knock, t: .22, soft: true }; } } this.smash(x, z, r, src, dmg); }

  // ---------- one tick
  step(dt, inputs) {
    this.events = []; if (this.over) { this.t += dt; return this.events; } this.t += dt; if (this.t >= this.len) this.finish();
    for (const g of this.gates) if (g.shut > 0) { g.shut -= dt; if (g.shut <= 0) { g.shut = 0; this.ev('gate', { i: this.gates.indexOf(g), shut: false }); } }
    const domes = this.zones.filter(z => z.kind === 'dome'), frozen = (e, own) => domes.some(z => z.owner !== own && Math.hypot(e.x - z.x, e.z - z.z) < z.r);
    for (const h of this.heroes) { const f = h.dead <= 0 && h.untouch <= 0 && h.guard <= 0 && frozen(h, h.id); if (f !== h.froz) { h.froz = f; this.ev('froz', { id: h.id, on: f }); } if (!f) this.stepHero(h, inputs[h.id] || {}, dt); }
    for (let i = 0; i < this.heroes.length; i++) for (let j = i + 1; j < this.heroes.length; j++) { const a = this.heroes[i], b = this.heroes[j]; if (!this.target(a) || !this.target(b) || a.dash || b.dash || a.pull || b.pull) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, q = a.r + b.r; if (d < q) { const k = (q - d) * .5; if (!a.froz) this.move(a, -dx / d * k, -dz / d * k, a.r); if (!b.froz) this.move(b, dx / d * k, dz / d * k, b.r); } }
    this.stepShots(dt, frozen); this.stepWorld(dt, frozen); return this.events;
  }
  busy(h) { return h.act && !(h.act.k === 'atk' && h.act.done); }
  stepHero(h, u, dt) {
    if (h.dead > 0) { h.dead -= dt; if (h.dead <= 0) this.respawn(h); return; }
    for (const k in h.cd) if (h.cd[k] > 0) h.cd[k] = Math.max(0, h.cd[k] - dt * (k === 'atk' && h.winter > 0 ? 2.4 : 1));
    for (const k of ['stun', 'root', 'slowT', 'reveal', 'haste', 'giant', 'winter', 'guard', 'untouch', 'byT', 'bub', 'amb']) if (h[k] > 0) { h[k] -= dt; if (h[k] <= 0) { h[k] = 0; if (k === 'giant') { h.max = Math.round(h.b.hp * (1 + .07 * (h.lvl - 1))); h.hp = Math.min(h.hp, h.max); this.ev('giant', { id: h.id, on: false }); } if (k === 'winter') this.ev('winter', { id: h.id, on: false }); if (k === 'byT') h.by = null; } }
    if (h.invis > 0) { h.invis -= dt; if (h.invis <= 0) { h.invis = 0; this.ev('vanish', { id: h.id, on: false }); } } if (h.shieldT > 0) { h.shieldT -= dt; if (h.shieldT <= 0) { h.shield = 0; this.ev('barkoff', { id: h.id }); } }
    h.r = h.b.r * (h.giant > 0 ? 1.35 : 1); h.quiet += dt; if (h.quiet > 4.5 && h.hp < h.max) h.hp = Math.min(h.max, h.hp + h.max * .035 * dt); while (h.hist.length && h.hist[0][0] < this.t - 2.5) h.hist.shift();
    const ox = h.x, oz = h.z;
    if (h.pull) { // on the end of the chain
      const o = this.heroes[h.pull.by], tx = o.x + Math.sin(o.yaw) * 1.5, tz = o.z + Math.cos(o.yaw) * 1.5, d = Math.hypot(tx - h.x, tz - h.z), s = 23 * dt; h.pull.t += dt; h.stun = Math.max(h.stun, .12);
      if (d <= s || h.pull.t > .9) { h.pull = null; h.stun = .32; } else { h.x += (tx - h.x) / d * s; h.z += (tz - h.z) / d * s; } this.push(h, h.r); h.vx = h.vz = 0; return;
    }
    if (h.dash) { const d = h.dash; d.t -= dt; if (d.ghost) { h.x += d.vx * dt; h.z += d.vz * dt; } else this.move(h, d.vx * dt, d.vz * dt, h.r); if (d.t <= 0) { h.dash = null; if (d.ghost) { h.x = d.x; h.z = d.z; this.push(h, h.r); } if (d.end) d.end(); } if (!d.soft) { h.vx = d.vx; h.vz = d.vz; if (h.act) this.stepAct(h, u, dt); return; } }
    if (h.stun > 0) { h.vx *= .8; h.vz *= .8; h.buf = null; return; }
    // what do they want to do?
    const ax = (u.ax ?? h.x + Math.sin(h.yaw)) - h.x, az = (u.az ?? h.z + Math.cos(h.yaw)) - h.z, aim = Math.hypot(ax, az) > .05 ? Math.atan2(ax, az) : h.yaw;
    for (const k of ['q', 'e', 'r', 'item', 'use']) if (u[k]) h.buf = { k, t: .28 }; if (h.buf) { h.buf.t -= dt; if (h.buf.t <= 0) h.buf = null; }
    if (h.buf && !this.busy(h)) { const k = h.buf.k; if (k === 'use') { h.buf = null; this.use(h); } else if (k === 'item') { if (h.item) { h.buf = null; h.act = { k: 'item', t: 0, w: .2, d: .42, mv: .7, aim, px: u.ax ?? h.x, pz: u.az ?? h.z, item: h.item }; this.ev('act', { id: h.id, k: 'item', item: h.item }); } } else if (h.cd[k] <= 0) { h.buf = null; this.cast(h, k, aim, u); } }
    if (u.atk && !h.act && h.cd.atk <= 0) { const A = h.b.atk, q = h.winter > 0 ? .5 : 1; h.act = { k: 'atk', t: 0, w: A.wind * q, d: A.wind * q + (A.melee ? .16 : .10), mv: h.b.mv, aim }; h.cd.atk = A.cd; h.combo++; this.ev('act', { id: h.id, k: 'atk', n: h.combo, wind: A.wind * q }); }
    let sp = h.b.sp * (h.slowT > 0 ? 1 - h.slow : 1) * (h.haste > 0 ? 1.42 : 1) * (h.invis > 0 ? 1.2 : 1) * (h.root > 0 ? 0 : 1) * (h.hold > 0 ? .3 : 1); if (h.act) sp *= h.act.mv; if (h.hold > 0) h.hold -= dt;
    let mx = u.mx || 0, mz = u.mz || 0; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; } const k = 1 - Math.exp(-16 * dt); h.vx += (mx * sp - h.vx) * k; h.vz += (mz * sp - h.vz) * k;
    if (h.act && h.act.aim !== undefined && !(h.act.k === 'atk' && !h.act.done)) { if (h.act.track && h.act.t < h.act.track) h.act.aim += clamp(wrap(aim - h.act.aim), -1.1 * dt, 1.1 * dt); this.turn(h, h.act.aim, 26, dt); } else { if (h.act) h.act.aim = aim; this.turn(h, u.face ? aim : ml > .1 && !h.act ? Math.atan2(mx, mz) : h.act ? aim : h.yaw, 16, dt); }
    this.move(h, h.vx * dt, h.vz * dt, h.r); const rx = (h.x - ox) / dt, rz = (h.z - oz) / dt; if (Math.hypot(rx, rz) < Math.hypot(h.vx, h.vz)) { h.vx = rx; h.vz = rz; }
    if (h.act) this.stepAct(h, u, dt); this.pickups(h, dt, ml);
  }
  turn(h, a, k, dt) { h.yaw = wrap(h.yaw + wrap(a - h.yaw) * (1 - Math.exp(-k * dt))); }
  stepAct(h, u, dt) { const a = h.act; a.t += dt; if (!a.done && a.t >= a.w) { a.done = true; this.fire(h, a); } if (h.act === a && a.t >= a.d) h.act = null; }
  cast(h, k, aim, u) {
    const s = SKILLS[h.key][k], px = u.ax ?? h.x + Math.sin(aim) * 5, pz = u.az ?? h.z + Math.cos(aim) * 5; h.cd[k] = s.c; h.act = { k, t: 0, w: s.w, d: s.d, mv: s.mv, aim, px, pz }; if (h.key === 'tatters' && k === 'r') h.act.track = .75;
    if (h.invis > 0 && k !== 'q') this.unveil(h); h.guard = 0; this.ev('act', { id: h.id, k, aim });
  }
  unveil(h) { if (h.invis > 0) { h.invis = 0; h.amb = .35; this.ev('vanish', { id: h.id, on: false }); } h.reveal = Math.max(h.reveal, 1); }
  shot(h, o) { const s = { id: this.uid++, owner: h.id, x: h.x + Math.sin(o.a) * .7, z: h.z + Math.cos(o.a) * .7, vx: Math.sin(o.a) * o.v, vz: Math.cos(o.a) * o.v, left: o.range, r: o.rad || .28, hit: [], ...o }; this.shots.push(s); this.ev('shoot', { id: h.id, s: s.id, kind: s.kind, f: o.frost ? 1 : 0 }); return s; }

  fire(h, a) {
    const S = Math.sin(a.aim), C = Math.cos(a.aim), key = h.key + '.' + a.k, reach = (m) => { let d = Math.hypot(a.px - h.x, a.pz - h.z), k = d > m ? m / d : 1; return [h.x + (a.px - h.x) * k, h.z + (a.pz - h.z) * k]; };
    if (a.k === 'atk') {
      const A = h.b.atk, amb = h.invis > 0 || h.amb > 0; this.unveil(h); h.guard = 0;
      if (A.melee) {
        const R = A.melee * (h.giant > 0 ? 1.3 : 1); let n = 0; const inArc = e => { const d = Math.hypot(e.x - h.x, e.z - h.z); return d < .9 || Math.abs(wrap(Math.atan2(e.x - h.x, e.z - h.z) - a.aim)) < A.arc; };
        this.area(h.x, h.z, R - .35, h.id, e => { if (!inArc(e) || !this.los(h.x, h.z, e.x, e.z)) return; const back = h.key === 'flick' && Math.abs(wrap(Math.atan2(e.x - h.x, e.z - h.z) - e.yaw)) < 1.0; n++; this.hurt(e, (A.dmg + (amb ? 60 : 0)) * (back ? 1.2 : 1), h, { crit: back || amb }); });
        this.smash(h.x, h.z, R - .4, h, A.dmg, inArc); this.ev('swing', { id: h.id, n, aim: a.aim });
      } else this.shot(h, { kind: A.kind, a: a.aim, v: A.v, range: A.range, dmg: A.dmg, pierce: h.winter > 0, slow: h.winter > 0 ? .3 : 0 });
      return;
    }
    if (a.k === 'item') return this.useItem(h, a, reach);
    switch (key) {
      case 'gnomon.q': { const back = h.hist.reduce((s, q) => s + q[1], 0) * .65; this.skip(h, a.aim); if (back > 0) this.heal(h, back); h.hist = []; h.root = 0; this.ev('skip', { id: h.id, x: h.x, z: h.z, x2: h.dash.x, z2: h.dash.z }); break; }
      case 'gnomon.e': this.zones.push({ id: this.uid++, kind: 'clock', owner: h.id, x: h.x, z: h.z, r: 4.3, t: 0, life: .62, a0: a.aim, hit: [] }); this.ev('clock', { id: h.id, x: h.x, z: h.z, r: 4.3, a: a.aim }); break;
      case 'gnomon.r': this.zones.push({ id: this.uid++, kind: 'dome', owner: h.id, x: h.x, z: h.z, r: 4.6, t: 0, life: 2.7 }); this.ev('dome', { x: h.x, z: h.z, r: 4.6, d: 2.7 }); break;
      case 'fathom.q': this.shot(h, { kind: 'anchor', a: a.aim, v: 25, range: 11.5, dmg: 95, rad: .5 }); h.hold = .5; break;
      case 'fathom.e': h.bub = 4.6; this.zones.push({ id: this.uid++, kind: 'bubbles', owner: h.id, follow: true, x: h.x, z: h.z, r: 2.9, t: 0, life: 4.6, tick: 0 }); this.ev('bubbles', { id: h.id }); break;
      case 'fathom.r': this.zones.push({ id: this.uid++, kind: 'whirl', owner: h.id, follow: true, x: h.x, z: h.z, r: 5.2, t: 0, life: 2.45, tick: 0 }); this.ev('whirl', { id: h.id, d: 2.45 }); break;
      case 'flick.q': h.invis = 4.2; h.reveal = 0; this.ev('vanish', { id: h.id, on: true, x: h.x, z: h.z }); break;
      case 'flick.e': this.shot(h, { kind: 'tongue', a: a.aim, v: 36, range: 8.2, dmg: 0, rad: .42 }); h.hold = .3; break;
      case 'flick.r': h.cuts = { n: 6, t: 0 }; h.untouch = 1.6; h.act = { k: 'cuts', t: 0, w: 9, d: 1.6, mv: 0, aim: a.aim, done: true }; this.ev('cuts', { id: h.id, on: true }); this.zones.push({ id: this.uid++, kind: 'cuts', owner: h.id, follow: true, x: h.x, z: h.z, r: 5.2, t: 0, life: 1.55, tick: 0, n: 0 }); break;
      case 'neva.q': { const vol = []; for (let i = -2; i <= 2; i++) this.shot(h, { kind: 'arrow', a: a.aim + i * .17, v: 19, range: 8, dmg: 74, slow: .36, slowT: 1.5, vol, frost: true }); this.ev('fan', { id: h.id }); break; }
      case 'neva.e': { const [px, pz] = reach(6.5), nx = Math.cos(a.aim), nz = -Math.sin(a.aim), L = []; for (let i = -2; i <= 2; i++) { const x = px + nx * i * 1.02 - S * Math.abs(i) * .16, z = pz + nz * i * 1.02 - C * Math.abs(i) * .16; if (this.opaqueAt(x, z)) continue; const b = { id: this.uid++, x, z, r: .62, t: 0, life: 3.6 }; this.ice.push(b); L.push(b); } for (const o of this.heroes) if (o.dead <= 0) this.push(o, o.r); this.ev('icewall', { b: L.map(b => ({ id: b.id, x: b.x, z: b.z })), a: a.aim }); break; }
      case 'neva.r': h.winter = 5; h.cd.atk = 0; this.ev('winter', { id: h.id, on: true }); break;
      case 'tatters.q': { const [px, pz] = reach(9.5); this.lob(h, 'jar', px, pz, .5); break; }
      case 'tatters.e': { const d = { id: this.uid++, owner: h.id, x: h.x, z: h.z, yaw: h.yaw, hp: 150, t: 0, life: 5 }; this.decoys.push(d); this.leap(h, a.aim); this.ev('decoy', { i: d.id, x: d.x, z: d.z, yaw: d.yaw, id: h.id }); break; }
      case 'tatters.r': { const x = h.x + S * .8, z = h.z + C * .8, L = 46; this.ev('longshot', { id: h.id, x, z, a: a.aim, L }); const near = (e, w) => { const dx = e.x - x, dz = e.z - z, f = dx * S + dz * C; return f > -.3 && f < L && Math.abs(dx * C - dz * S) < w; }; for (const o of this.heroes) if (o !== h && this.target(o) && near(o, o.r + .42)) { this.hurt(o, 295, h, { crit: true }); if (o.guard <= 0) o.dash = { vx: S * 9, vz: C * 9, t: .2, soft: true }; } this.smash(x + S * L / 2, z + C * L / 2, L / 2, h, 200, e => near(e, (e.r || .5) + .4)); break; }
    }
  }
  // the moves that carry a hero along, kept apart so a player's own screen can run them at once
  skip(h, aim) { const S = Math.sin(aim), C = Math.cos(aim); let d = 5.6; while (d > 1 && !this.free(h.x + S * d, h.z + C * d, h.r)) d -= .25; h.dash = { vx: S * d / .2, vz: C * d / .2, t: .2, ghost: true, x: h.x + S * d, z: h.z + C * d }; h.root = 0; }
  leap(h, aim) { h.dash = { vx: -Math.sin(aim) * 17, vz: -Math.cos(aim) * 17, t: .3 }; h.root = 0; }
  drag(z, h, dt) { const dx = z.x - h.x, dz = z.z - h.z, d = Math.hypot(dx, dz) || 1; if (d > 1.3) { const s = 3.7 * dt; this.move(h, dx / d * s + dz / d * s * .5, dz / d * s - dx / d * s * .5, h.r); } }
  lob(h, kind, x, z, d) { const l = { id: this.uid++, kind, owner: h.id, x0: h.x, z0: h.z, x1: x, z1: z, t: 0, d }; this.lobs.push(l); this.ev('lob', { l: l.id, kind }); }
  useItem(h, a, reach) {
    const it = a.item; if (h.item !== it) return; h.item = null; this.ev('item', { id: h.id, item: it }); if (it !== 'boots' && it !== 'bark') this.unveil(h);
    if (it === 'bomb') { const [x, z] = reach(9); this.lob(h, 'bomb', x, z, .5); }
    else if (it === 'snare') { const [x, z] = reach(2.2); this.zones.push({ id: this.uid++, kind: 'snare', owner: h.id, x, z, r: 1.0, t: 0, life: 45 }); this.ev('snare', { x, z, id: h.id }); }
    else if (it === 'boots') { h.haste = 5; h.slowT = 0; h.root = 0; } else if (it === 'bark') { h.shield = 260; h.shieldT = 7; this.ev('barkon', { id: h.id }); }
    else if (it === 'giant') { h.giant = 10; h.max = Math.round(h.max * 1.5); h.hp = Math.min(h.max, h.hp + h.max * .33); this.ev('giant', { id: h.id, on: true }); }
    else if (it === 'comet') { const [x, z] = reach(12); this.zones.push({ id: this.uid++, kind: 'comet', owner: h.id, x, z, r: 3.6, t: 0, life: 1.15 }); this.ev('comet', { x, z, r: 3.6, d: 1.15 }); }
    else if (it === 'bell') { let b = null, bd = 13; for (const o of this.heroes) if (o !== h && this.target(o) && this.sees(h, o)) { const d = Math.hypot(o.x - h.x, o.z - h.z), w = d + Math.abs(wrap(Math.atan2(o.x - h.x, o.z - h.z) - a.aim)) * 3; if (d < 13 && w < bd) { bd = w; b = o; } } if (b) { const x = h.x, z = h.z; this.ev('swap', { a: h.id, b: b.id, x, z, x2: b.x, z2: b.z }); h.x = b.x; h.z = b.z; b.x = x; b.z = z; h.dash = b.dash = null; this.stunBy(b, .7); } else { h.item = 'bell'; this.ev('nope', { id: h.id }); } }
  }
  use(h) {
    for (const l of this.levers) if (Math.hypot(l.x - h.x, l.z - h.z) < 2.3) { const g = this.gates[l.gate]; if (g.shut > 0) return; g.shut = 7; this.ev('lever', { i: this.levers.indexOf(l) }); this.ev('gate', { i: l.gate, shut: true }); for (const o of this.heroes) if (o.dead <= 0) this.push(o, o.r); return; }
    for (const w of this.wells) if (Math.hypot(w.x - h.x, w.z - h.z) < 1.9 && !(h.wellT > this.t)) { const q = this.wells[w.to]; h.wellT = this.t + 4; this.ev('well', { id: h.id, x: w.x, z: w.z, x2: q.x, z2: q.z }); h.untouch = .5; const a = Math.atan2(-q.x, -q.z), p = { x: q.x + Math.sin(a) * 1.7, z: q.z + Math.cos(a) * 1.7 }; this.push(p, h.r); h.dash = { vx: 0, vz: 0, t: .4, ghost: true, x: p.x, z: p.z }; return; }
  }
  nearUse(h) { for (const l of this.levers) if (Math.hypot(l.x - h.x, l.z - h.z) < 2.3 && this.gates[l.gate].shut <= 0) return { k: 'lever', x: l.x, z: l.z }; for (const w of this.wells) if (Math.hypot(w.x - h.x, w.z - h.z) < 1.9 && !(h.wellT > this.t)) return { k: 'well', x: w.x, z: w.z }; return null; }
  pickups(h, dt, ml) {
    for (const d of this.drops) { if (d.gone || d.t < .3) continue; const q = Math.hypot(d.x - h.x, d.z - h.z); if (d.kind === 'seed') { if (q < 2.0) { const s = 11 * dt / (q || 1); d.x += (h.x - d.x) * Math.min(1, s); d.z += (h.z - d.z) * Math.min(1, s); } if (q < .7) { d.gone = true; this.gain(h, d.v); } } else if (q < 1.1 && !h.item) { d.gone = true; h.item = d.kind; this.ev('got', { id: h.id, item: d.kind }); } }
    for (const p of this.pears) if (p.alive && h.hp < h.max && Math.hypot(p.x - h.x, p.z - h.z) < 1.1) { p.alive = false; p.t = 20; this.heal(h, h.max * .32); this.ev('pear', { i: p.id, id: h.id }); }
    let near = null; for (const c of this.chests) if (!c.open && Math.hypot(c.x - h.x, c.z - h.z) < 1.75) near = c;
    if (near && !h.act && h.invis <= 0 && (h.quiet > .4)) { if (!h.opening || h.opening.i !== near.id) { h.opening = { i: near.id, t: 0 }; this.ev('opening', { id: h.id, i: near.id }); } h.opening.t += dt * (ml > .1 ? .5 : 1); if (h.opening.t >= 1.0) { h.opening = null; near.open = true; near.t = 20 + this._r() * 8; const it = ITEMS[this._r() * ITEMS.length | 0]; this.ev('chest', { i: near.id, id: h.id, item: it, x: near.x, z: near.z }); if (!h.item) { h.item = it; this.ev('got', { id: h.id, item: it }); } else this.drop(near.x, near.z, it); this.spill(near.x, near.z, 3, 1.4); } }
    else if (h.opening) h.opening = null;
  }
  respawn(h) {
    let b = this.starts[0], bd = -1; for (const s of this.starts) { let d = 99; for (const o of this.heroes) if (o !== h && o.dead <= 0) d = Math.min(d, Math.hypot(o.x - s.x, o.z - s.z)); d += this._r() * 4; if (d > bd) { bd = d; b = s; } }
    this._place(h, b); h.dead = 0; h.max = Math.round(h.b.hp * (1 + .07 * (h.lvl - 1))); h.hp = h.max; h.guard = 2.2; h.act = h.dash = h.pull = h.buf = null; h.stun = h.root = h.slowT = 0; h.quiet = 9; h.hist = []; h.cd.atk = 0; h.cd.q = Math.min(h.cd.q, 1); h.cd.e = Math.min(h.cd.e, 1); this.ev('spawn', { id: h.id });
  }
  stepShots(dt, frozen) {
    for (const s of this.shots) {
      if (s.gone) continue; const o = this.heroes[s.owner]; if (frozen(s, s.owner) || o.froz) continue;
      if (s.back) { // the anchor on its way home
        const d = Math.hypot(o.x - s.x, o.z - s.z), v = 30 * dt; if (d < 1.2 || o.dead > 0) { s.gone = true; this.ev('shotend', { s: s.id, kind: s.kind, home: true, id: o.id }); } else { s.x += (o.x - s.x) / d * v; s.z += (o.z - s.z) / d * v; if (s.grab !== undefined) { const g = this.heroes[s.grab]; if (g.pull) { s.x = g.x; s.z = g.z; } else s.grab = undefined; } } continue;
      }
      const L = Math.hypot(s.vx, s.vz) * dt, n = Math.max(1, Math.ceil(L / .3));
      for (let i = 0; i < n && !s.gone && !s.back; i++) {
        s.x += s.vx * dt / n; s.z += s.vz * dt / n; s.left -= L / n; let wall = this.opaqueAt(s.x, s.z), iceB = null; if (s.kind !== 'tongue' || true) for (const b of this.ice) if (Math.hypot(b.x - s.x, b.z - s.z) < b.r + .05 && (s.owner !== undefined)) { if (!(o.key === 'neva')) { wall = true; iceB = b; } }
        if (wall) { if (s.kind === 'tongue') this.zip(o, s.x - s.vx * .02, s.z - s.vz * .02, null); this.end(s, true); break; }
        for (const h of this.heroes) if (h !== o && this.target(h) && !s.hit.includes(h.id) && Math.hypot(h.x - s.x, h.z - s.z) < s.r + h.r) {
          s.hit.push(h.id); if (s.kind === 'anchor') { this.hurt(h, s.dmg, o); if (h.dead <= 0 && h.guard <= 0) { h.act = h.dash = null; h.pull = { by: o.id, t: 0 }; h.stun = .4; s.grab = h.id; this.ev('hooked', { id: h.id, by: o.id }); } this.end(s); break; }
          if (s.kind === 'tongue') { this.zip(o, h.x, h.z, h); this.end(s); break; }
          const again = s.vol && s.vol.includes(h.id); if (s.vol) s.vol.push(h.id); this.hurt(h, again ? s.dmg * .35 : s.dmg, o); if (s.slow) this.slowBy(h, s.slow, s.slowT || 1.2); if (!s.pierce) { this.end(s, false, true); break; } else this.ev('spark', { x: s.x, z: s.z });
        }
        if (s.gone || s.back) break;
        for (const m of this.allMobs()) if (m.alive && !s.hit.includes('m' + m.id + (m.gold ? 'g' : '')) && Math.hypot(m.x - s.x, m.z - s.z) < s.r + m.r) { s.hit.push('m' + m.id + (m.gold ? 'g' : '')); if (s.kind === 'tongue') { this.zip(o, m.x, m.z, null, m); this.end(s); break; } this.hurtMob(m, s.dmg, o); if (s.slow) { m.slow = s.slow; m.slowT = 1.5; } if (!s.pierce) { this.end(s, false, true); break; } }
        if (s.gone || s.back) break;
        for (const d of this.decoys) if (!d.gone && d.owner !== s.owner && Math.hypot(d.x - s.x, d.z - s.z) < s.r + .5) { d.hp -= s.dmg; this.ev('decoyhit', { i: d.id }); if (d.hp <= 0) this.burst(d); if (s.kind === 'tongue') this.zip(o, d.x, d.z, null); this.end(s, false, true); break; }
        if (s.gone || s.back) break;
        for (const p of this.pots) if (p.alive && Math.hypot(p.x - s.x, p.z - s.z) < s.r + p.r * .8) { this.breakPot(p); if (!s.pierce && s.kind !== 'anchor' && s.kind !== 'tongue') this.end(s, false, true); break; }
        for (const g of this.gourds) if (g.alive && !g.fuse && Math.hypot(g.x - s.x, g.z - s.z) < s.r + g.r * .8) { g.fuse = .12; g.by = o.id; this.ev('fuse', { i: g.id }); if (!s.pierce && s.kind !== 'anchor') this.end(s, false, true); break; }
        if (!s.gone && s.left <= 0) this.end(s);
      }
    }
    this.shots = this.shots.filter(s => !s.gone);
    for (const l of this.lobs) { if (frozen({ x: l.x0 + (l.x1 - l.x0) * l.t / l.d, z: l.z0 + (l.z1 - l.z0) * l.t / l.d }, l.owner)) continue; l.t += dt; if (l.t >= l.d) { l.gone = true; const o = this.heroes[l.owner]; if (l.kind === 'bomb') this.boom(l.x1, l.z1, 2.6, 165, o, { knock: 12, kind: 'bomb' }); else { this.zones.push({ id: this.uid++, kind: 'hornets', owner: l.owner, x: l.x1, z: l.z1, r: 2.5, t: 0, life: 3.6, tick: 0 }); this.ev('jar', { x: l.x1, z: l.z1, r: 2.5 }); this.smash(l.x1, l.z1, 1.5, o, 40); } } }
    this.lobs = this.lobs.filter(l => !l.gone);
  }
  end(s, wall, hit) { if (s.kind === 'anchor' && !s.back) { s.back = true; this.ev('clank', { x: s.x, z: s.z, wall: !!wall }); return; } s.gone = true; this.ev('shotend', { s: s.id, kind: s.kind, x: s.x, z: s.z, wall: !!wall, hit: !!hit }); }
  zip(h, x, z, foe, mob) { // the tongue sticks: fly there
    if (h.dead > 0) return; const a = Math.atan2(x - h.x, z - h.z); let gx = x - Math.sin(a) * .75, gz = z - Math.cos(a) * .75; if (foe) { const bx = x + Math.sin(a) * 1.05, bz = z + Math.cos(a) * 1.05; if (this.free(bx, bz, h.r)) { gx = bx; gz = bz; } }
    const d = Math.hypot(gx - h.x, gz - h.z), T = Math.max(.08, d / 30); this.ev('zip', { id: h.id, x, z, d: T, foe: foe ? foe.id : -1 }); if (foe) this.stunBy(foe, T + .4);
    h.dash = { vx: (gx - h.x) / T, vz: (gz - h.z) / T, t: T, ghost: true, x: gx, z: gz, end: () => { if (foe && this.target(foe)) { h.yaw = Math.atan2(foe.x - h.x, foe.z - h.z); this.hurt(foe, 60, h); h.cd.atk = 0; } if (mob && mob.alive) this.hurtMob(mob, 80, h); } };
  }
  stepWorld(dt, frozen) {
    for (const z of this.zones) {
      const o = this.heroes[z.owner]; if (z.follow && o.froz) continue; z.t += dt; if (z.follow) { z.x = o.x; z.z = o.z; }
      if (z.kind === 'clock') { const p = clamp(z.t / .55, 0, 1) * TAU; this.area(z.x, z.z, z.r, z.owner, h => { const a = (wrap(z.a0 - Math.atan2(h.x - z.x, h.z - z.z)) + TAU) % TAU; if (a <= p && !z.hit.includes(h.id)) { z.hit.push(h.id); this.hurt(h, 120, o); this.slowBy(h, .42, 1.8); } }); if (!z.sm && z.t > .2) { z.sm = true; this.smash(z.x, z.z, z.r, o, 105); } }
      else if (z.kind === 'bubbles' || z.kind === 'whirl' || z.kind === 'hornets') {
        const W = z.kind === 'whirl'; if (W) this.area(z.x, z.z, z.r, z.owner, h => { if (h.guard > 0 || h.froz) return; this.drag(z, h, dt); }); if (W && (o.stun > 0 || o.dead > 0)) { z.gone = true; this.ev('whirlend', { id: o.id }); }
        z.tick -= dt; if (z.tick <= 0) { z.tick += .25; const D = W ? 23 : z.kind === 'bubbles' ? 12 : 18; this.area(z.x, z.z, z.r, z.owner, h => { this.hurt(h, D, o, { dot: true }); this.slowBy(h, W ? .25 : z.kind === 'bubbles' ? .22 : .32, .4); }); for (const m of this.allMobs()) if (m.alive && Math.hypot(m.x - z.x, m.z - z.z) < z.r) this.hurtMob(m, D * 1.4, o); }
      } else if (z.kind === 'cuts') {
        z.tick -= dt; if (z.tick <= 0 && z.n < 6) { z.tick += .25; let b = null, bd = 6.2; for (const h of this.heroes) if (h !== o && this.target(h)) { const d = Math.hypot(h.x - o.x, h.z - o.z) + (z.last === h.id ? 1.5 : 0); if (d < bd) { bd = d; b = h; } } if (b) { z.n++; z.last = b.id; const a = this._r() * TAU, x0 = o.x, z0 = o.z, p = { x: b.x + Math.sin(a) * 1.1, z: b.z + Math.cos(a) * 1.1 }; this.push(p, o.r); o.x = p.x; o.z = p.z; o.yaw = Math.atan2(b.x - o.x, b.z - o.z); this.ev('cut', { id: o.id, x: x0, z: z0, x2: o.x, z2: o.z, to: b.id }); this.hurt(b, 47, o); } else { z.t = z.life; o.untouch = .05; } } if (z.t >= z.life) { o.untouch = 0; o.act = null; this.ev('cuts', { id: o.id, on: false }); }
      } else if (z.kind === 'snare') { if (z.t > .7) this.area(z.x, z.z, z.r - .5, z.owner, h => { if (z.gone || h.guard > 0) return; z.gone = true; this.hurt(h, 70, o); h.root = 1.7; h.reveal = 2; this.ev('snap', { x: z.x, z: z.z, id: h.id }); }); }
      else if (z.kind === 'comet' && z.t >= z.life && !z.gone) { this.boom(z.x, z.z, z.r, 340, o, { kind: 'comet', knock: 10 }); }
      if (z.t >= z.life) z.gone = true;
    }
    this.zones = this.zones.filter(z => { if (z.gone) this.ev('zoneend', { z: z.id, kind: z.kind }); return !z.gone; });
    for (const b of this.ice) { b.t += dt; if (b.t > b.life) { b.gone = true; this.ev('icebreak', { i: b.id, x: b.x, z: b.z }); } } this.ice = this.ice.filter(b => !b.gone);
    for (const d of this.decoys) { d.t += dt; if (d.t > d.life && !d.gone) this.burst(d); } this.decoys = this.decoys.filter(d => { if (d.gone) this.ev('decoyend', { i: d.id }); return !d.gone; });
    for (const d of this.drops) { d.t += dt; if (d.t > d.life) d.gone = true; } this.drops = this.drops.filter(d => !d.gone);
    for (const p of this.pots) if (!p.alive && (p.t -= dt) <= 0) { p.alive = true; this.ev('potback', { i: p.id }); } for (const p of this.pears) if (!p.alive && (p.t -= dt) <= 0) p.alive = true;
    for (const c of this.chests) if (c.open && (c.t -= dt) <= 0) { c.open = false; this.ev('chestback', { i: c.id }); }
    for (const g of this.gourds) { if (!g.alive) { if ((g.t -= dt) <= 0) { g.alive = true; g.fuse = 0; } } else if (g.fuse > 0 && (g.fuse -= dt) <= 0) { g.alive = false; g.fuse = 0; g.t = 18; this.boom(g.x, g.z, 2.5, 150, g.by >= 0 ? this.heroes[g.by] : null, { knock: 11 }); } }
    for (const m of this.mobs) this.stepMob(m, dt, frozen);
    if (this.gold) { this.stepGold(this.gold, dt, frozen); } else if ((this.goldT -= dt) <= 0) { const L = M.spots.K, k = L.slice().sort((a, b) => this.minHero(b) - this.minHero(a))[this._r() * 3 | 0]; this.gold = { ...this._mob(k, 0), gold: true, hp: 300, max: 300, r: .5, life: 38 }; this.ev('gold', { x: k.x, z: k.z }); }
  }
  minHero(p) { let d = 99; for (const h of this.heroes) if (h.dead <= 0) d = Math.min(d, Math.hypot(h.x - p.x, h.z - p.z)); return d; }
  stepMob(m, dt, frozen) {
    if (!m.alive) { if ((m.t -= dt) <= 0) { Object.assign(m, this._mob({ x: m.hx, z: m.hz }, m.id)); this.ev('mobback', { i: m.id }); } return; } if (frozen(m, -1)) return; if (m.slowT > 0) m.slowT -= dt; if (m.madT > 0) { m.madT -= dt; if (m.madT <= 0) m.mad = null; } if (m.cd > 0) m.cd -= dt;
    let tx = m.tx, tz = m.tz, sp = 1.5; const h = m.mad !== null && m.mad !== undefined ? this.heroes[m.mad] : null; if (h && h.dead <= 0 && h.invis <= 0 && Math.hypot(m.x - m.hx, m.z - m.hz) < 7) { tx = h.x; tz = h.z; sp = 3.3; } else if (Math.hypot(tx - m.x, tz - m.z) < .3 || m.stuck > 1) { m.stuck = 0; if ((m.wait -= dt) <= 0) { m.wait = .8 + this._r() * 2; const a = this._r() * TAU, d = this._r() * 2.2; m.tx = m.hx + Math.sin(a) * d; m.tz = m.hz + Math.cos(a) * d; } sp = 0; }
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz); if (h && sp > 2 && d < m.r + h.r + .25) { sp = 0; if (m.cd <= 0) { m.cd = 1.1; this.ev('bite', { i: m.id }); this.hurt(h, 22, null); } } if (sp > 0 && d > .1) { if (m.slowT > 0) sp *= 1 - m.slow; const x = m.x, z = m.z; this.move(m, dx / d * sp * dt, dz / d * sp * dt, m.r); if (Math.hypot(m.x - x, m.z - z) < sp * dt * .3) m.stuck = (m.stuck || 0) + dt; m.yaw = wrap(m.yaw + wrap(Math.atan2(dx, dz) - m.yaw) * Math.min(1, 8 * dt)); m.hop += dt * (sp > 2 ? 3.2 : 1.9); }
  }
  stepGold(m, dt, frozen) {
    m.life -= dt; if (m.life <= 0) { this.ev('goldgone', { x: m.x, z: m.z }); this.gold = null; this.goldT = 22; return; } if (frozen(m, -1)) return; if (m.slowT > 0) m.slowT -= dt;
    m.think = (m.think || 0) - dt; if (m.think <= 0) { m.think = .25; let best = null, bs = -1e9; const r0 = M.row(m.z), c0 = M.col(m.x); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, d = 3.2, x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; if (!this.walk(m.x, m.z, x, z, m.r)) continue; let s = this._r() * .8 - Math.abs(wrap(a - m.yaw)) * .5; for (const h of this.heroes) if (h.dead <= 0) { const q = Math.hypot(h.x - x, h.z - z); if (q < 9) s -= (9 - q) * 1.1; } s -= Math.hypot(x, z) * .02; if (s > bs) { bs = s; best = [x, z]; } } if (best) { m.tx = best[0]; m.tz = best[1]; } }
    const near = this.minHero(m), sp = (near < 7 ? 4.7 : 2) * (m.slowT > 0 ? 1 - m.slow : 1), dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz); if (d > .15) { this.move(m, dx / d * sp * dt, dz / d * sp * dt, m.r); m.yaw = wrap(m.yaw + wrap(Math.atan2(dx, dz) - m.yaw) * Math.min(1, 10 * dt)); m.hop += dt * (near < 7 ? 3.6 : 2); }
  }
}
