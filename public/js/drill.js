// The practice arena: who stands there and what the opponents do. Only the rules of practice; the panel is in drillui.js.
// It runs inside a room (room.js), so friends who know the code practise together and everybody sees the same.
// Anybody can take over any hero that nobody plays ('be' in room.js). So a place says nothing about who stands there: whoever is
// moved by a person is "you" in the panel, and everybody else is an opponent and does what the panel says to his nearest enemy.
import { HEROES, ORDER, SKILLS, NAME, ITEM, LEVELS } from './rules.js';
import { Orders } from './orders.js';
export const PEOPLE = 4, FOES = 3; // places: the lower side of the garden, where people begin, and the upper side
/** What an opponent can be told to do. */
export const DOES = ['stand', 'walk', 'circle', 'away', 'attack', 'q', 'e', 'r', 'skills', 'dodge', 'fight', 'replay'];
/** Where they stand at the start of a round: across from each other at a slant, so that whoever I play, neither the panel on the right nor the skills at the bottom cover the others. */
const SPOT = [[[-2, 1.7], [-5, 1.7], [-5, -1.3], [-2, 4.7]], [[2, -1.7], [2, -4.5], [-1, -4.5]]];
const OUT = 1e9, ESCAPE = { gnomon: 'q', tatters: 'e', flick: 'q', rollo: 'r', digby: 'e' }; // everybody else gets a shove staff to dodge with
const REC = 20 * 60; // the longest recording, in ticks
export class Drill {
  constructor() { this.s = { foes: ['gnomon'], n: 1, do: 'stand', lvl: [6, 6], cool: true, life: [true, true], give: [null, null], rec: 0 }; this.tape = []; this.from = 0; /* the side on which it was recorded */ this.play = -1; }
  /** Is this hero moved by a person? The room knows. */
  men = () => false;
  /** Everybody in the arena: places for people first, then the opponents. */
  cast(people) { const L = people.slice(0, PEOPLE).map(p => ({ key: p.key, name: p.name, team: 0 })); while (L.length < PEOPLE) L.push({ key: 'gnomon', name: '', team: 0 }); for (let i = 0; i < FOES; i++) L.push({ key: this.key(i), name: NAME[this.key(i)], team: 1 }); return L; }
  key(i) { return this.s.foes[i] || this.s.foes[0]; }
  begin(sim, bots) {
    this.S = sim; this.bots = bots; this.ord = sim.heroes.map(h => new Orders(sim, h.id, (q, x, z) => bots.route(q, x, z))); sim.spill = () => {}; sim.goldT = 1e9; sim.gain = () => {}; const kill = sim.kill.bind(sim); sim.kill = h => { if (this.s.life[this.role(h)]) { h.hp = h.max; sim.ev('refill', { id: h.id }); } else kill(h); };
    sim.heroes.forEach((h, i) => { h.dead = OUT; h.lvl = this.s.lvl[this.role(h)]; h.bot = !!this.role(h); }); for (let i = 0; i < this.s.n; i++) this.enter(sim.heroes[PEOPLE + i]);
  }
  ev(t, o) { this.S.early.push({ t, ...o }); } // between two ticks, so it has to wait for the next one
  side(h) { return h.id < PEOPLE ? 0 : 1; } // where his place is
  role(h) { return this.men(h.id) ? 0 : 1; } // 0: a person moves him, 1: he does what the panel says
  here() { return this.S.heroes.filter(h => h.dead < 900); }
  /** Whom does the panel of h call his opponents? Those on the other team whom nobody plays; if there are none, all whom nobody plays. */
  rivals(h) { const L = this.here().filter(q => q !== h && this.role(q)), E = L.filter(q => q.team !== h.team); return E.length ? E : L; }
  /** Nobody gives him orders any more, or somebody new does. What he has already begun, he finishes. */
  free(h) { this.ord[h.id].clear(); h.line = []; h.ai = {}; }
  enter(h) { h.dead = 0; h.lvl = this.s.lvl[this.role(h)]; h.max = this.S.full(h); h.hp = h.max; this.put(h); this.ev('spawn', { id: h.id }); }
  exit(h) { h.dead = OUT; h.act = h.dash = h.pull = h.run = null; h.hp = 0; }
  /** From now on the person who moved a moves b. Everybody stays where and what he is. */
  hand(a, b) { const s = this.s; if (s.rec === a.id + 1) this.cut(); this.free(a); this.free(b); s.lvl = [b.lvl, a.lvl]; if (a.team !== b.team) s.foes = [a.key]; }
  /** The person who moved him has left the room. He goes, too, unless somebody would then have nobody to practise against. */
  gone(h) { if (this.s.rec === h.id + 1) this.cut(); const L = this.here().filter(q => q !== h); if (L.some(q => !this.role(q) && !L.some(o => o.team !== q.team))) this.free(h); else this.exit(h); }
  /** The recording ends here. */
  cut() { this.s.rec = 0; this.s.tape = this.tape.length; }
  /** Its place at the start of a round. */
  put(h) { const s = this.side(h); [h.x, h.z] = SPOT[s][s ? h.id - PEOPLE : h.id]; h.yaw = Math.atan2(-h.x, -h.z); h.vx = h.vz = 0; h.guard = 0; h.act = h.dash = h.pull = h.run = null; h.line = []; h.stun = h.root = h.slowT = h.sleep = h.burnT = h.invis = h.froz = 0; h.hp = h.max; this.ord[h.id].clear(); }
  reset() { const S = this.S; S.shots = []; S.zones = []; S.lobs = []; S.ice = []; S.decoys = []; for (const h of S.heroes) if (h.dead < 900) { for (const k in h.cd) h.cd[k] = 0; for (const q of ['haste', 'giant', 'winter', 'bub', 'fury', 'phase', 'shell', 'spin', 'canopy', 'shield', 'untouch']) h[q] = 0; h.max = S.full(h); this.put(h); this.ev('spawn', { id: h.id }); } if (this.play >= 0) this.play = 0; }

