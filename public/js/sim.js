// The rules of Hedgefall. No drawing, no sound, no DOM: step(dt, inputs) moves the world and
// fills this.events, which the screen turns into animation. The room server runs this same file.
import { getMap, CELL, roundR } from './map.js';
import { HEROES, SKILLS, OPENS, LEVELS, GROW, READY, skillAt, ranksAt, mayRaise, points, ITEM, CHEST, RARE, MODES, SIEGE, ORDER, XP, CRACK, LEASH, AIM } from './rules.js';
export { HEROES, SKILLS, OPENS, LEVELS, ITEM, CHEST, RARE, MODES, SIEGE, ORDER };

const TAU = Math.PI * 2, { sin, cos, hypot, atan2, max, min, round, abs } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const bag = Object.entries(CHEST).flatMap(([k, n]) => Array(n).fill(k));
// timers on a hero that simply run out
const RUN = ['stun', 'root', 'slowT', 'reveal', 'haste', 'giant', 'winter', 'guard', 'untouch', 'byT', 'bub', 'amb', 'sleep', 'fury', 'phase', 'shell', 'spin', 'canopy', 'burnT', 'aggr'];

/** What a player can press, and when a press that is waiting has become pointless. */
const PRESS = ['q', 'e', 'r', 'item', 'use'], STALE = 4;