  /** A press on the panel. h: the hero of whoever pressed it. Returns what everybody has to hear about: 'cast' when heroes changed. */
  tell(h, c, v) {
    const S = this.S, s = this.s, idle = () => this.here().filter(q => this.role(q));
    if (c === 'me' && ORDER.includes(v)) { S.recast(h, v); h.opening = null; this.ord[h.id].clear(); return 'cast'; }
    if (c === 'foe' && ORDER.includes(v)) { s.foes = [v]; for (const f of this.rivals(h)) { S.recast(f, v); f.name = NAME[v]; f.opening = null; this.ord[f.id].clear(); f.dead = 0; } return 'cast'; }
    if (c === 'n' && v >= 1 && v <= FOES) { // that many against me, and nobody else whom nobody plays
      s.n = v | 0; const E = this.here().filter(q => this.role(q) && q.team !== h.team), key = E[0]?.key || s.foes[0], lvl = E[0]?.lvl || s.lvl[1]; s.lvl[1] = lvl; for (const q of idle()) if (E.indexOf(q) < 0 || E.indexOf(q) >= s.n) this.exit(q);
      for (const f of S.heroes) { if (this.here().filter(q => this.role(q) && q.team !== h.team).length >= s.n) break; if (f.dead < 900 || this.side(f) === this.side(h)) continue; f.team = 1 - h.team; if (f.key !== key) S.recast(f, key); f.name = NAME[key]; f.bot = true; f.item = null; this.free(f); this.enter(f); } return 'cast';
    }
    if (c === 'do' && DOES.includes(v)) { if (v === 'replay' && !this.tape.length) return; s.do = v; this.play = v === 'replay' ? 0 : -1; for (const f of idle()) { this.free(f); f.item = null; } if (v === 'replay') this.reset(); return 'state'; }
    if ((c === 'lvl0' || c === 'lvl1') && v >= 1 && v <= LEVELS.length) { const k = +c[3]; s.lvl[k] = v | 0; for (const q of S.heroes) if (this.role(q) === k) { q.lvl = v | 0; q.max = S.full(q); if (q.dead < 900) q.hp = q.max; } return 'state'; }
    if (c === 'cool') { s.cool = !!v; return 'state'; } if (c === 'life0' || c === 'life1') { s.life[+c[4]] = !!v; return 'state'; }
    if (c === 'item' && ITEM[v]) { h.item = v; s.give[0] = v; this.ev('got', { id: h.id, item: v }); return 'state'; } if (c === 'foeitem') { s.give[1] = ITEM[v] ? v : null; for (const f of idle()) f.item = s.give[1]; return 'state'; }
    if (c === 'reset') { this.reset(); return 'state'; } if (c === 'gold') { if (!S.gold) { S.gold = { ...S._mob({ x: h.x + 4, z: h.z + 3 }, 0), gold: true, hp: 300, max: 300, r: .5, life: 38 }; S.push(S.gold, .5); this.ev('gold', { x: S.gold.x, z: S.gold.z }); } return; } if (c === 'chest') { S.drop(h.x + 2, h.z + 1.5, 'bomb'); return; }
    if (c === 'side') { h.team = h.team ? 0 : 1; this.ord[h.id].clear(); return 'cast'; }
    if (c === 'rec') { if (s.rec && s.rec === h.id + 1) { this.cut(); if (this.tape.length > 20) return this.tell(h, 'do', 'replay'); return 'state'; } if (s.do === 'replay') this.tell(h, 'do', 'stand'); this.reset(); this.tape = []; this.from = this.side(h); s.rec = h.id + 1; s.tape = 0; return 'state'; }
  }
  /** Before every tick. */
  tick(dt) {
    const S = this.S, s = this.s; for (const h of S.heroes) { if (h.dead > 900) continue; const k = this.role(h); if (s.cool && !h.act) for (const q of 'qer') h.cd[q] = Math.min(h.cd[q], .05); if (s.life[k] && h.quiet > 2.5 && h.hp < h.max) { h.hp = h.max; this.ev('refill', { id: h.id }); } if (!h.item && s.give[k] && !(k && s.do === 'dodge')) { h.wantT = (h.wantT || 0) + dt; if (h.wantT > 1) { h.wantT = 0; h.item = s.give[k]; } } }
    if (this.play >= 0) { this.play++; if (this.play > this.tape.length + 70) this.reset(); }
  }
  /** Somebody is recording: keep what his hands do, seen from where he stands. */
  heard(h, v) {
    if (this.s.rec !== h.id + 1) return; if (this.tape.length >= REC) { this.tell(h, 'rec'); return 'state'; } const near = v.ax !== undefined && this.S.heroes.some(q => q.team !== h.team && q.dead <= 0 && Math.hypot(v.ax - q.x, v.az - q.z) < 1.8); let cmd = v.cmd || null; if (cmd && (cmd[0] === 'w' || cmd[0] === 'c')) cmd = [cmd[0], cmd[1] - h.x, cmd[2] - h.z];
    this.tape.push({ mx: v.mx, mz: v.mz, q: v.q, e: v.e, r: v.r, item: v.item, hit: v.hit, tg: !!v.tg, cmd, at: near, dx: (v.ax ?? h.x) - h.x, dz: (v.az ?? h.z) - h.z }); if (v.item && h.item) this.lent = h.item;
  }
  /** What a hero whom nobody plays does this tick, to the nearest of the other team. */
  think(h, dt) {
    const S = this.S, s = this.s; if (h.dead > 0) return {}; let o = null, bd = 1e9; for (const q of S.heroes) if (q.team !== h.team && q.dead <= 0) { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < bd) { bd = d; o = q; } } if (!o) return {}; const O = this.ord[h.id], a = h.ai, ref = { k: 'hero', id: o.id }, t = S.t, face = { look: { x: o.x, z: o.z }, ax: o.x, az: o.z };
    const step = (x, z) => { const d = Math.hypot(x - h.x, z - h.z); if (d < .25) return face; const n = this.bots.route(h, x, z), q = Math.hypot(n[0] - h.x, n[1] - h.z) || 1; h.ai.pt = (h.ai.pt || 0) - dt; return { mx: (n[0] - h.x) / q, mz: (n[1] - h.z) / q, ax: o.x, az: o.z }; };
    const use = k => { const K = SKILLS[h.key][k], R = K.reach || K.range || K.r || 6; if (h.cd[k] > .06 || h.act || (a.rest = (a.rest || 0) - dt) > 0) return face; if (K.type !== 'unit' && K.type !== 'dir' && bd > R * .85 && !(K.type === 'self' && !K.r)) return step(o.x, o.z); a.rest = 1.1; a.turn = (a.turn || 0) + 1; return O.read(h, { [k]: true, ax: o.x, az: o.z, tg: ref }, dt); };
    if (h.run) return { ax: o.x, az: o.z }; if (O.spell) return O.read(h, { ax: o.x, az: o.z }, dt);
    switch (s.do) {
      case 'walk': return { mx: (t / 1.6 | 0) % 2 ? 1 : -1, mz: 0, ax: o.x, az: o.z };
      case 'circle': { const q = Math.atan2(h.x - o.x, h.z - o.z) + .5, R = Math.min(5.5, Math.max(4, bd)); return step(o.x + Math.sin(q) * R, o.z + Math.cos(q) * R); }
      case 'away': { if (bd > 10) return face; let b = null, bs = -1e9; if ((a.look = (a.look || 0) - dt) <= 0 || !a.to) { a.look = .35; for (let i = 0; i < 16; i++) { const q = i * .3927, x = h.x + Math.sin(q) * 4, z = h.z + Math.cos(q) * 4; if (!S.walk(h.x, h.z, x, z, h.r)) continue; const w = Math.hypot(x - o.x, z - o.z) - Math.hypot(x, z) * .22; if (w > bs) { bs = w; b = { x, z }; } } a.to = b; } return a.to ? step(a.to.x, a.to.z) : face; }
      case 'attack': if (!O.foe || O.foe.id !== o.id) O.attack(ref); return O.read(h, { ax: o.x, az: o.z }, dt);
      case 'q': case 'e': case 'r': return use(s.do);
      case 'skills': return use('qer'[(a.turn || 0) % 3]);
      case 'dodge': { const k = ESCAPE[h.key], hot = S.shots.some(q => q.to && q.to.k === 'hero' && q.to.id === h.id && Math.hypot(q.x - h.x, q.z - h.z) < 6) || S.heroes.some(q => q.act && !q.act.done && q.act.tg && q.act.tg.id === h.id && q.b.atk.melee); if (!k && !h.item) h.item = 'shove'; if (hot && !h.act && !h.buf && (!k || h.cd[k] <= .06)) { let at = null, far = -1; for (let i = 0; i < 12; i++) { const x = h.x + Math.sin(i * .5236) * 7, z = h.z + Math.cos(i * .5236) * 7, w = Math.min(9, Math.hypot(x - o.x, z - o.z)) - Math.hypot(x, z) * .1; if (w > far && S.free(x, z, h.r)) { far = w; at = { ax: x, az: z }; } } at ||= { ax: 0, az: 0 }; if (k === 'e' && h.key === 'tatters') at = { ax: h.x * 2 - at.ax, az: h.z * 2 - at.az }; /* he leaps backwards */ return k ? { [k]: true, ...at } : { item: true, ...at }; } return bd > 9 ? step(o.x, o.z) : face; }
      case 'fight': h.skill = .95; return this.bots.think(h, dt);
      case 'replay': { const f = this.tape[this.play]; if (!f) return face; const m = this.side(h) === this.from ? 1 : -1 /* turned round if he stands on the other side */, v = { mx: m * (f.mx || 0), mz: m * (f.mz || 0), q: f.q, e: f.e, r: f.r, hit: f.hit, item: f.item, tg: f.tg ? ref : null, ax: f.at ? o.x : h.x + m * f.dx, az: f.at ? o.z : h.z + m * f.dz }; if (f.item && !h.item) h.item = this.lent; if (f.cmd) v.cmd = f.cmd[0] === 'a' && f.cmd[1] === 'hero' ? ['a', 'hero', o.id, f.cmd[3]] : f.cmd[0] === 'w' || f.cmd[0] === 'c' ? [f.cmd[0], h.x + m * f.cmd[1], h.z + m * f.cmd[2]] : f.cmd[0] === 'x' ? f.cmd : null; return O.read(h, v, dt); }
    } return face;
  }
}