export class Sim {
  constructor(o) {
    this.o = o; this.mode = o.mode || 'ffa'; this.rule = MODES[this.mode]; this.team = !!this.rule.team; this.M = getMap(o.map || this.rule.map); const S = this.M.spots;
    this.t = 0; this.len = o.length || this.rule.len; this.goal = o.goal || (this.team ? 0 : 12); this.need = this.mode === 'team' ? o.wipes || 1 : 0; this.wipes = [0, 0]; this.over = false; this.win = -1; this.last = false; this.events = []; this.s = (o.seed || 1) >>> 0; this.uid = 1;
    this.gates = S.D.map(g => ({ ...g, shut: 0 })); this.levers = this.M.levers.map(l => ({ ...l }));
    this.wells = S.W.map(w => ({ ...w })).sort((a, b) => atan2(a.z, a.x) - atan2(b.z, b.x)); this.wells.forEach((w, i) => { w.to = (i + (this.wells.length >> 1)) % this.wells.length; });
    this.chests = S.C.map((c, i) => ({ ...c, id: i, open: true, t: 2 + (i * 3) % 8 })); this.pots = S.P.map((p, i) => ({ ...p, id: i, alive: true, t: 0, r: .5 })); this.gourds = S.B.map((p, i) => ({ ...p, id: i, alive: true, t: 0, fuse: 0, r: .6 }));
    this.pears = S.p.map((p, i) => ({ x: p.x, z: p.z, id: i, alive: i % 2 === 0, t: 12 })); this.mobs = S.K.map((k, i) => this._mob(k, i)); this.gold = null; this.goldT = 26;
    this.shots = []; this.lobs = []; this.zones = []; this.ice = []; this.decoys = []; this.drops = []; this.bolts = []; this.troops = []; this.towers = []; this.waveT = SIEGE.first; this.waves = 0;
    if (this.mode === 'siege') this.towers = this.M.towers.map((t, i) => ({ id: i, team: t.team, lane: t.lane, tier: t.tier, r: t.tier === 2 ? 1.75 : 1, x: t.x, z: t.z, rr: t.r, cc: t.c, hp: SIEGE.tower[t.tier].hp, max: SIEGE.tower[t.tier].hp, sore: -99, alive: true, cd: 1, on: null, n: 0 }));
    this.starts = S.s.map(s => ({ x: s.x, z: s.z })); // four corners first, then the sides
    this.starts.sort((a, b) => hypot(b.x, b.z) - hypot(a.x, a.z));
    this.home = this.M.home || [this.starts.reduce((a, b) => b.x + b.z < a.x + a.z ? b : a), this.starts.reduce((a, b) => b.x + b.z > a.x + a.z ? b : a)];
    this.heroes = o.heroes.map((h, i) => this._hero(h, i)); const n = [0, 0], off = this._r() * 4 | 0;
    this.heroes.forEach((h, i) => { if (this.team) this._place(h, this.home[h.team], n[h.team]++); else this._place(h, this.starts[i < 4 ? (i + off) % 4 : 4 + (i + off) % (this.starts.length - 4)], i >> 3); });
  }
  _r() { this.s = (this.s + 0x6D2B79F5) >>> 0; let t = this.s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  ev(t, o) { this.events.push({ t, ...o }); }
  _hero(h, i) {
    const b = HEROES[h.key]; return { id: i, key: h.key, name: h.name, bot: h.bot, skill: h.skill ?? .6, team: this.team ? h.team | 0 : i, b, r: b.r, x: 0, z: 0, vx: 0, vz: 0, yaw: 0, max: b.hp, hp: b.hp, lvl: 1, xp: 0, kills: 0, deaths: 0, streak: 0, dead: 0, cd: { atk: 0, q: 0, e: 0, r: 0 }, act: null, line: [], item: null, rk: h.bot === false && this.mode !== 'drill' ? { q: 0, e: 0, r: 0 } : null, // the levels of his skills; null: they come by themselves, as for computers
      stun: 0, root: 0, slow: 0, slowT: 0, invis: 0, amb: 0, reveal: 0, shield: 0, shieldT: 0, haste: 0, giant: 0, winter: 0, guard: 2, untouch: 0, bub: 0, sleep: 0, fury: 0, phase: 0, shell: 0, soak: 0, spin: 0, canopy: 0, burnT: 0, burn: 0, burnBy: -1, burnK: 0, aggr: 0, froz: false, dash: null, pull: null, run: null, quiet: 9, hist: [], by: null, byT: 0, combo: 0, dealt: 0, healed: 0, assists: 0, creeps: 0, foes: {}, opening: null, ai: {} };
  }
  _mob(k, i) { return { id: i, hx: k.x, hz: k.z, x: k.x, z: k.z, tx: k.x, tz: k.z, yaw: 0, hp: 120, max: 120, r: .42, alive: true, t: 0, wait: 1, hop: 0, cd: 0, mad: null, slow: 0, slowT: 0, stun: 0 }; }
  _place(h, s, k = 0) { const a = k * 2.4 + .6, d = k ? .7 + k * .28 : 0; h.x = s.x + sin(a) * d + (this._r() - .5) * .5; h.z = s.z + cos(a) * d + (this._r() - .5) * .5; this.push(h, h.r); h.yaw = atan2(-h.x, -h.z); h.vx = h.vz = 0; }
  foes(a, b) { return a.team !== b.team; }
  /** The level of a skill, 0 while it is closed. */
  known(h, k) { return (h.rk || ranksAt(h.lvl))[k]; }
  can(h, k) { return this.known(h, k) > 0; }
  /** What a skill of this hero does at its level and his. */
  sk(h, k) { return skillAt(h.key, k, this.known(h, k), h.lvl); }
  /** Skill points he has not given out yet, and whether one may go into this skill. */
  spare(h) { return h.rk ? Math.max(0, points(h.rk, h.lvl)) : 0; }
  grows(h, k) { return !!h.rk && mayRaise(h.rk, k, h.lvl); }
  raise(h, k) { if (!this.grows(h, k)) return false; h.rk[k]++; this.ev('learn', { id: h.id, k, n: h.rk[k] }); return true; }

  // ---------- geometry
  gateAt(r, c) { for (const g of this.gates) if (g.r === r && g.c === c) return g; return null; }
  towerAt(r, c) { for (const t of this.towers) if (t.rr === r && t.cc === c) return t; return null; }
  blockedCell(r, c) { const M = this.M; if (r < 0 || c < 0 || r >= M.H || c >= M.W) return true; const i = r * M.W + c; if (M.solid[i]) return true; if (!M.dyn[i]) return false; const g = this.gateAt(r, c); return g ? g.shut > 0 : !!this.towerAt(r, c)?.alive; }
  opaqueAt(x, z) { const M = this.M, r = M.row(z), c = M.col(x); if (r < 0 || c < 0 || r >= M.H || c >= M.W) return true; const i = r * M.W + c; if (M.dyn[i]) { const g = this.gateAt(r, c); return !!g && g.shut > 0; } if (!M.opaque[i]) return false; const rr = roundR[M.grid[r][c]]; return rr ? hypot(x - M.cx(c), z - M.cz(r)) < rr : true; }
  free(x, z, r) { // could a body of radius r stand here?
    const M = this.M; for (let i = M.row(z - r); i <= M.row(z + r); i++) for (let j = M.col(x - r); j <= M.col(x + r); j++) if (this.blockedCell(i, j)) {
      const rr = roundR[M.at(i, j)], X = M.cx(j), Z = M.cz(i); if (rr) { if (hypot(x - X, z - Z) < rr + r) return false; } else { const dx = x - clamp(x, X - 1, X + 1), dz = z - clamp(z, Z - 1, Z + 1); if (dx * dx + dz * dz < r * r - 1e-4) return false; }
    } return true;
  }
  push(e, r) { // slide a body out of whatever it overlaps
    const M = this.M; for (let k = 0; k < 2; k++) for (let i = M.row(e.z - r); i <= M.row(e.z + r); i++) for (let j = M.col(e.x - r); j <= M.col(e.x + r); j++) if (this.blockedCell(i, j)) {
      const rr = roundR[M.at(i, j)], X = M.cx(j), Z = M.cz(i);
      if (rr) { const dx = e.x - X, dz = e.z - Z, d = hypot(dx, dz) || .01; if (d < rr + r) { e.x = X + dx / d * (rr + r); e.z = Z + dz / d * (rr + r); } continue; }
      const qx = clamp(e.x, X - 1, X + 1), qz = clamp(e.z, Z - 1, Z + 1), dx = e.x - qx, dz = e.z - qz, d2 = dx * dx + dz * dz;
      if (d2 > 1e-8) { if (d2 < r * r) { const d = Math.sqrt(d2); e.x = qx + dx / d * r; e.z = qz + dz / d * r; } }
      else { // centre is inside the cell: leave by the nearest open side
        const o = [[-1, 0, e.x - (X - 1)], [1, 0, X + 1 - e.x], [0, -1, e.z - (Z - 1)], [0, 1, Z + 1 - e.z]].filter(q => !this.blockedCell(i + q[1], j + q[0])).sort((a, b) => a[2] - b[2])[0]; if (o) { if (o[0]) e.x = X + o[0] * (1 + r); else e.z = Z + o[1] * (1 + r); }
      }
    }
    for (const b of this.ice) { const dx = e.x - b.x, dz = e.z - b.z, d = hypot(dx, dz) || .01, q = b.r + r; if (d < q) { e.x = b.x + dx / d * q; e.z = b.z + dz / d * q; } }
    this.edge(e, r);
  }
  edge(e, r) { const M = this.M, X = M.hw - CELL - r, Z = M.hh - CELL - r; e.x = clamp(e.x, -X, X); e.z = clamp(e.z, -Z, Z); }
  /** Put a body that ended up inside a hedge on the nearest open ground. */
  out(e, r) {
    this.edge(e, r); if (this.free(e.x, e.z, r)) return; const M = this.M, R = M.row(e.z), C = M.col(e.x); let b = null, bd = 1e9;
    for (let i = R - 4; i <= R + 4; i++) for (let j = C - 4; j <= C + 4; j++) if (!this.blockedCell(i, j)) { const X = M.cx(j), Z = M.cz(i), x = clamp(e.x, X - (1 - r), X + (1 - r)), z = clamp(e.z, Z - (1 - r), Z + (1 - r)), d = hypot(x - e.x, z - e.z); if (d < bd) { bd = d; b = [x, z]; } } if (b) { e.x = b[0]; e.z = b[1]; } this.push(e, r);
  }
  move(e, dx, dz, r) { const n = max(1, Math.ceil(hypot(dx, dz) / .3)); for (let i = 0; i < n; i++) { e.x += dx / n; e.z += dz / n; this.push(e, r); } }
  los(x0, z0, x1, z1) { const d = hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .45); for (let i = 1; i < n; i++) if (this.opaqueAt(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; }
  walk(x0, z0, x1, z1, r) { const d = hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .5); for (let i = 1; i <= n; i++) if (!this.free(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, r)) return false; return true; }
  inGrass(h) { const M = this.M, r = M.row(h.z), c = M.col(h.x); return M.in(r, c) && M.grass[r * M.W + c] === 1; }
  sees(a, b) { // can a see b? (walls do not hide in this camera; grass and stealth do)
    if (b.dead > 0) return false; if (a.team === b.team || this.lit(b)) return true; if (b.invis > 0) return false; if (b.reveal > 0) return true; if (this.inGrass(b)) { if (dist(a, b) < 2.7) return true; if (this.team) for (const o of this.heroes) if (o !== a && o.team === a.team && o.dead <= 0 && dist(o, b) < 2.7) return true; return false; } return true;
  }
  /** In the ring of a tower or Heart of the other side everybody is seen, in the grass and invisible too. He stays invisible all the same: one step out of the ring and he is gone again. */
  lit(h) { for (const t of this.towers) if (t.alive && t.team !== h.team && this.ringed(t, h)) return true; return false; }
  /** Invisible, and no tower gives him away. */
  hid(h) { return h.invis > 0 && !this.lit(h); }
  target(h) { return h.dead <= 0 && h.untouch <= 0; }

  // ---------- what an attack or a skill is aimed at: { k: kind, id }
  /** The thing itself, or null once it is gone for good. */
  find(f) {
    if (!f) return null; const id = f.id, up = o => o && o.alive ? o : null;
    switch (f.k) {
      case 'hero': { const o = this.heroes[id]; return o && o.dead <= 0 ? o : null; }
      case 'gold': return this.gold || null; case 'mob': return up(this.mobs[id]); case 'pot': return up(this.pots[id]); case 'tower': return up(this.towers[id]);
      case 'gourd': { const g = up(this.gourds[id]); return g && !(g.fuse > 0) ? g : null; } case 'chest': { const c = this.chests[id]; return c && !c.open ? c : null; }
      case 'troop': return this.troops.find(t => t.id === id && t.hp > 0) || null; case 'drop': return this.drops.find(d => d.id === id && !d.gone) || null; case 'decoy': return this.decoys.find(d => d.id === id && !d.gone) || null;
    } return null;
  }
  size(o, k) { return k === 'chest' ? .55 : k === 'drop' ? .3 : o.r || .5; } // a chest keeps its row of the map in r
  /** Where something is. A player's own screen sees others a moment late and overrides this. */
  where(o) { return o; }
  /** From the middle of a hero to the edge of a target: this is what an attack range is compared with. */
  gap(h, o, k) { const p = this.where(o); return hypot(p.x - h.x, p.z - h.z) - this.size(o, k); }
  /** How far his attack goes, up to the edge of o. A tower strikes further than anybody shoots, so for a tower everybody has to step into its ring. */
  reach(h, o, k) { const A = h.b.atk, R = A.range || A.melee * (h.giant > 0 ? 1.3 : 1); return k === 'tower' ? min(R, SIEGE.range - SIEGE.step - o.r) : R; }
  /** Is this something that h may hit at all? */
  may(h, o, k) { return k === 'hero' ? o.team !== h.team && this.target(o) : k === 'troop' || k === 'tower' ? o.team !== h.team : k === 'decoy' ? this.heroes[o.owner].team !== h.team : true; }
  /** In range, with nothing in between: only now does an attack begin. */
  within(h, o, k) { const p = this.where(o); return this.gap(h, o, k) <= this.reach(h, o, k) - this.slack && this.los(h.x, h.z, p.x, p.z); }
  slack = 0; early = []; // early: what happened between two ticks
  /** How far a skill or treasure reaches that is aimed at somebody, or 0 when it is aimed in another way. */
  unit(h, k) { return k === 'item' ? h.item && AIM[h.item] === 'unit' ? ITEM[h.item].range : 0 : SKILLS[h.key][k].type === 'unit' ? this.sk(h, k).range : 0; }
  /** Everything h can see and hit. soft: false means only when somebody clicks right on it. y: how tall it is, for the mouse. */
  foesOf(h) {
    const L = []; for (const o of this.heroes) if (o.team !== h.team && this.target(o) && this.sees(h, o)) L.push({ k: 'hero', id: o.id, x: o.x, z: o.z, vx: o.vx, vz: o.vz, r: o.r, y: o.giant > 0 ? 2.7 : 1.95 }); for (const d of this.decoys) if (!d.gone && this.heroes[d.owner].team !== h.team) L.push({ k: 'decoy', id: d.id, x: d.x, z: d.z, w: 1, r: .5, y: d.kind === 'turret' ? 1.1 : 1.9 });
    for (const q of this.troops) if (q.team !== h.team && q.hp > 0) L.push({ k: 'troop', id: q.id, x: q.x, z: q.z, vx: q.vx, vz: q.vz, w: 2, r: .42, y: .9 }); for (const w of this.towers) if (w.alive && w.team !== h.team) L.push({ k: 'tower', id: w.id, x: w.x, z: w.z, w: this.open(w) ? 3 : 30, r: w.r, y: w.tier === 2 ? 2 : 2.7 });
    for (const m of this.mobs) if (m.alive) L.push({ k: 'mob', id: m.id, x: m.x, z: m.z, w: 4, r: .45, y: .9 }); if (this.gold) L.push({ k: 'gold', id: 0, x: this.gold.x, z: this.gold.z, w: 1, r: .6, y: 1.2 }); for (const p of this.pots) if (p.alive) L.push({ k: 'pot', id: p.id, x: p.x, z: p.z, w: 7, r: .45, y: .8 }); for (const g of this.gourds) if (g.alive && !(g.fuse > 0)) L.push({ k: 'gourd', id: g.id, x: g.x, z: g.z, soft: false, r: .55, y: .9 }); return L;
  }
  /** Hurt whatever it is. */
  deal(src, q, k, dmg, o = {}) {
    if (k === 'hero') { this.hurt(q, dmg, src, { crit: !!o.crit }); if (o.slow) this.slowBy(q, o.slow, o.slowT || 1.2); }
    else if (k === 'mob' || k === 'gold') { this.hurtMob(q, dmg, src); if (o.slow && k === 'mob') { q.slow = o.slow; q.slowT = 1.5; } } else if (k === 'troop') { this.hurtTroop(q, dmg * this.power(src), src); if (o.slow) { q.slow = o.slow; q.slowT = 1.5; } }
    else if (k === 'tower') this.hurtTower(q, dmg * this.power(src), src); else if (k === 'decoy') this.hitDecoy(q, dmg * this.power(src)); else if (k === 'pot') this.breakPot(q, src); else if (k === 'gourd') { q.fuse = .15; q.by = src.id; this.ev('fuse', { i: q.id }); } else this.wreck({ k, o: q }, src);
  }
  /** Somebody got out of it: a leap, a push, a swap, gone from sight or under the ground. Whatever was following them goes astray. */
  lose(h) {
    for (const s of this.shots) if (s.to && s.to.k === 'hero' && s.to.id === h.id) this.astray(s);
    for (const o of this.heroes) if (o.act && !o.act.done && o.act.k === 'atk' && o.act.tg && o.act.tg.k === 'hero' && o.act.tg.id === h.id) o.act.lost = true;
  }

  // ---------- hurting and healing
  power(h) { return (1 + GROW.dmg * (h.lvl - 1)) * (h.giant > 0 ? 1 + ITEM.giant.dmg : 1) * (h.fury > 0 ? ITEM.fury.times : 1); }
  mend(h) { return 1 + GROW.dmg * (h.lvl - 1); } // healing grows with the level, like damage
  full(h) { return round(h.b.hp * (1 + GROW.hp * (h.lvl - 1)) * (h.giant > 0 ? 1 + ITEM.giant.hp : 1)); }
  hurt(h, amt, src, o = {}) {
    if (!this.target(h) || this.over) return 0; if (h.guard > 0) { this.ev('block', { id: h.id }); return 0; }
    if (src && !o.flat) amt *= this.power(src); if (h.bub > 0) amt *= 1 - this.sk(h, 'e').cut; if (h.canopy > 0) amt *= 1 - (h.cover || 0); if (h.giant > 0) amt *= 1 - ITEM.giant.cut;
    if (h.shell > 0) { const a = amt * this.sk(h, 'e').cut; h.soak += a; amt -= a; } amt = round(amt); if (h.sleep > 0 && !o.lull) { h.sleep = 0; this.ev('wake', { id: h.id }); }
    if (h.shield > 0) { const a = min(h.shield, amt); h.shield -= a; amt -= a; if (h.shield <= 0) { h.shieldT = 0; this.ev('barkoff', { id: h.id }); } }
    h.hp -= amt; h.quiet = 0; h.hist.push([this.t, amt]); if (src && src !== h) { h.by = src.id; h.byT = 8; src.dealt += amt; h.foes[src.id] = this.t; src.aggr = 2; if (src.quiet > 1) src.quiet = 1; } h.opening = null;
    this.ev('hurt', { id: h.id, amt, src: src ? src.id : -1, dot: !!o.dot, crit: !!o.crit, x: h.x, z: h.z }); if (h.hp <= 0) this.kill(h); return amt;
  }
  kill(h) {
    const k = h.by !== null && h.byT > 0 ? this.heroes[h.by] : null; h.hp = 0; h.deaths++; h.streak = 0; h.act = h.dash = h.pull = h.run = null; for (const q of ['stun', 'root', 'slowT', 'invis', 'winter', 'giant', 'shield', 'haste', 'bub', 'sleep', 'fury', 'phase', 'shell', 'spin', 'canopy', 'burnT']) h[q] = 0; h.max = this.full(h);
    h.dead = this.team ? this.last ? 9999 : this.rule.back + this.rule.backLvl * (h.lvl - 1) : 3.7 + h.lvl * .2; this.zones = this.zones.filter(z => !(z.follow && z.owner === h.id));
    this.shots = this.shots.filter(s => !(s.owner === h.id && s.kind === 'anchor')); for (const o of this.heroes) if (o.pull && o.pull.by === h.id) { this.unhook(o); o.stun = min(o.stun, .1); }
    this.ev('ko', { id: h.id, by: k ? k.id : -1, x: h.x, z: h.z, back: h.dead }); if (h.item) { this.drop(h.x, h.z, h.item); h.item = null; }
    if (k && k !== h) { this.gain(k, XP.hero + h.lvl); k.kills++; k.streak++; for (const i in h.foes) if (+i !== k.id && this.t - h.foes[i] < 8) this.heroes[i].assists++; if (k.streak > 1) this.ev('streak', { id: k.id, n: k.streak }); if (!this.team && k.kills >= this.goal) this.finish(); }
    h.foes = {}; if (this.mode === 'team' && !this.over && this.heroes.every(o => o.team !== h.team || o.dead > 0)) { const w = 1 - h.team; this.wipes[w]++; if (this.last || this.wipes[w] >= this.need) this.finish(w); else { this.ev('wipe', { win: w, n: this.wipes[w] }); for (const o of this.heroes) if (o.team === h.team) o.dead = 4; } }
  }
  score(t) { return this.heroes.reduce((s, h) => s + (h.team === t ? h.kills : 0), 0); }
  finish(win) {
    if (this.over) return; this.over = true; const by = (a, b) => b.kills - a.kills || a.deaths - b.deaths || b.dealt - a.dealt; this.rank = [...this.heroes].sort((a, b) => this.team && a.team !== b.team ? a.team === win ? -1 : 1 : by(a, b)).map(h => h.id);
    this.win = this.team ? win : this.rank[0]; this.ev('over', { win: this.win, team: this.team ? 1 : 0 });
  }
  /** Time is up in a team game: who is ahead? */
  ahead() { const v = t => this.towers.reduce((s, q) => s + (q.team === t && q.alive ? q.hp / q.max + q.tier * 1.5 + 1 : 0), 0) * 100 + this.heroes.reduce((s, h) => s + (h.team === t && h.dead <= 0 ? .5 + h.hp / h.max : 0), 0) * 10 + this.score(t); return v(0) + this.wipes[0] * 1e4 >= v(1) + this.wipes[1] * 1e4 ? 0 : 1; }
  heal(h, a, by) { const b = h.hp; if (h.dead > 0) return; h.hp = min(h.max, h.hp + a); if (by) by.healed += h.hp - b; if (h.hp - b > 1) this.ev('heal', { id: h.id, amt: round(h.hp - b) }); }
  slowBy(h, k, t) { if (h.guard > 0) return; if (k >= h.slow || h.slowT <= 0) h.slow = k; h.slowT = max(h.slowT, t); }
  stunBy(h, t) { if (h.guard > 0 || !this.target(h)) return; h.stun = max(h.stun, t); this.halt(h); this.ev('stun', { id: h.id, d: t }); }
  sleepBy(h, t) { if (h.guard > 0 || !this.target(h)) return; h.sleep = max(h.sleep, t); this.halt(h); this.ev('sleep', { id: h.id, d: t }); }
  halt(h) { if (h.act && !h.act.done) h.act = null; h.dash = null; h.spin = 0; if (h.run) { h.run = null; this.ev('runend', { id: h.id }); this.out(h, h.r); } if (h.shell > 0) this.burstShell(h); }
  knock(h, a, v, t = .22) { if (h.guard > 0 || !this.target(h)) return; h.dash = { vx: sin(a) * v, vz: cos(a) * v, t, soft: true }; }
  drop(x, z, kind) { const p = { x, z }; this.out(p, .3); this.drops.push({ id: this.uid++, kind, x: p.x, z: p.z, x0: x, z0: z, t: 0, life: 24 }); }
  /** Experience for h, at once. */
  gain(h, n) {
    n *= this.rule.rich || 1; h.xp += n; this.ev('xp', { id: h.id, n }); while (h.lvl < LEVELS.length && h.xp >= LEVELS[h.lvl]) { h.lvl++; const m = this.full(h); if (h.dead <= 0) h.hp = min(m, h.hp + m - h.max + m * .08); h.max = m; this.ev('level', { id: h.id, lvl: h.lvl }); }
  }
  /** Every foe of this hero that an area touches. */
  area(x, z, r, owner, fn) { const T = this.heroes[owner].team; for (const h of this.heroes) if (h.team !== T && this.target(h) && hypot(h.x - x, h.z - z) < r + h.r) fn(h); }
  mates(x, z, r, owner, fn) { const T = this.heroes[owner].team; for (const h of this.heroes) if (h.team === T && h.dead <= 0 && hypot(h.x - x, h.z - z) < r + h.r) fn(h); }
  /** Scenery, sprouts, soldiers and towers. basic: an ordinary attack, which hits towers in full. */
  smash(x, z, r, src, dmg, test, basic) {
    const T = test || (() => true), near = p => hypot(p.x - x, p.z - z) < r + p.r && T(p); for (const p of this.pots) if (p.alive && near(p)) this.breakPot(p, src); for (const g of this.gourds) if (g.alive && !g.fuse && near(g)) { g.fuse = .22; g.by = src ? src.id : -1; this.ev('fuse', { i: g.id }); }
    for (const m of this.allMobs()) if (m.alive && near(m)) this.hurtMob(m, dmg, src); for (const d of this.decoys) if (!d.gone && (!src || this.heroes[d.owner].team !== src.team) && near(d)) this.hitDecoy(d, dmg);
    if (src) { for (const t of this.troops) if (t.hp > 0 && t.team !== src.team && near(t)) this.hurtTroop(t, dmg * this.power(src), src); for (const t of this.towers) if (t.alive && t.team !== src.team && near(t)) this.hurtTower(t, dmg * this.power(src) * (basic ? 1 : SIEGE.skill), src); }
  }
  allMobs() { return this.gold ? [...this.mobs, this.gold] : this.mobs; }
  /** Better broken than in their hands: a treasure goes at once, a chest after CRACK blows. */
  wreck(T, h) { const o = T.o; if (T.k === 'drop') o.gone = true; else { o.cracks = (o.cracks || 0) + 1; if (o.cracks < CRACK) { this.ev('crack', { i: o.id, x: o.x, z: o.z }); return; } o.open = true; o.t = 20 + this._r() * 8; } this.ev('wreck', { id: h.id, x: o.x, z: o.z, i: T.k === 'chest' ? o.id : -1 }); }
  breakPot(p, src) { p.alive = false; p.t = 22; this.ev('pot', { i: p.id, x: p.x, z: p.z }); if (src) this.gain(src, XP.pot); }
  hitDecoy(d, dmg) { d.hp -= dmg; this.ev('decoyhit', { i: d.id }); if (d.hp <= 0) this.burst(d); }
  hurtMob(m, dmg, src) {
    dmg = round(dmg * (src ? this.power(src) : 1)); m.hp -= dmg; if (m.gold) { m.slow = .6; m.slowT = .7; } // a blow makes the golden sprout stumble
    m.mad = src ? src.id : null; m.madT = 5; this.ev('mobhurt', { i: m.id, gold: !!m.gold, amt: dmg, x: m.x, z: m.z });
    if (m.hp <= 0) { m.alive = false; m.t = 15; this.ev('mobdie', { i: m.id, gold: !!m.gold, x: m.x, z: m.z, by: src ? src.id : -1 }); if (src) { src.creeps++; this.gain(src, m.gold ? XP.gold : XP.mob); } if (m.gold) { this.drop(m.x, m.z, RARE[this._r() * RARE.length | 0]); this.gold = null; this.goldT = 30; } }
  }
  /** Damage over time to everything small in a circle: sprouts and soldiers. */
  scorch(x, z, r, dmg, src) { for (const m of this.allMobs()) if (m.alive && hypot(m.x - x, m.z - z) < r) this.hurtMob(m, dmg * 1.4, src); for (const t of this.troops) if (t.hp > 0 && t.team !== src.team && hypot(t.x - x, t.z - z) < r) this.hurtTroop(t, dmg * 1.3 * this.power(src), src); }
  burst(d) {
    d.gone = true; if (d.kind === 'turret') { this.ev('turretend', { i: d.id, x: d.x, z: d.z }); return; } const o = this.heroes[d.owner], K = this.sk(o, 'e'); this.ev('straw', { x: d.x, z: d.z }); this.area(d.x, d.z, K.r, d.owner, h => { this.hurt(h, K.dmg, o); this.slowBy(h, K.slow, K.slowT); });
  }
  /** An explosion that hurts everybody, its maker by half; team mates are spared. */
  boom(x, z, r, dmg, src, o = {}) {
    this.ev('boom', { x, z, r, kind: o.kind || 'gourd', ...(o.kind === 'comet' ? { id: src.id } : {}) }); for (const h of this.heroes) if (this.target(h) && hypot(h.x - x, h.z - z) < r + h.r) { const own = src && h.id === src.id; if (src && !own && h.team === src.team) continue; this.hurt(h, own ? dmg * .5 : dmg, src); if (o.knock) this.knock(h, atan2(h.x - x, h.z - z), o.knock); } this.smash(x, z, r, src, dmg);
  }
  /** An explosion that only hurts foes. */
  blast(x, z, r, dmg, src, o = {}) {
    this.ev('blast', { x, z, r, kind: o.kind, id: src.id }); this.area(x, z, r, src.id, h => { this.hurt(h, dmg, src, { lull: !!o.sleep }); if (o.stun) this.stunBy(h, o.stun); if (o.sleep) this.sleepBy(h, o.sleep); if (o.knock) this.knock(h, atan2(h.x - x, h.z - z), o.knock, o.kt); }); this.smash(x, z, r, src, dmg);
  }

  // ---------- one tick
  step(dt, inputs) {
    this.events = this.early; this.early = []; if (this.over) { this.t += dt; return this.events; } this.t += dt;
    if (this.t >= this.len) { if (this.mode === 'team') { if (!this.last) { this.last = true; for (const h of this.heroes) if (h.dead > 0) h.dead = 9999; this.ev('last', {}); } if (this.t > this.len + this.rule.end) this.finish(this.ahead()); } else this.finish(this.team ? this.ahead() : undefined); }
    for (const g of this.gates) if (g.shut > 0) { g.shut -= dt; if (g.shut <= 0) { g.shut = 0; this.ev('gate', { i: this.gates.indexOf(g), shut: false }); } }
    const domes = this.zones.filter(z => z.kind === 'dome'), frozen = domes.length ? (e, team) => domes.some(z => this.heroes[z.owner].team !== team && hypot(e.x - z.x, e.z - z.z) < z.r) : () => false;
    for (const h of this.heroes) { const u = inputs[h.id]; if (u) for (const k of ['q', 'e', 'r']) if (u['u' + k]) this.raise(h, k); const f = h.dead <= 0 && h.untouch <= 0 && h.guard <= 0 && frozen(h, h.team); if (f !== h.froz) { h.froz = f; this.ev('froz', { id: h.id, on: f }); } if (!f) this.stepHero(h, inputs[h.id] || {}, dt); else if (h.dead <= 0) this.press(h, inputs[h.id] || {}); }
    const H = this.heroes; for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) this.bump(H[i], H[j]);
    this.stepShots(dt, frozen); this.stepWorld(dt, frozen); if (this.mode === 'siege') this.stepSiege(dt, frozen); return this.events;
  }
  solidBody(h) { return this.target(h) && !h.dash && !h.pull && !h.run && h.phase <= 0; }
  bump(a, b) { if (!this.solidBody(a) || !this.solidBody(b)) return; const dx = b.x - a.x, dz = b.z - a.z, q = a.r + b.r, d2 = dx * dx + dz * dz; if (d2 >= q * q) return; const d = Math.sqrt(d2) || .01, k = (q - d) * (a.team === b.team ? .3 : .5); if (!a.froz) this.move(a, -dx / d * k, -dz / d * k, a.r); if (!b.froz) this.move(b, dx / d * k, dz / d * k, b.r); }
  busy(h) { return h.act && !(h.act.k === 'atk' && h.act.done); }
  tick(h, dt) { // clocks on a hero
    if (h.line.length) { for (const b of h.line) b.age += dt; h.line = h.line.filter(b => b.age < STALE); }
    for (const k in h.cd) if (h.cd[k] > 0) h.cd[k] = max(0, h.cd[k] - dt * (k === 'atk' && h.winter > 0 ? this.sk(h, 'r').rate : 1));
    if (h.burnT > 0) { h.burnK -= dt; if (h.burnK <= 0) { h.burnK += .5; this.hurt(h, h.burn * .5, this.heroes[h.burnBy], { dot: true, flat: true }); if (h.dead > 0) return; } }
    for (const k of RUN) if (h[k] > 0) { h[k] -= dt; if (h[k] <= 0) { h[k] = 0; if (k === 'giant') { h.max = this.full(h); h.hp = min(h.hp, h.max); this.ev('giant', { id: h.id, on: false }); } else if (k === 'winter') this.ev('winter', { id: h.id, on: false }); else if (k === 'byT') h.by = null; else if (k === 'phase') { this.out(h, h.r); this.ev('ghost', { id: h.id, on: false }); } else if (k === 'shell') this.burstShell(h); else if (k === 'fury') this.ev('fury', { id: h.id, on: false }); } }
    if (h.invis > 0) { h.invis -= dt; if (h.invis <= 0) { h.invis = 0; this.ev('vanish', { id: h.id, on: false }); } } if (h.shieldT > 0) { h.shieldT -= dt; if (h.shieldT <= 0) { h.shield = 0; this.ev('barkoff', { id: h.id }); } }
    h.r = h.b.r * (h.giant > 0 ? 1.35 : 1); h.quiet += dt; if (h.quiet > 4.5 && h.hp < h.max) h.hp = min(h.max, h.hp + h.max * .035 * dt); while (h.hist.length && h.hist[0][0] < this.t - SKILLS.gnomon.q.ago) h.hist.shift();
  }
  stepHero(h, u, dt) {
    if (h.dead > 0) { if (h.dead < 9000) { h.dead -= dt; if (h.dead <= 0) this.respawn(h); } return; }
    this.tick(h, dt); if (h.dead > 0) return; this.press(h, u); const ox = h.x, oz = h.z;
    if (h.pull) { // on the end of the chain
      const o = this.heroes[h.pull.by], [tx, tz] = this.before(o, h.r), d = hypot(tx - h.x, tz - h.z), s = 23 * dt; h.pull.t += dt; h.stun = max(h.stun, .12);
      if (d <= s || h.pull.t > .9) { if (d <= s) { h.x = tx; h.z = tz; } this.unhook(h); h.stun = .32; } else { h.x += (tx - h.x) / d * s; h.z += (tz - h.z) / d * s; } h.vx = h.vz = 0; return; // through hedges and over rocks
    }
    if (h.dash) { const d = h.dash; d.t -= dt; if (d.ghost) { h.x += d.vx * dt; h.z += d.vz * dt; } else this.move(h, d.vx * dt, d.vz * dt, h.r); if (d.t <= 0) { h.dash = null; if (d.ghost) { h.x = d.x; h.z = d.z; this.push(h, h.r); } if (d.end) d.end(); } if (!d.soft) { const stop = d.t <= 0 && d.ghost; h.vx = stop ? 0 : d.vx; h.vz = stop ? 0 : d.vz; if (h.act) this.stepAct(h, u, dt); return; } }
    if (h.stun > 0 || h.sleep > 0) { h.vx *= .8; h.vz *= .8; return; }
    // what do they want to do?
    const ax = (u.ax ?? h.x + sin(h.yaw)) - h.x, az = (u.az ?? h.z + cos(h.yaw)) - h.z, aim = hypot(ax, az) > .05 ? atan2(ax, az) : h.yaw;
    if (h.run) return this.stepRun(h, u, aim, hypot(ax, az), dt);
    if (u.drop || this.ready(h)) this.callOff(h); // walking off, or a skill, comes before a blow that has not landed yet
    if (h.line.length) this.next(h, dt);
    if (u.atk && !h.act && h.cd.atk <= 0 && !this.ready(h)) { const o = this.find(u.atk), k = u.atk.k; if (o && this.may(h, o, k) && !(k === 'hero' && !this.sees(h, o)) && this.within(h, o, k)) { const A = h.b.atk, q = h.winter > 0 ? .5 : 1; h.act = { k: 'atk', t: 0, w: A.wind * q, d: A.wind * q + (A.melee ? .16 : .10), mv: h.b.mv, aim: this.to(h, o), tg: { k, id: u.atk.id } }; this.enter(h); h.cd.atk = A.cd; h.combo++; this.ev('act', { id: h.id, k: 'atk', n: h.combo, wind: A.wind * q, o: [k, u.atk.id] }); } }
    let sp = h.b.sp * (h.slowT > 0 ? 1 - h.slow : 1) * (h.haste > 0 ? 1 + ITEM.boots.fast : 1) * (h.invis > 0 ? 1 + SKILLS.flick.q.fast : 1) * (h.root > 0 ? 0 : 1) * (h.hold > 0 ? .3 : 1); if (h.act) sp *= h.act.mv; if (h.hold > 0) h.hold -= dt;
    let mx = u.mx || 0, mz = u.mz || 0; const ml = hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; } const k = 1 - Math.exp(-16 * dt); h.vx += (mx * sp - h.vx) * k; h.vz += (mz * sp - h.vz) * k;
    if (h.act && h.act.aim !== undefined) { const o = h.act.tg && !h.act.done && this.find(h.act.tg); if (o) h.act.aim = this.to(h, o); if (h.act.free) this.turn(h, ml > .1 ? atan2(mx, mz) : h.yaw, 16, dt); else this.turn(h, h.act.aim, 26, dt); } else this.turn(h, u.look ? atan2(u.look.x - h.x, u.look.z - h.z) : ml > .1 ? atan2(mx, mz) : h.yaw, 16, dt);
    if (h.phase > 0) { h.x += h.vx * dt; h.z += h.vz * dt; this.edge(h, h.r); } else this.move(h, h.vx * dt, h.vz * dt, h.r); const rx = (h.x - ox) / dt, rz = (h.z - oz) / dt; if (hypot(rx, rz) < hypot(h.vx, h.vz)) { h.vx = rx; h.vz = rz; }
    if (h.act) this.stepAct(h, u, dt); this.pickups(h, dt, ml);
  }
  /** The place right in front of a hero where somebody else can stand, or the closest one beside him. */
  before(o, r) { for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) { const x = o.x + sin(o.yaw + a) * 1.5, z = o.z + cos(o.yaw + a) * 1.5; if (this.free(x, z, r) && this.los(o.x, o.z, x, z)) return [x, z]; } return [o.x, o.z]; }
  /** Off the chain, wherever it happens: never inside a hedge. */
  unhook(h) { h.pull = null; this.out(h, h.r); }
  to(h, o) { const p = this.where(o); return hypot(p.x - h.x, p.z - h.z) > .01 ? atan2(p.x - h.x, p.z - h.z) : h.yaw; }
  /** A key for a skill or a treasure went down. No press is lost: what cannot happen at once, in the middle of a leap, a blow or a stun, waits
   *  in line together with the place it was aimed at, and goes off as soon as the hero is free, one after the other. A skill on cooldown does not wait. */
  press(h, u) {
    if (u.halt) h.line = []; for (const k of PRESS) if (u[k]) {
      if (k === 'item' ? !h.item : k !== 'use' && (!this.can(h, k) || h.cd[k] > READY)) continue; const ax = u.ax ?? h.x + sin(h.yaw) * 5, az = u.az ?? h.z + cos(h.yaw) * 5;
      const b = { k, t: READY * 2, age: 0, tg: u.tg || null, x: ax, z: az, a: hypot(ax - h.x, az - h.z) > .05 ? atan2(ax - h.x, az - h.z) : h.yaw }, i = h.line.findIndex(q => q.k === k); if (i >= 0) h.line[i] = b; else if (h.line.length < PRESS.length) h.line.push(b);
    }
  }
  /** The hero is free: the first in line that is ready goes off. */
  next(h, dt) {
    if (this.busy(h)) return; const b = h.line.find(b => b.k === 'use' || b.k === 'item' || h.cd[b.k] <= 0), late = b && b.age > .1; for (const q of h.line) if (q !== b && h.cd[q.k] > 0) q.t -= dt; h.line = h.line.filter(q => q !== b && q.t > 0); if (!b) return;
    if (b.k === 'use') { this.use(h); return; } const near = hypot(b.x - h.x, b.z - h.z), to = late && near < 1 ? b.a : near > .05 ? atan2(b.x - h.x, b.z - h.z) : h.yaw; // he leapt right onto the spot he had pointed at: then the direction he had in mind counts
    if (b.k !== 'item') { this.cast(h, b.k, to, { ax: b.x, az: b.z }, b.tg); return; } if (!h.item) return;
    h.act = { k: 'item', t: 0, w: .2, d: .42, mv: .7, aim: to, px: b.x, pz: b.z, item: h.item, at: b.tg }; this.enter(h); this.ev('act', { id: h.id, k: 'item', n: ++h.combo, item: h.item });
  }
  /** Is a skill or a treasure about to go off? */
  ready(h) { return h.line.some(b => b.k !== 'use' && (b.k === 'item' ? !!h.item : h.cd[b.k] <= .12)); }
  /** Let go of a blow that has not landed yet. It costs nothing: the next one can begin at once. */
  callOff(h) { const a = h.act; if (!a || a.k !== 'atk' || a.done) return; h.act = null; h.cd.atk = 0; this.ev('cancel', { id: h.id, k: 'atk', n: h.combo }); }
  /** Rolling along as a ball, or digging along under the ground: the hero steers but cannot do anything else. */
  stepRun(h, u, aim, far, dt) {
    const R = h.run, K = this.sk(h, R.k === 'dig' ? 'e' : 'q'), x = h.x, z = h.z, v = K.v * (h.slowT > 0 && R.k !== 'dig' ? 1 - h.slow * .6 : 1); R.t -= dt; const turn = R.k === 'dig' ? 9 : 2.8; if (u.ax !== undefined && far > .8) R.a = wrap(R.a + clamp(wrap(aim - R.a), -turn * dt, turn * dt)); h.vx = sin(R.a) * v; h.vz = cos(R.a) * v; h.yaw = R.a;
    if (R.k === 'dig') { h.untouch = max(h.untouch, .05); h.x += h.vx * dt; h.z += h.vz * dt; this.edge(h, h.r); if (u.ax !== undefined && far < .5) R.t = min(R.t, .02); }
    else { // a ball bounces off what it cannot pass
      this.move(h, h.vx * dt, h.vz * dt, h.r); const mx = h.x - x, mz = h.z - z; if (abs(h.vx) > 2.5 && abs(mx) < abs(h.vx) * dt * .3) { R.a = atan2(-h.vx, h.vz); this.ev('bonk', { id: h.id, x: h.x, z: h.z }); } if (abs(h.vz) > 2.5 && abs(mz) < abs(h.vz) * dt * .3) { R.a = atan2(sin(R.a), -cos(R.a)); this.ev('bonk', { id: h.id, x: h.x, z: h.z }); } this.rolled(h, R);
    }
    if (R.t <= 0) this.endRun(h);
  }
  rolled(h, R) {
    const K = this.sk(h, 'q'); this.area(h.x, h.z, .55 + h.r * .5, h.id, f => { if (R.hit.includes(f.id)) return; R.hit.push(f.id); const side = wrap(atan2(f.x - h.x, f.z - h.z) - R.a) >= 0 ? 1 : -1; this.hurt(f, K.dmg, h); this.stunBy(f, K.stun); this.knock(f, R.a + side * .9, 11, .2); });
    this.smash(h.x, h.z, .6, h, K.dmg, e => !R.seen.has(e) && !!R.seen.add(e));
  }
  endRun(h) { const R = h.run; h.run = null; this.ev('runend', { id: h.id }); if (R.k === 'dig') { const K = this.sk(h, 'e'); h.untouch = 0; this.out(h, h.r); this.blast(h.x, h.z, K.r, K.dmg, h, { stun: K.stun, knock: 6, kind: 'dig' }); } }
  burstShell(h) { const K = this.sk(h, 'e'), d = K.dmg + min(K.most, h.soak * K.share / this.power(h)); h.shell = 0; h.soak = 0; if (h.act && h.act.k === 'e') h.act = null; this.ev('shell', { id: h.id, on: false }); if (h.dead <= 0) this.blast(h.x, h.z, K.r, d, h, { kind: 'shell' }); }
  turn(h, a, k, dt) { h.yaw = wrap(h.yaw + wrap(a - h.yaw) * (1 - Math.exp(-k * dt))); }
  stepAct(h, u, dt) {
    const a = h.act; a.t += dt; if (!a.done && a.tg) { // whoever it is meant for has to be there until it goes off
      const o = this.find(a.tg); if (!o || a.lost || !this.may(h, o, a.tg.k) || a.tg.k === 'hero' && this.hid(o)) { h.act = null; if (a.k === 'atk') h.cd.atk = 0; else h.cd[a.k] = min(h.cd[a.k], 1); this.ev('cancel', { id: h.id, k: a.k, n: h.combo, lost: 1 }); return; }
    }
    if (!a.done && a.t >= a.w) { a.done = true; this.fire(h, a); } if (h.act === a && a.t >= a.d) h.act = null;
  }
  cast(h, k, aim, u, tg) {
    const s = this.sk(h, k), px = u.ax ?? h.x + sin(aim) * 5, pz = u.az ?? h.z + cos(aim) * 5; let on = null;
    if (s.type === 'unit') { const o = tg && tg.k === 'hero' && this.find(tg); if (o && this.may(h, o, 'hero') && this.sees(h, o) && this.gap(h, o, 'hero') <= s.range + 1.2) on = { k: 'hero', id: o.id }; else if (h.key !== 'flick') { this.ev('nope', { id: h.id, k }); return; } } // Flick's tongue also sticks to hedges
    h.cd[k] = s.c; h.act = { k, t: 0, w: s.w, d: s.d, mv: s.mv, aim, px, pz, tg: on }; this.enter(h); if (h.key === 'saffi' && k === 'e' || h.key === 'rollo' && k === 'e') h.act.free = true;
    if (h.invis > 0 && !(h.key === 'flick' && k === 'q')) this.unveil(h); h.guard = 0; this.ev('act', { id: h.id, k, n: ++h.combo, aim, o: on ? ['hero', on.id] : 0 });
  }
  unveil(h) { if (h.invis > 0) { h.invis = 0; if (h.key === 'flick') h.amb = .35; this.ev('vanish', { id: h.id, on: false }); } h.reveal = max(h.reveal, 1); }
  shot(h, o) { const s = { id: this.uid++, owner: h.id, x: h.x + sin(o.a) * .7, z: h.z + cos(o.a) * .7, vx: sin(o.a) * o.v, vz: cos(o.a) * o.v, left: o.range, r: o.rad || .28, hit: [], ...o }; this.shots.push(s); this.ev('shoot', { id: h.id, s: s.id, kind: s.kind, f: o.frost ? 1 : 0, ...(o.basic ? { c: h.combo } : {}) }); return s; }
  zone(h, kind, o) { const z = { id: this.uid++, kind, owner: h.id, x: h.x, z: h.z, t: 0, tick: 0, ...o }; this.zones.push(z); return z; }

  /** The moment an ordinary attack goes off. It was in range when it began, so it lands: walking away is not enough. */
  strike(h, a) {
    const A = h.b.atk, o = this.find(a.tg), k = a.tg.k, amb = h.key === 'flick' && (h.invis > 0 || h.amb > 0); this.unveil(h); h.guard = 0; if (!o) return;
    if (!A.melee) { this.shot(h, { kind: A.kind, a: this.to(h, o), v: A.v, range: A.range, dmg: A.dmg, basic: true, to: { ...a.tg }, pierce: h.winter > 0, slow: h.winter > 0 ? this.sk(h, 'r').slow : 0 }); return; }
    const ok = this.gap(h, o, k) <= this.reach(h, o, k) + LEASH, crit = q => { const back = h.key === 'flick' && q.yaw !== undefined && abs(wrap(atan2(q.x - h.x, q.z - h.z) - q.yaw)) < 1.0; return [(A.dmg + (amb ? this.sk(h, 'q').dmg : 0)) * (back ? 1.2 : 1), back || amb]; }; let n = 0; if (ok) { const [d, c] = k === 'hero' ? crit(o) : [A.dmg, false]; n++; this.deal(h, o, k, d, { crit: c }); if (this.mode === 'drill') this.ev('land', { id: h.id }); }
    // whoever else stands right in front of him is hit too
    const R = this.reach(h), arc = e => e !== o && (hypot(e.x - h.x, e.z - h.z) < .9 + (e.r > .9 ? e.r : 0) || abs(wrap(atan2(e.x - h.x, e.z - h.z) - a.aim)) < A.arc); this.area(h.x, h.z, R, h.id, e => { if (!arc(e) || !this.los(h.x, h.z, e.x, e.z)) return; const [d, c] = crit(e); n++; this.hurt(e, d, h, { crit: c }); });
    this.smash(h.x, h.z, R - .05, h, A.dmg, arc, true); this.ev('swing', { id: h.id, n, aim: a.aim, c: h.combo }); if (!ok) this.ev('miss', { id: h.id, o: [k, a.tg.id] });
  }
  fire(h, a) {
    const S = sin(a.aim), C = cos(a.aim), key = h.key + '.' + a.k, K = a.k === 'atk' || a.k === 'item' ? null : this.sk(h, a.k), reach = (m) => { const d = hypot(a.px - h.x, a.pz - h.z), k = d > m ? m / d : 1; return [h.x + (a.px - h.x) * k, h.z + (a.pz - h.z) * k]; };
    if (a.k === 'atk') return this.strike(h, a);
    if (a.k === 'item') return this.useItem(h, a, reach);
    switch (key) {
      case 'gnomon.q': { const back = h.hist.reduce((s, q) => s + q[1], 0) * K.back; this.skip(h, a); if (back > 0) this.heal(h, back); h.hist = []; this.ev('skip', { id: h.id, x: h.x, z: h.z, x2: h.dash.x, z2: h.dash.z }); break; }
      case 'gnomon.e': this.zone(h, 'clock', { r: K.r, life: .62, a0: a.aim, hit: [] }); this.ev('clock', { id: h.id, x: h.x, z: h.z, r: K.r, a: a.aim }); break;
      case 'gnomon.r': { const [x, z] = reach(K.range); this.zone(h, 'dome', { x, z, r: K.r, life: K.t }); this.ev('dome', { x, z, r: K.r, d: K.t }); break; }
      case 'fathom.q': this.shot(h, { kind: 'anchor', a: a.aim, v: 25, range: K.range, dmg: K.dmg, rad: .5 }); h.hold = .5; break;
      case 'fathom.e': h.bub = K.t; this.zone(h, 'bubbles', { follow: true, r: K.r, life: K.t }); this.ev('bubbles', { id: h.id }); break;
      case 'fathom.r': this.zone(h, 'whirl', { follow: true, r: K.r, life: K.t }); this.ev('whirl', { id: h.id, d: K.t }); break;
      case 'flick.q': h.invis = K.t; h.reveal = 0; if (!this.lit(h)) this.lose(h); this.ev('vanish', { id: h.id, on: true, x: h.x, z: h.z }); break;
      case 'flick.e': this.shot(h, { kind: 'tongue', a: a.aim, v: 36, range: K.range, dmg: 0, rad: .42, to: a.tg ? { ...a.tg } : null }); h.hold = .3; break;
      case 'flick.r': h.untouch = 1.6; this.lose(h); h.act = { k: 'cuts', t: 0, w: 9, d: 1.6, mv: 0, aim: a.aim, done: true }; this.ev('cuts', { id: h.id, on: true }); this.zone(h, 'cuts', { follow: true, r: 5.2, life: 1.55, n: 0 }); break;
      case 'neva.q': { const vol = [], m = (K.n - 1) / 2; for (let i = -m; i <= m; i++) this.shot(h, { kind: 'arrow', a: a.aim + i * .17, v: 19, range: K.range, dmg: K.dmg, slow: K.slow, slowT: K.slowT, vol, frost: true }); this.ev('fan', { id: h.id }); break; }
      case 'neva.e': { const [px, pz] = reach(K.range), nx = cos(a.aim), nz = -sin(a.aim), L = []; for (let i = -2; i <= 2; i++) { const x = px + nx * i * 1.02 - S * abs(i) * .16, z = pz + nz * i * 1.02 - C * abs(i) * .16; if (this.opaqueAt(x, z)) continue; const b = { id: this.uid++, x, z, r: .62, t: 0, life: K.t, team: h.team }; this.ice.push(b); L.push(b); } for (const o of this.heroes) if (o.dead <= 0 && !o.run) this.push(o, o.r); this.ev('icewall', { b: L.map(b => ({ id: b.id, x: b.x, z: b.z })), a: a.aim }); break; }
      case 'neva.r': h.winter = K.t; h.cd.atk = 0; this.ev('winter', { id: h.id, on: true }); break;
      case 'tatters.q': { const [px, pz] = reach(K.range); this.lob(h, 'jar', px, pz, .5); break; }
      case 'tatters.e': { this.plant(h, 'straw', h.x, h.z, K.hp, K.t); this.leap(h, a.aim); break; }
      case 'tatters.r': { const o = this.find(a.tg); if (!o) break; this.ev('longshot', { id: h.id, x: h.x + S * .8, z: h.z + C * .8, a: a.aim, to: a.tg.id }); this.shot(h, { kind: 'long', a: a.aim, v: K.v, range: 60, dmg: K.dmg, rad: .3, to: { ...a.tg }, crit: true, push: 9 }); break; }
      case 'rollo.q': h.act = null; this.roll(h, a.aim); this.ev('roll', { id: h.id }); break;
      case 'rollo.e': h.shell = K.t; h.soak = 0; this.ev('shell', { id: h.id, on: true }); break;
      case 'rollo.r': { const [px, pz] = reach(K.range); this.hop(h, px, pz, K.air); h.untouch = K.air * .8; h.dash.end = () => { this.blast(h.x, h.z, K.r, K.dmg, h, { stun: K.stun, kind: 'quake' }); }; this.ev('hop', { id: h.id, x: h.dash.x, z: h.dash.z, d: K.air }); break; }
      case 'wick.q': this.shot(h, { kind: 'fire', a: a.aim, v: K.v, range: min(K.range, max(2.5, hypot(a.px - h.x, a.pz - h.z) - .7)), dmg: 0, rad: .4, blast: [K.r, K.dmg, 'fire'] }); break;
      case 'wick.e': { const [x, z] = reach(K.range); this.zone(h, 'flare', { x, z, r: K.r, life: K.wait }); this.ev('flare', { x, z, r: K.r, d: K.wait }); break; }
      case 'wick.r': this.zone(h, 'wave', { x: h.x + S * 1.2, z: h.z + C * 1.2, r: K.r, vx: S * K.v, vz: C * K.v, a0: a.aim, life: K.range / K.v, seen: new Set() }); this.ev('firewave', { id: h.id, a: a.aim }); break;
      case 'morel.q': { const [x, z] = reach(K.range); this.zone(h, 'ring', { x, z, r: K.r, life: K.t, tick: .25 }); this.ev('ring', { x, z, r: K.r, d: K.t }); break; }
      case 'morel.e': { const [px, pz] = reach(K.range); this.lob(h, 'puff', px, pz, .5); break; }
      case 'morel.r': this.zone(h, 'bloom', { r: K.r, life: K.t, tick: .25 }); this.ev('bloom', { x: h.x, z: h.z, r: K.r, d: K.t }); break;
      case 'digby.q': { let [x, z] = reach(K.reach); const p = { x, z }; this.out(p, .5); const mine = this.decoys.filter(d => d.kind === 'turret' && d.owner === h.id && !d.gone); if (mine.length > 1) this.burst(mine[0]); this.plant(h, 'turret', p.x, p.z, K.hp, K.t); break; }
      case 'digby.e': h.act = null; this.dig(h, a.aim); this.ev('dig', { id: h.id, x: h.x, z: h.z }); break;
      case 'digby.r': this.shot(h, { kind: 'cart', a: a.aim, v: K.v, range: K.range, dmg: 0, rad: .6, blast: [K.r, K.dmg, 'cart', 12] }); break;
      case 'saffi.q': this.shot(h, { kind: 'disc', a: a.aim, v: K.v, range: K.range, dmg: K.dmg, rad: .5, pierce: true }); break;
      case 'saffi.e': h.spin = K.t; this.zone(h, 'spin', { follow: true, r: K.r, life: K.t }); this.ev('spin', { id: h.id, d: K.t }); break;
      case 'saffi.r': { const go = [], home = []; for (let i = 0; i < K.n; i++) this.shot(h, { kind: 'disc', a: a.aim + i / K.n * TAU, v: K.v, range: K.range, dmg: K.dmg, rad: .48, pierce: true, vol: go, vol2: home, hang: K.hang }); this.ev('suns', { id: h.id }); break; }
    }
  }
  // the moves that carry a hero along, kept apart so a player's own screen can run them at once
  beyond(h, aim, d) { const S = sin(aim), C = cos(aim), m = d; const ok = q => { const x = h.x + S * q, z = h.z + C * q; return abs(x) < this.M.hw - CELL && abs(z) < this.M.hh - CELL && this.free(x, z, h.r); }; while (d > 1 && !ok(d)) d -= .25; if (d <= 1 && !ok(d)) { d = 0; } return [h.x + S * d, h.z + C * d, d, m]; }
  skip(h, a) { this.lose(h); const R = this.sk(h, 'q').range, [x, z, d] = this.beyond(h, a.aim, a.px === undefined ? R : clamp(hypot(a.px - h.x, a.pz - h.z), 1.5, R)); h.dash = { vx: (x - h.x) / .2, vz: (z - h.z) / .2, t: .2, ghost: true, x, z }; h.root = 0; return d; }
  shove(h, aim) { this.lose(h); const [x, z] = this.beyond(h, aim, ITEM.shove.range), T = .3; h.dash = { vx: (x - h.x) / T, vz: (z - h.z) / T, t: T, ghost: true, x, z }; h.root = 0; }
  hop(h, x, z, T) { this.lose(h); const [px, pz] = this.beyond(h, atan2(x - h.x, z - h.z), hypot(x - h.x, z - h.z)); h.dash = { vx: (px - h.x) / T, vz: (pz - h.z) / T, t: T, ghost: true, x: px, z: pz }; h.root = 0; }
  leap(h, aim) { this.lose(h); h.dash = { vx: -sin(aim) * 17, vz: -cos(aim) * 17, t: .3 }; h.root = 0; }
  roll(h, a) { h.run = { k: 'roll', t: this.sk(h, 'q').t, a, hit: [], seen: new Set() }; h.root = 0; }
  dig(h, a) { this.lose(h); h.run = { k: 'dig', t: this.sk(h, 'e').t, a, hit: [], seen: new Set() }; h.root = 0; h.untouch = .1; }
  drag(z, h, dt) { const dx = z.x - h.x, dz = z.z - h.z, d = hypot(dx, dz) || 1; if (d > 1.3) { const s = 3.7 * dt; this.move(h, dx / d * s + dz / d * s * .5, dz / d * s - dx / d * s * .5, h.r); } }
  inside(x, z) { const M = this.M; return [clamp(x, CELL - M.hw, M.hw - CELL), clamp(z, CELL - M.hh, M.hh - CELL)]; }
  lob(h, kind, x, z, d) { const l = { id: this.uid++, kind, owner: h.id, x0: h.x, z0: h.z, x1: x, z1: z, t: 0, d }; this.lobs.push(l); this.ev('lob', { l: l.id, kind }); }
  plant(h, kind, x, z, hp, life) { const d = { id: this.uid++, kind, owner: h.id, x, z, yaw: h.yaw, hp: hp * (1 + GROW.hp * (h.lvl - 1)), t: 0, life, r: .5, cd: .5 }; this.decoys.push(d); this.ev('decoy', { i: d.id, kind, x, z, yaw: d.yaw, id: h.id }); }
  useItem(h, a, reach) {
    const it = a.item, I = ITEM[it]; if (h.item !== it) return; h.item = null; this.ev('item', { id: h.id, item: it }); if (!['boots', 'bark', 'flask', 'cloak', 'fury', 'ghost', 'shove'].includes(it)) this.unveil(h);
    if (it === 'bomb') { const [x, z] = reach(I.range); this.lob(h, 'bomb', x, z, .5); }
    else if (it === 'snare') { const [x, z] = reach(2.2); this.zone(h, 'snare', { x, z, r: 1.0, life: I.t }); this.ev('snare', { x, z, id: h.id }); }
    else if (it === 'boots') { h.haste = I.t; h.slowT = 0; h.root = 0; } else if (it === 'bark') { h.shield = I.hp; h.shieldT = I.t; this.ev('barkon', { id: h.id }); }
    else if (it === 'giant') { h.giant = I.t; const m = this.full(h); h.hp = min(m, h.hp + m - h.max); h.max = m; this.ev('giant', { id: h.id, on: true }); }
    else if (it === 'comet') { const [x, z] = this.inside(...reach(I.range)); this.zone(h, 'comet', { x, z, r: I.r, life: I.wait }); this.ev('comet', { x, z, r: I.r, d: I.wait, id: h.id }); }
    else if (it === 'flask') { this.heal(h, h.max); h.burnT = 0; this.ev('flask', { id: h.id }); }
    else if (it === 'cloak') { h.invis = I.t; h.reveal = 0; if (!this.lit(h)) this.lose(h); this.ev('vanish', { id: h.id, on: true, x: h.x, z: h.z }); }
    else if (it === 'fury') { h.fury = I.t; this.ev('fury', { id: h.id, on: true }); }
    else if (it === 'ghost') { h.phase = I.t; h.root = 0; this.ev('ghost', { id: h.id, on: true }); }
    else if (it === 'shove') { const x = h.x, z = h.z; this.shove(h, a.aim); this.ev('shove', { id: h.id, x, z, x2: h.dash.x, z2: h.dash.z }); }
    else if (it === 'bell') { const w = a.at && a.at.k === 'hero' && this.find(a.at); let b = w && this.may(h, w, 'hero') && this.sees(h, w) && dist(w, h) < I.range ? w : null, bd = I.range; if (!b) for (const o of this.heroes) if (this.foes(o, h) && this.target(o) && this.sees(h, o)) { const d = dist(o, h), w = d + abs(wrap(atan2(o.x - h.x, o.z - h.z) - a.aim)) * 3; if (d < I.range && w < bd) { bd = w; b = o; } } if (b) { const x = h.x, z = h.z; this.ev('swap', { a: h.id, b: b.id, x, z, x2: b.x, z2: b.z }); this.lose(h); this.lose(b); h.x = b.x; h.z = b.z; b.x = x; b.z = z; h.dash = b.dash = null; this.stunBy(b, I.stun); } else { h.item = 'bell'; this.ev('nope', { id: h.id }); } }
  }
  use(h) {
    for (const l of this.levers) if (dist(l, h) < 2.3) { const g = this.gates[l.gate]; if (g.shut > 0) return; g.shut = 7; this.ev('lever', { i: this.levers.indexOf(l) }); this.ev('gate', { i: l.gate, shut: true }); for (const o of this.heroes) if (o.dead <= 0 && !o.run && o.phase <= 0) this.push(o, o.r); return; }
    for (const w of this.wells) if (dist(w, h) < 1.9 && !(h.wellT > this.t)) { const q = this.wells[w.to]; h.wellT = this.t + 4; this.ev('well', { id: h.id, x: w.x, z: w.z, x2: q.x, z2: q.z }); h.untouch = .5; this.lose(h); const a = atan2(-q.x, -q.z), p = { x: q.x + sin(a) * 1.7, z: q.z + cos(a) * 1.7 }; this.push(p, h.r); h.dash = { vx: 0, vz: 0, t: .4, ghost: true, x: p.x, z: p.z }; return; }
  }
  nearUse(h) { for (const l of this.levers) if (dist(l, h) < 2.3 && this.gates[l.gate].shut <= 0) return { k: 'lever', x: l.x, z: l.z }; for (const w of this.wells) if (dist(w, h) < 1.9 && !(h.wellT > this.t)) return { k: 'well', x: w.x, z: w.z }; return null; }
  pickups(h, dt, ml) {
    for (const d of this.drops) { if (d.gone || d.t < .3) continue; const q = dist(d, h); if (q < 1.1 && !h.item) { d.gone = true; h.item = d.kind; this.ev('got', { id: h.id, item: d.kind }); } }
    for (const p of this.pears) if (p.alive && h.hp < h.max && dist(p, h) < 1.1) { p.alive = false; p.t = 20; this.heal(h, h.max * .32); this.ev('pear', { i: p.id, id: h.id }); }
    let near = null; for (const c of this.chests) if (!c.open && dist(c, h) < 1.75) near = c;
    if (near && !h.act && h.invis <= 0 && h.quiet > .4) { if (!h.opening || h.opening.i !== near.id) { h.opening = { i: near.id, t: 0 }; this.ev('opening', { id: h.id, i: near.id }); } h.opening.t += dt * (ml > .1 ? .5 : 1); if (h.opening.t >= 1.0) { h.opening = null; near.open = true; near.t = 20 + this._r() * 8; const it = bag[this._r() * bag.length | 0]; this.ev('chest', { i: near.id, id: h.id, item: it, x: near.x, z: near.z }); if (!h.item) { h.item = it; this.ev('got', { id: h.id, item: it }); } else this.drop(near.x, near.z, it); this.gain(h, XP.chest); } }
    else if (h.opening) h.opening = null;
  }
  /** Practice only: the same place, another hero. */
  recast(h, key) {
    this.lose(h); h.key = key; h.b = HEROES[key]; h.r = h.b.r; h.act = h.dash = h.pull = h.run = null; h.line = []; h.hist = []; for (const q of RUN) h[q] = 0; h.invis = h.shield = h.shieldT = h.hold = h.soak = 0; for (const k in h.cd) h.cd[k] = 0; h.max = this.full(h); h.hp = h.max;
    this.zones = this.zones.filter(z => z.owner !== h.id); this.shots = this.shots.filter(s => s.owner !== h.id); this.lobs = this.lobs.filter(l => l.owner !== h.id); this.decoys = this.decoys.filter(d => d.owner !== h.id); for (const o of this.heroes) if (o.pull && o.pull.by === h.id) this.unhook(o);
  }
  respawn(h) {
    let b = this.starts[0], bd = -1e9; const L = this.mode === 'siege' || this.mode === 'drill' ? [this.home[h.team]] : this.starts; for (const s of L) { let d = 25, m = 25; for (const o of this.heroes) if (o !== h && o.dead <= 0) { if (o.team === h.team) m = min(m, dist(o, s)); else d = min(d, dist(o, s)); } d += this._r() * 4 - (this.team ? m * .35 : 0); if (d > bd) { bd = d; b = s; } }
    this._place(h, b, h.id % 5); h.dead = 0; h.max = this.full(h); h.hp = h.max; h.guard = 2.2; h.act = h.dash = h.pull = h.run = null; h.line = []; h.stun = h.root = h.slowT = h.sleep = 0; h.quiet = 9; h.hist = []; h.cd.atk = 0; h.cd.q = min(h.cd.q, 1); h.cd.e = min(h.cd.e, 1); this.ev('spawn', { id: h.id });
  }

  // ---------- things that fly
  stepShots(dt, frozen) {
    for (const s of this.shots) {
      if (s.gone) continue; const o = this.heroes[s.owner]; if (frozen(s, o.team) || o.froz && s.back) continue;
      if (s.back && s.kind === 'anchor') { // on its way home
        const d = dist(o, s), v = 30 * dt; if (d < 1.2 || o.dead > 0) { s.gone = true; this.ev('shotend', { s: s.id, kind: s.kind, home: true, id: o.id }); } else { s.x += (o.x - s.x) / d * v; s.z += (o.z - s.z) / d * v; if (s.grab !== undefined) { const g = this.heroes[s.grab]; if (g.pull) { s.x = g.x; s.z = g.z; } else s.grab = undefined; } } continue;
      }
      if (s.stray) { const v = hypot(s.vx, s.vz) * dt; s.x += s.vx * dt; s.z += s.vz * dt; if ((s.left -= v) <= 0) this.end(s); continue; }
      if (s.to) { const v = hypot(s.vx, s.vz) * dt, n = max(1, Math.ceil(v / .3)); for (let i = 0; i < n && s.to && !s.gone; i++) this.chase(s, o, v / n); continue; }
      if (s.still > 0) { s.still -= dt; if (s.still <= 0) { s.back = true; s.hit = []; if (s.vol2) s.vol = s.vol2; } continue; }
      if (s.back) { const d = dist(o, s), v = hypot(s.vx, s.vz) || 1, w = max(v, 15); if (d < .9 || o.dead > 0) { s.gone = true; this.ev('shotend', { s: s.id, kind: s.kind, home: true, id: o.id }); continue; } s.vx = (o.x - s.x) / d * w; s.vz = (o.z - s.z) / d * w; }
      const L = hypot(s.vx, s.vz) * dt, n = max(1, Math.ceil(L / .3)); for (let i = 0; i < n && !s.gone && !(s.still > 0); i++) { s.x += s.vx * dt / n; s.z += s.vz * dt / n; s.left -= L / n; if (this.flown(s, o)) break; }
    }
    this.shots = this.shots.filter(s => !s.gone);
    for (const l of this.lobs) {
      const o = this.heroes[l.owner]; if (frozen({ x: l.x0 + (l.x1 - l.x0) * l.t / l.d, z: l.z0 + (l.z1 - l.z0) * l.t / l.d }, o.team)) continue; l.t += dt; if (l.t < l.d) continue; l.gone = true;
      if (l.kind === 'bomb') this.boom(l.x1, l.z1, ITEM.bomb.r, ITEM.bomb.dmg, o, { knock: 12, kind: 'bomb' }); else if (l.kind === 'puff') { const K = this.sk(o, 'e'); this.blast(l.x1, l.z1, K.r, K.dmg, o, { sleep: K.sleep, kind: 'puff' }); }
      else { const K = this.sk(o, 'q'); this.zone(o, 'hornets', { x: l.x1, z: l.z1, r: K.r, life: K.t }); this.ev('jar', { x: l.x1, z: l.z1, r: K.r }); this.smash(l.x1, l.z1, 1.5, o, 40); }
    } this.lobs = this.lobs.filter(l => !l.gone);
  }
  /** One small step of a shot that follows somebody. It turns with them, flies over hedges and past everybody else, and arrives.
   *  Only ice in its way, spinning blades or a trick (see lose) keep it from getting there. */
  chase(s, o, step) {
    const f = s.to, q = this.find(f), v = hypot(s.vx, s.vz) || 1; if (!q || !this.may(o, q, f.k)) return this.astray(s); const dx = q.x - s.x, dz = q.z - s.z, d = hypot(dx, dz) || .001; s.vx = dx / d * v; s.vz = dz / d * v; s.tx = q.x; s.tz = q.z; s.x += dx / d * min(step, d); s.z += dz / d * min(step, d);
    for (const b of this.ice) if (b.team !== o.team && hypot(b.x - s.x, b.z - s.z) < b.r + .05) { this.end(s, true); return; }
    for (const h of this.heroes) if (h.spin > 0 && h.team !== o.team && this.target(h) && hypot(h.x - s.x, h.z - s.z) < 1.9) { s.gone = true; this.ev('deflect', { id: h.id, x: s.x, z: s.z }); this.ev('shotend', { s: s.id, kind: s.kind, x: s.x, z: s.z, wall: true }); return; }
    if (s.pierce && (f.k === 'hero' || f.k === 'troop' || f.k === 'mob' || f.k === 'gold')) this.flown(s, o); // long winter: also through whoever stands in between
    if (hypot(q.x - s.x, q.z - s.z) > s.r + this.size(q, f.k)) return; const id = { hero: f.id, troop: 't' + f.id, mob: 'm' + f.id, gold: 'm0g' }[f.k];
    if (s.kind === 'tongue') { this.zip(o, q.x, q.z, q); this.end(s); return; }
    if (id === undefined || !s.hit.includes(id)) { s.hit.push(id); if (s.basic && this.mode === 'drill') this.ev('land', { id: o.id }); this.deal(o, q, f.k, s.dmg, { slow: s.slow, slowT: s.slowT, crit: s.crit }); if (s.push && f.k === 'hero' && q.dead <= 0) this.knock(q, atan2(s.vx, s.vz), s.push, .2); }
    if (s.pierce && !s.gone) { s.to = null; s.left = 4; } else this.end(s, false, true);
  }
  /** Nobody to follow any more: on to where they were last, touching nothing. */
  astray(s) { if (!s.to) return; s.to = null; s.stray = true; s.left = s.tx === undefined ? 3 : max(.1, hypot(s.tx - s.x, s.tz - s.z)); this.ev('miss', { id: s.owner, s: s.id }); }
  /** One small step of a shot: what does it touch? True when it is finished with this tick. */
  flown(s, o) {
    const hook = s.kind === 'anchor'; // the hook goes through everything; only a hero stops it
    let wall = !hook && !s.back && !s.to && this.opaqueAt(s.x, s.z); if (!s.back && !hook) for (const b of this.ice) if (b.team !== o.team && hypot(b.x - s.x, b.z - s.z) < b.r + .05) wall = true;
    if (wall) { if (s.kind === 'tongue') this.zip(o, s.x - s.vx * .02, s.z - s.vz * .02, null); this.end(s, true); return true; }
    for (const h of this.heroes) if (h.team !== o.team && this.target(h) && !s.hit.includes(h.id)) {
      const d = hypot(h.x - s.x, h.z - s.z); if (h.spin > 0 && s.kind !== 'cart' && d < 1.9) { s.gone = true; this.ev('deflect', { id: h.id, x: s.x, z: s.z }); this.ev('shotend', { s: s.id, kind: s.kind, x: s.x, z: s.z, wall: true }); return true; } if (d >= s.r + h.r) continue;
      s.hit.push(h.id); if (s.blast) { this.end(s, false, true); return true; }
      if (s.kind === 'anchor') { this.hurt(h, s.dmg, o); if (h.dead <= 0 && h.guard <= 0) { this.halt(h); h.act = null; h.pull = { by: o.id, t: 0 }; h.stun = .4; s.grab = h.id; this.ev('hooked', { id: h.id, by: o.id }); } this.end(s); return true; }
      if (s.kind === 'tongue') { this.zip(o, h.x, h.z, h); this.end(s); return true; }
      const again = s.vol && s.vol.includes(h.id); if (s.vol) s.vol.push(h.id); this.hurt(h, again ? s.dmg * .35 : s.dmg, o); if (s.slow) this.slowBy(h, s.slow, s.slowT || 1.2); if (!s.pierce) { this.end(s, false, true); return true; } this.ev('spark', { x: s.x, z: s.z });
    }
    for (const m of this.allMobs()) { const id = 'm' + m.id + (m.gold ? 'g' : ''); if (!m.alive || s.hit.includes(id) || hypot(m.x - s.x, m.z - s.z) >= s.r + m.r) continue; s.hit.push(id); if (s.blast) { this.end(s, false, true); return true; } if (s.kind === 'tongue') { this.zip(o, m.x, m.z, null, m); this.end(s); return true; } this.hurtMob(m, s.dmg, o); if (s.slow) { m.slow = s.slow; m.slowT = 1.5; } if (!s.pierce && !hook) { this.end(s, false, true); return true; } }
    for (const t of this.troops) { const id = 't' + t.id; if (t.hp <= 0 || t.team === o.team || s.hit.includes(id) || hypot(t.x - s.x, t.z - s.z) >= s.r + t.r) continue; if (s.kind === 'anchor' || s.kind === 'tongue') continue; s.hit.push(id); if (s.blast) { this.end(s, false, true); return true; } const again = s.vol && s.vol.includes(id); if (s.vol) s.vol.push(id); this.hurtTroop(t, s.dmg * (again ? .35 : 1) * this.power(o), o); if (s.slow) { t.slow = s.slow; t.slowT = 1.5; } if (!s.pierce) { this.end(s, false, true); return true; } }
    for (const t of this.towers) if (!hook && t.alive && t.team !== o.team && !s.hit.includes('w' + t.id) && hypot(t.x - s.x, t.z - s.z) < s.r + t.r) { s.hit.push('w' + t.id); if (s.dmg) this.hurtTower(t, s.dmg * this.power(o) * (s.basic ? 1 : SIEGE.skill), o); if (s.kind === 'tongue') this.zip(o, s.x - s.vx * .02, s.z - s.vz * .02, null); if (s.kind !== 'disc') { this.end(s, false, true); return true; } }
    for (const d of this.decoys) if (!d.gone && this.heroes[d.owner].team !== o.team && !s.hit.includes('d' + d.id) && hypot(d.x - s.x, d.z - s.z) < s.r + .5) { s.hit.push('d' + d.id); this.hitDecoy(d, s.dmg * this.power(o)); if (s.kind === 'tongue') this.zip(o, d.x, d.z, null); if (s.kind !== 'disc' && !hook) { this.end(s, false, true); return true; } }
    for (const p of this.pots) if (p.alive && hypot(p.x - s.x, p.z - s.z) < s.r + p.r * .8) { this.breakPot(p, o); if (!s.pierce && s.kind !== 'anchor' && s.kind !== 'tongue') { this.end(s, false, true); return true; } break; }
    for (const g of this.gourds) if (g.alive && !g.fuse && hypot(g.x - s.x, g.z - s.z) < s.r + g.r * .8) { g.fuse = .12; g.by = o.id; this.ev('fuse', { i: g.id }); if (!s.pierce && s.kind !== 'anchor') { this.end(s, false, true); return true; } break; }
    if (!s.back && s.left <= 0) { this.end(s); return true; } return false;
  }
  end(s, wall, hit) {
    if (s.kind === 'anchor' && !s.back) { s.back = true; this.ev('clank', { x: s.x, z: s.z, wall: !!wall }); return; }
    if (s.kind === 'disc' && !s.back) { s.still = s.hang || .06; this.ev('discturn', { x: s.x, z: s.z, wall: !!wall }); return; }
    s.gone = true; this.ev('shotend', { s: s.id, kind: s.kind, x: s.x, z: s.z, wall: !!wall, hit: !!hit }); if (s.blast) { const [r, dmg, kind, knock] = s.blast, o = this.heroes[s.owner]; this.blast(s.x - s.vx * .02, s.z - s.vz * .02, r, dmg, o, { kind, knock }); }
  }
  zip(h, x, z, foe, mob) { // the tongue sticks: fly there
    if (h.dead > 0) return; const K = this.sk(h, 'e'), a = atan2(x - h.x, z - h.z); let gx = x - sin(a) * .75, gz = z - cos(a) * .75; if (foe) { const bx = x + sin(a) * 1.05, bz = z + cos(a) * 1.05; if (this.free(bx, bz, h.r)) { gx = bx; gz = bz; } }
    const d = hypot(gx - h.x, gz - h.z), T = max(.08, d / 30); this.ev('zip', { id: h.id, x, z, d: T, foe: foe ? foe.id : -1 }); if (foe) this.stunBy(foe, T + K.stun);
    h.dash = { vx: (gx - h.x) / T, vz: (gz - h.z) / T, t: T, ghost: true, x: gx, z: gz, end: () => { if (foe && this.target(foe)) { h.yaw = atan2(foe.x - h.x, foe.z - h.z); this.hurt(foe, K.dmg, h); h.cd.atk = 0; } if (mob && mob.alive) this.hurtMob(mob, 80, h); } };
  }

  // ---------- the garden and what lies on it
  stepWorld(dt, frozen) {
    for (const z of this.zones) { const o = this.heroes[z.owner]; if (z.follow && o.froz) continue; z.t += dt; if (z.follow) { z.x = o.x; z.z = o.z; } this.stepZone(z, o, dt); if (z.t >= z.life) z.gone = true; }
    this.zones = this.zones.filter(z => { if (z.gone) this.ev('zoneend', { z: z.id, kind: z.kind }); return !z.gone; });
    for (const b of this.ice) { b.t += dt; if (b.t > b.life) { b.gone = true; this.ev('icebreak', { i: b.id, x: b.x, z: b.z }); } } this.ice = this.ice.filter(b => !b.gone);
    for (const d of this.decoys) { if (d.gone) continue; d.t += dt; if (d.t > d.life) this.burst(d); else if (d.kind === 'turret') this.stepTurret(d, dt); } this.decoys = this.decoys.filter(d => { if (d.gone) this.ev('decoyend', { i: d.id }); return !d.gone; });
    for (const d of this.drops) { d.t += dt; if (d.t > d.life) d.gone = true; } this.drops = this.drops.filter(d => !d.gone);
    for (const p of this.pots) if (!p.alive && (p.t -= dt) <= 0) { p.alive = true; this.ev('potback', { i: p.id }); } for (const p of this.pears) if (!p.alive && (p.t -= dt) <= 0) p.alive = true;
    for (const c of this.chests) if (c.open && (c.t -= dt) <= 0) { c.open = false; c.cracks = 0; this.ev('chestback', { i: c.id }); }
    for (const g of this.gourds) { if (!g.alive) { if ((g.t -= dt) <= 0) { g.alive = true; g.fuse = 0; } } else if (g.fuse > 0 && (g.fuse -= dt) <= 0) { g.alive = false; g.fuse = 0; g.t = 18; this.boom(g.x, g.z, 2.5, 150, g.by >= 0 ? this.heroes[g.by] : null, { knock: 11 }); } }
    for (const m of this.mobs) this.stepMob(m, dt, frozen);
    if (this.gold) this.stepGold(this.gold, dt, frozen); else if ((this.goldT -= dt) <= 0) { const L = this.M.spots.K, k = L.slice().sort((a, b) => this.minHero(b) - this.minHero(a))[this._r() * 3 | 0]; this.gold = { ...this._mob(k, 0), gold: true, hp: 300, max: 300, r: .5, life: 38 }; this.ev('gold', { x: k.x, z: k.z }); }
  }
  stepZone(z, o, dt) {
    const K = z.kind;
    if (K === 'clock') { const N = this.sk(o, 'e'), p = clamp(z.t / .55, 0, 1) * TAU; this.area(z.x, z.z, z.r, z.owner, h => { const a = (wrap(z.a0 - atan2(h.x - z.x, h.z - z.z)) + TAU) % TAU; if (a <= p && !z.hit.includes(h.id)) { z.hit.push(h.id); this.hurt(h, N.dmg, o); this.slowBy(h, N.slow, N.slowT); } }); if (!z.sm && z.t > .2) { z.sm = true; this.smash(z.x, z.z, z.r, o, N.dmg * .9); } }
    else if (K === 'bubbles' || K === 'whirl' || K === 'hornets') {
      const N = this.sk(o, K === 'whirl' ? 'r' : K === 'bubbles' ? 'e' : 'q'); if (K === 'whirl') { this.area(z.x, z.z, z.r, z.owner, h => { if (h.guard > 0 || h.froz || h.run) return; this.drag(z, h, dt); }); if (o.stun > 0 || o.sleep > 0 || o.dead > 0) { z.gone = true; this.ev('whirlend', { id: o.id }); } }
      z.tick -= dt; if (z.tick <= 0) { z.tick += .25; this.area(z.x, z.z, z.r, z.owner, h => { this.hurt(h, N.tick, o, { dot: true }); this.slowBy(h, N.slow, .4); }); this.scorch(z.x, z.z, z.r, N.tick, o); }
    } else if (K === 'spin') { if (o.spin <= 0) { z.gone = true; return; } z.tick -= dt; if (z.tick <= 0) { z.tick += .2; const N = this.sk(o, 'e'); this.area(z.x, z.z, z.r, z.owner, h => this.hurt(h, N.tick, o, { dot: true })); this.scorch(z.x, z.z, z.r, N.tick, o); this.smash(z.x, z.z, z.r - .5, o, N.tick, e => e.fuse !== undefined || e.kind !== undefined || e.tier !== undefined || e.hp === undefined); } }
    else if (K === 'ring') { const N = this.sk(o, 'q'); z.tick -= dt; if (z.tick <= 0) { z.tick += .5; this.mates(z.x, z.z, z.r, z.owner, h => this.heal(h, N.heal * .5 * this.mend(o), o)); this.area(z.x, z.z, z.r, z.owner, h => this.hurt(h, N.dps * .5, o, { dot: true })); this.scorch(z.x, z.z, z.r, N.dps * .5, o); } }
    else if (K === 'bloom') { const N = this.sk(o, 'r'); this.mates(z.x, z.z, z.r, z.owner, h => { h.canopy = max(h.canopy, .2); h.cover = N.cut; }); this.area(z.x, z.z, z.r, z.owner, h => this.slowBy(h, N.slow, .3)); z.tick -= dt; if (z.tick <= 0) { z.tick += .5; this.mates(z.x, z.z, z.r, z.owner, h => this.heal(h, N.heal * .5 * this.mend(o), o)); } }
    else if (K === 'flare') { if (z.t >= z.life) { const N = this.sk(o, 'e'); this.blast(z.x, z.z, z.r, N.dmg, o, { stun: N.stun, kind: 'flare' }); } }
    else if (K === 'wave') { const N = this.sk(o, 'r'); z.x += z.vx * dt; z.z += z.vz * dt; this.area(z.x, z.z, z.r, z.owner, h => { if (z.seen.has(h.id)) return; z.seen.add(h.id); this.hurt(h, N.dmg, o); if (h.dead <= 0 && h.guard <= 0) { h.burnT = N.burnT; h.burn = N.burn / N.burnT * this.power(o); h.burnBy = o.id; h.burnK = .5; } }); this.smash(z.x, z.z, z.r, o, N.dmg, e => !z.seen.has(e) && !!z.seen.add(e)); }
    else if (K === 'cuts') {
      const N = this.sk(o, 'r'); z.tick -= dt; if (z.tick <= 0 && z.n < N.n) {
        z.tick += .25; let b = null, bd = N.r, bt = null; for (const h of this.heroes) if (this.foes(h, o) && this.target(h)) { const d = dist(h, o) + (z.last === h.id ? 1.5 : 0); if (d < bd) { bd = d; b = h; } } if (!b) for (const t of this.troops) if (t.hp > 0 && t.team !== o.team && dist(t, o) < bd) { bd = dist(t, o); bt = t; }
        const q = b || bt; if (q) { z.n++; z.last = b ? b.id : -1; const a = this._r() * TAU, x0 = o.x, z0 = o.z, p = { x: q.x + sin(a) * 1.1, z: q.z + cos(a) * 1.1 }; this.push(p, o.r); o.x = p.x; o.z = p.z; o.yaw = atan2(q.x - o.x, q.z - o.z); this.ev('cut', { id: o.id, x: x0, z: z0, x2: o.x, z2: o.z, to: b ? b.id : -1 }); if (b) this.hurt(b, N.dmg, o); else this.hurtTroop(bt, N.dmg * 2 * this.power(o), o); } else { z.t = z.life; o.untouch = .05; }
      } if (z.t >= z.life) { o.untouch = 0; o.act = null; this.ev('cuts', { id: o.id, on: false }); }
    } else if (K === 'snare') { if (z.t > .7) this.area(z.x, z.z, z.r - .5, z.owner, h => { if (z.gone || h.guard > 0 || h.run) return; z.gone = true; this.hurt(h, ITEM.snare.dmg, o); h.root = ITEM.snare.root; h.reveal = 2; this.ev('snap', { x: z.x, z: z.z, id: h.id }); }); }
    else if (K === 'comet' && z.t >= z.life && !z.gone) this.boom(z.x, z.z, z.r, ITEM.comet.dmg, o, { kind: 'comet', knock: 10 });
  }
  stepTurret(d, dt) { // Digby's little helper picks whoever is closest
    const o = this.heroes[d.owner], K = this.sk(o, 'q'); d.cd -= dt; if (d.cd > 0) return; let b = null, bk = '', bd = K.range; const see = (e, w, k) => { const q = hypot(e.x - d.x, e.z - d.z) + w; if (q < bd && this.los(d.x, d.z, e.x, e.z)) { bd = q; b = e; bk = k; } };
    for (const h of this.heroes) if (this.foes(h, o) && this.target(h) && this.sees({ x: d.x, z: d.z, team: o.team }, h)) see(h, 0, 'hero'); for (const t of this.troops) if (t.hp > 0 && t.team !== o.team) see(t, 1.5, 'troop'); if (!b) for (const m of this.mobs) if (m.alive) see(m, 3, 'mob');
    if (!b) { d.cd = .15; return; } d.cd = K.every; const a = atan2(b.x - d.x, b.z - d.z); d.yaw = a; this.shot(o, { kind: 'bolt', a, v: 22, range: K.range + 1, dmg: K.dmg, x: d.x + sin(a) * .6, z: d.z + cos(a) * .6, by: d.id, to: { k: bk, id: b.id } }); this.ev('pew', { i: d.id, a });
  }
  minHero(p) { let d = 99; for (const h of this.heroes) if (h.dead <= 0) d = min(d, dist(h, p)); return d; }
  stepMob(m, dt, frozen) {
    if (!m.alive) { if ((m.t -= dt) <= 0) { Object.assign(m, this._mob({ x: m.hx, z: m.hz }, m.id)); this.ev('mobback', { i: m.id }); } return; } if (frozen(m, -1)) return; if (m.slowT > 0) m.slowT -= dt; if (m.madT > 0) { m.madT -= dt; if (m.madT <= 0) m.mad = null; } if (m.cd > 0) m.cd -= dt;
    let tx = m.tx, tz = m.tz, sp = 1.5; const h = m.mad !== null && m.mad !== undefined ? this.heroes[m.mad] : null; if (h && h.dead <= 0 && h.invis <= 0 && !h.run && hypot(m.x - m.hx, m.z - m.hz) < 7) { tx = h.x; tz = h.z; sp = 3.3; } else if (hypot(tx - m.x, tz - m.z) < .3 || m.stuck > 1) { m.stuck = 0; if ((m.wait -= dt) <= 0) { m.wait = .8 + this._r() * 2; const a = this._r() * TAU, d = this._r() * 2.2; m.tx = m.hx + sin(a) * d; m.tz = m.hz + cos(a) * d; } sp = 0; }
    const dx = tx - m.x, dz = tz - m.z, d = hypot(dx, dz); if (h && sp > 2 && d < m.r + h.r + .25) { sp = 0; if (m.cd <= 0) { m.cd = 1.1; this.ev('bite', { i: m.id }); this.hurt(h, 22, null); } } if (sp > 0 && d > .1) { if (m.slowT > 0) sp *= 1 - m.slow; const x = m.x, z = m.z; this.move(m, dx / d * sp * dt, dz / d * sp * dt, m.r); if (hypot(m.x - x, m.z - z) < sp * dt * .3) m.stuck = (m.stuck || 0) + dt; m.yaw = wrap(m.yaw + wrap(atan2(dx, dz) - m.yaw) * min(1, 8 * dt)); m.hop += dt * (sp > 2 ? 3.2 : 1.9); }
  }
  stepGold(m, dt, frozen) {
    m.life -= dt; if (m.life <= 0) { this.ev('goldgone', { x: m.x, z: m.z }); this.gold = null; this.goldT = 22; return; } if (frozen(m, -1)) return; if (m.slowT > 0) m.slowT -= dt;
    m.think = (m.think || 0) - dt; if (m.think <= 0) { m.think = .25; let best = null, bs = -1e9; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, d = 3.2, x = m.x + sin(a) * d, z = m.z + cos(a) * d; if (!this.walk(m.x, m.z, x, z, m.r)) continue; let s = this._r() * .8 - abs(wrap(a - m.yaw)) * .5; for (const h of this.heroes) if (h.dead <= 0) { const q = hypot(h.x - x, h.z - z); if (q < 9) s -= (9 - q) * 1.1; } s -= hypot(x, z) * .02; if (s > bs) { bs = s; best = [x, z]; } } if (best) { m.tx = best[0]; m.tz = best[1]; } }
    const near = this.minHero(m), sp = (near < 7 ? 4.4 : 2) * (m.slowT > 0 ? 1 - m.slow : 1), dx = m.tx - m.x, dz = m.tz - m.z, d = hypot(dx, dz); if (d > .15) { this.move(m, dx / d * sp * dt, dz / d * sp * dt, m.r); m.yaw = wrap(m.yaw + wrap(atan2(dx, dz) - m.yaw) * min(1, 10 * dt)); m.hop += dt * (near < 7 ? 3.6 : 2); }
  }

  // ---------- soldiers, towers and the two Hearts
  open(t) { return t.tier === 0 || (t.tier === 1 ? !this.towers.some(q => q.alive && q.team === t.team && q.tier === 0 && q.lane === t.lane) : this.towers.some(q => !q.alive && q.team === t.team && q.tier === 1)); }
  hurtTroop(t, dmg, src) {
    if (t.hp <= 0) return; dmg = round(dmg); t.hp -= dmg; if (src) this.ev('trhurt', { i: t.id, amt: dmg, x: t.x, z: t.z, src: src.id }); if (t.hp > 0) return; this.ev('trdie', { i: t.id, x: t.x, z: t.z, by: src ? src.id : -1 }); if (src) src.creeps++; for (const h of this.heroes) { const n = (h === src ? XP.soldier : 0) + (h.team !== t.team && h.dead <= 0 && dist(h, t) < SIEGE.near ? XP.near : 0); if (n) this.gain(h, n); }
  }
  /** Does this tower strike as far as o? */
  ringed(t, o) { return dist(o, t) < SIEGE.range + o.r; }
  /** Remember whose rings he stood in when he attacked or used something: what is on its way still counts after a step back. */
  enter(h) { if (this.towers.length) h.into = { t: this.t, L: this.towers.filter(t => t.alive && this.ringed(t, h)).map(t => t.id) }; }
  /** Only somebody the tower can strike back at may hurt it. */
  faces(h, t) { return h.dead <= 0 && this.ringed(t, h) || !!h.into && h.into.t > this.t - 3 && h.into.L.includes(t.id); }
  hurtTower(t, dmg, src) {
    if (!t.alive || this.over) return; if (!this.open(t)) { if (!(t.no > this.t)) { t.no = this.t + 1.2; this.ev('shut', { i: t.id, id: src ? src.id : -1 }); } return; }
    if (src && !this.faces(src, t)) { if (!(src.told > this.t)) { src.told = this.t + 6; this.ev('shut', { i: t.id, id: src.id, far: 1 }); } return; } t.hp -= dmg; t.sore = this.t; this.ev('twhurt', { i: t.id, amt: round(dmg), src: src ? src.id : -1 }); if (src) src.aggr = 1; if (t.hp > 0) return;
    t.hp = 0; t.alive = false; this.ev('twdown', { i: t.id, x: t.x, z: t.z, team: t.team, tier: t.tier, by: src ? src.id : -1 }); for (const h of this.heroes) if (h.team !== t.team) this.gain(h, XP.tower); if (t.tier === 2) this.finish(1 - t.team);
  }
  bolt(from, to, k, dmg, v) { const T = max(.08, hypot(to.x - from.x, to.z - from.z) / v); this.bolts.push({ t: T, k, to, dmg, team: from.team }); return T; }
  stepSiege(dt, frozen) {
    if ((this.waveT -= dt) <= 0) { this.waveT = SIEGE.every; this.waves++; this.ev('wave', { n: this.waves }); const up = 1 + SIEGE.grow * this.t / 60; for (const team of [0, 1]) for (const lane of [0, 1]) for (let i = 0; i < SIEGE.melee + SIEGE.ranged; i++) { const bow = i >= SIEGE.melee, B = bow ? SIEGE.bow : SIEGE.foot, R = this.M.roads[team][lane], d = (i - 1.5) * .9; this.troops.push({ id: this.uid++, team, lane, bow, x: R[0][0] + d, z: R[0][1] + (bow ? 1.2 * Math.sign(R[0][1]) : 0), vx: 0, vz: 0, yaw: 0, hp: B.hp * up, max: B.hp * up, dmg: B.dmg * up, r: B.r, wp: 1, cd: this._r(), look: this._r() * .25, on: null, hop: this._r(), slow: 0, slowT: 0, n: 0 }); } }
    for (const h of this.heroes) if (h.dead <= 0) for (const t of [0, 1]) if (dist(h, this.home[t]) < 5) { if (h.team === t) { if (h.hp < h.max) h.hp = min(h.max, h.hp + h.max * .16 * dt); } else if (h.guard <= 0 && !(h.homeT > this.t)) { h.homeT = this.t + .5; this.hurt(h, 90, null); } }
    const L = this.troops; for (const t of L) if (t.hp > 0) this.stepTroop(t, dt, frozen);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z; if (abs(dx) > .9 || abs(dz) > .9) continue; const d = hypot(dx, dz) || .01, q = a.r + b.r; if (d < q) { const k = (q - d) * .5; a.x -= dx / d * k; a.z -= dz / d * k; b.x += dx / d * k; b.z += dz / d * k; } }
    for (const t of this.towers) if (t.alive) this.stepTower(t, dt);
    for (const b of this.bolts) { b.t -= dt; if (b.t > 0) continue; b.gone = true; const o = b.to; if (b.k === 'hero') { if (o.dead <= 0) this.hurt(o, b.dmg * (o.b.atk.melee ? 1 - SIEGE.close : 1), null); } else if (b.k === 'troop') this.hurtTroop(o, b.dmg, null); else if (b.k === 'decoy') { if (!o.gone) this.hitDecoy(o, b.dmg); } else this.hurtTower(o, b.dmg, null); }
    this.bolts = this.bolts.filter(b => !b.gone); this.troops = L.filter(t => t.hp > 0);
  }
  stepTroop(t, dt, frozen) {
    if (frozen(t, t.team)) return; const B = t.bow ? SIEGE.bow : SIEGE.foot; if (t.slowT > 0) t.slowT -= dt; if (t.cd > 0) t.cd -= dt; const R = this.M.roads[t.team][t.lane], gone = (o, k) => k === 'hero' ? o.dead > 0 || !this.target(o) || this.hid(o) : k === 'tower' ? !o.alive : k === 'decoy' ? o.gone : o.hp <= 0;
    if ((t.look -= dt) <= 0 || t.on && gone(t.on.o, t.on.k)) { t.look = .3; let b = null, bd = 6; const see = (o, k, w) => { const d = dist(o, t) - o.r + w; if (d < bd) { bd = d; b = { o, k }; } }; for (const o of this.troops) if (o.team !== t.team && o.hp > 0) see(o, 'troop', 0); for (const o of this.heroes) if (o.team !== t.team && this.target(o) && this.sees(t, o)) see(o, 'hero', o.aggr > 0 ? .5 : 2); for (const o of this.decoys) if (!o.gone && this.heroes[o.owner].team !== t.team) see(o, 'decoy', 1); for (const o of this.towers) if (o.alive && o.team !== t.team && this.open(o)) see(o, 'tower', 1); t.on = b; }
    let tx, tz, go = true; if (t.on) { const o = t.on.o, d = dist(o, t) - o.r - t.r; tx = o.x; tz = o.z; if (d < B.reach - .3) { go = false; t.yaw = wrap(t.yaw + wrap(atan2(tx - t.x, tz - t.z) - t.yaw) * min(1, 10 * dt)); if (t.cd <= 0) { t.cd = B.cd; const dmg = t.dmg * (t.on.k === 'tower' ? 1.25 : 1), T = this.bolt(t, o, t.on.k, dmg, t.bow ? 14 : 40); this.ev('trhit', { i: t.id, k: t.on.k, o: o.id, d: T, bow: t.bow ? 1 : 0 }); } } }
    else { while (t.wp < R.length - 1 && hypot(R[t.wp][0] - t.x, R[t.wp][1] - t.z) < 1.6) t.wp++; [tx, tz] = R[t.wp]; tz += (t.id % 3 - 1) * .7; }
    if (go) { const dx = tx - t.x, dz = tz - t.z, d = hypot(dx, dz) || 1, sp = B.sp * (t.slowT > 0 ? 1 - t.slow : 1), x = t.x, z = t.z; if (d > .1) this.move(t, dx / d * sp * dt, dz / d * sp * dt, t.r); t.vx = (t.x - x) / dt; t.vz = (t.z - z) / dt; t.yaw = wrap(t.yaw + wrap(atan2(dx, dz) - t.yaw) * min(1, 8 * dt)); t.hop += dt * 2.2; } else t.vx = t.vz = 0;
  }
  stepTower(t, dt) {
    if (t.hp < t.max && this.t - t.sore > SIEGE.heal.after && !this.troops.some(q => q.team !== t.team && q.hp > 0 && this.ringed(t, q))) t.hp = min(t.max, t.hp + t.max * SIEGE.heal.rate * dt);
    t.cd -= dt; const R = SIEGE.range, ok = o => o && this.ringed(t, o), hero = o => o.team !== t.team && this.target(o) && this.sees(t, o) && ok(o); if (t.cd > 0) return;
    // whoever attacks our heroes here comes first, then soldiers, then any hero
    let b = null; for (const o of this.heroes) if (hero(o) && o.aggr > 0 && this.heroes.some(q => q.team === t.team && q.dead <= 0 && q.by === o.id && q.byT > 6 && dist(q, t) < R + 3)) { b = { o, k: 'hero' }; break; }
    if (!b && t.on && t.on.k !== 'hero' && !(t.on.o.hp <= 0 || t.on.o.gone) && ok(t.on.o)) b = t.on; if (!b) { let bd = 1e9; for (const o of this.troops) if (o.team !== t.team && o.hp > 0 && ok(o) && dist(o, t) < bd) { bd = dist(o, t); b = { o, k: 'troop' }; } } if (!b) for (const o of this.decoys) if (!o.gone && this.heroes[o.owner].team !== t.team && ok(o)) { b = { o, k: 'decoy' }; break; } if (!b) { let bd = 1e9; for (const o of this.heroes) if (hero(o) && dist(o, t) < bd) { bd = dist(o, t); b = { o, k: 'hero' }; } }
    if (!b) { t.on = null; t.n = 0; t.cd = .1; return; } t.n = t.on && t.on.o === b.o ? t.n + 1 : 0; t.on = b; t.cd = SIEGE.cd; const up = 1 + SIEGE.grow * .5 * this.t / 60, T = this.bolt(t, b.o, b.k, (b.k === 'hero' ? SIEGE.dmg * (1 + SIEGE.ramp * min(4, t.n)) : SIEGE.foot2) * up, 17); this.ev('twshoot', { i: t.id, k: b.k, o: b.o.id, d: T });
  }
}
