/** One room: ten seats, the host's settings, and the running match. Knows nothing about how players are connected.
 *  The match is the same Sim the browser uses for solo games; here it is the only truth. */
import { Sim, ORDER, MODES } from '../public/js/sim.js';
import { NAME, cast } from '../public/js/rules.js';
import { Bots } from '../public/js/bots.js';
import { Orders } from '../public/js/orders.js';
import { Packer, readIn, meOut, VER, TICK, SNAP, EDGES } from '../public/js/wire.js';
const SEATS = 10, GRACE = { lobby: 10000, match: 45000 }, AWAY = 8; // seconds without a sign of life before a computer minds the hero
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Player';
export class RoomCore {
  /** @param io {onEmpty()} */
  constructor(code, io) { this.code = code; this.io = io; this.seats = Array(SEATS).fill(null); this.host = 0; this.set = { level: 'normal', mode: 'ffa', size: 3, wipes: 1 }; this.sim = null; this.tmr = null; this.care = setInterval(() => this.sweep(), 2000); this.dead = false; }
  get people() { return this.seats.filter(Boolean); }
  put(s, m) { if (s.c) s.c.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  all(m) { const t = JSON.stringify(m); for (const s of this.people) this.put(s, t); }
  changed() { this.all({ t: 'room', code: this.code, host: this.host, set: this.set, busy: !!this.sim, seats: this.seats.map((s) => s && { name: s.name, on: !!s.c, hero: s.hero, team: s.team, play: s.h !== null }) }); }
  bye(c, why) { c.send(JSON.stringify({ t: 'bye', why })); c.close(); return false; }
  freeHero(want, but) { const used = this.people.filter((s) => s !== but).map((s) => s.hero); return ORDER.includes(want) && !used.includes(want) ? want : ORDER.find((k) => !used.includes(k)); }
  side(t, but) { return this.people.filter((s) => s !== but && s.team === t).length; }

  join(c, q) {
    if (q.v !== VER) return this.bye(c, 'version'); const pid = String(q.pid ?? ''); if (!/^[0-9a-f]{32}$/.test(pid)) return this.bye(c, 'bad');
    let k = this.seats.findIndex((s) => s && s.pid === pid);
    if (k >= 0) { const s = this.seats[k], old = s.c; s.c = c; s.name = clean(q.name); if (old && old !== c) old.close(); }
    else {
      if (q.create ? this.people.length : !this.people.length) { const r = this.bye(c, q.create ? 'taken' : 'none'); this.sweep(); return r; }
      k = this.seats.findIndex((s) => !s); if (k < 0) k = this.seats.findIndex((s) => !s.c && s.h === null); if (k < 0) return this.bye(c, 'full'); this.seats[k] = null;
      this.seats[k] = { pid, name: clean(q.name), c, off: 0, hero: this.freeHero(q.hero), team: this.side(0) <= this.side(1) ? 0 : 1, h: null, q: [], ack: 0, last: {}, starve: 0, debt: 0 }; if (this.people.length === 1) this.host = k; this.fit();
    }
    const s = this.seats[k]; s.off = 0; s.q = []; s.ack = 0; s.debt = 0; s.starve = 0; s.last = {}; this.put(s, { t: 'you', seat: k }); if (this.sim && !this.sim.over && s.h === null) this.takeOver(s); this.changed(); if (this.sim && s.h !== null) { this.who(); this.put(s, this.full(s)); } return true;
  }
  /** Teams must be big enough for everybody here, and nobody may sit in a side that is full. */
  fit() { const n = this.people.length, L = MODES.team.sizes; if (this.set.size * 2 < n) this.set.size = L.find((v) => v * 2 >= n) ?? L.at(-1); for (const t of [0, 1]) while (this.side(t) > this.set.size) this.people.findLast((s) => s.team === t).team = 1 - t; }
  /** Someone comes in while a match is running: they get a hero that a computer was playing, on the side with fewer people. */
  takeOver(s) {
    const mine = (i) => this.people.some((q) => q.h === i), L = this.sim.heroes, on = (t) => L.filter((h) => h.team === t && mine(h.id)).length, w = (h) => (h.key === s.hero ? 0 : 1) + (this.sim.team ? on(h.team) * 10 : 0), h = L.filter((q) => !mine(q.id)).sort((a, b) => w(a) - w(b))[0]; if (!h) return;
    const other = this.people.find((q) => q !== s && q.hero === h.key); if (other) other.hero = s.hero; s.hero = h.key; s.h = h.id; this.mind(s); if (this.sim.team) s.team = h.team; this.name(h.id);
  }
  /** This player's standing orders, carried out here, where everybody is where they really are. */
  mind(s) { s.ord = new Orders(this.sim, s.h, (h, x, z) => this.bots.route(h, x, z)); }
  name(i) { const s = this.people.find((q) => q.h === i), h = this.sim.heroes[i]; h.name = s ? s.name : NAME[h.key]; h.bot = !s; }
  who() { this.all({ t: 'who', w: this.roster() }); }
  roster() { return this.sim.heroes.map((h) => ({ key: h.key, name: h.name, bot: !!h.bot, team: h.team })); }
  full(s) { return { t: 'full', me: s.h, w: this.roster(), b: this.pack.full(), my: meOut(this.sim.heroes[s.h], s.ord) }; }

  leave(c) { const s = this.people.find((q) => q.c === c); if (!s) return; s.c = null; s.off = Date.now(); s.q = []; this.hosts(); this.changed(); }
  hosts() { if (!this.seats[this.host]?.c) { const k = this.seats.findIndex((s) => s?.c); if (k >= 0) this.host = k; } }
  quit(k) { const s = this.seats[k]; if (!s) return; const c = s.c, h = s.h; s.c = null; this.seats[k] = null; c?.close(); if (this.sim && h !== null) { this.name(h); this.who(); } this.hosts(); this.changed(); if (!this.people.length) this.end(); }
  sweep() { const now = Date.now(); this.seats.forEach((s, k) => { if (s && !s.c && now - s.off > (this.sim && s.h !== null ? GRACE.match : GRACE.lobby)) this.quit(k); }); if (!this.people.length) this.end(); }
  end() { if (this.dead) return; this.dead = true; clearInterval(this.care); this.stop(); this.io.onEmpty(); }

  message(c, text) {
    const k = this.seats.findIndex((s) => s && s.c === c); if (k < 0 || typeof text !== 'string' || text.length > 1500) return; let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return; const s = this.seats[k];
    if (m.t === 'i') { if (this.sim && s.h !== null && Array.isArray(m.u) && Number.isInteger(m.n)) m.u.slice(0, 40).forEach((a, i) => { const n = m.n + i; if (n > (s.q.length ? s.q[s.q.length - 1].n : s.ack)) s.q.push({ n, u: readIn(a) }); }); return; }
    if (m.t === 'ping') return this.put(s, { t: 'pong', at: m.at }); if (m.t === 'quit') return this.quit(k);
    if (m.t === 'hero') { if (!this.sim && ORDER.includes(m.k) && !this.people.some((q) => q !== s && q.hero === m.k)) s.hero = m.k; this.changed(); return; }
    if (m.t === 'side') { const o = m.seat === undefined ? s : k === this.host ? this.seats[m.seat] : null; if (o && !this.sim && (m.v === 0 || m.v === 1) && this.side(m.v, o) < this.set.size) o.team = m.v; this.changed(); return; }
    if (k !== this.host) return;
    if (m.t === 'set' && !this.sim) { const S = this.set; if (['none', 'easy', 'normal', 'hard'].includes(m.level)) S.level = m.level; if (Object.hasOwn(MODES, m.mode)) S.mode = m.mode; if (MODES.team.sizes.includes(m.size)) S.size = m.size; if ([1, 2, 3].includes(m.wipes)) S.wipes = m.wipes; this.fit(); this.changed(); }
    else if (m.t === 'kick' && m.seat !== k && this.seats[m.seat]) { const o = this.seats[m.seat]; if (o.c) o.c.send(JSON.stringify({ t: 'bye', why: 'kicked' })); this.quit(m.seat); }
    else if (m.t === 'start' && !this.sim) this.start();
  }
  start() {
    const S = this.set, on = this.people.filter((s) => s.c), bots = S.level !== 'none', team = !!MODES[S.mode].team; if (!on.length || !bots && (on.length < 2 || team && new Set(on.map((s) => s.team)).size < 2)) return;
    const heroes = cast(S, on.map((s) => ({ key: s.hero, name: s.name, team: s.team }))); this.people.forEach((s) => { s.h = null; }); on.forEach((s, i) => { s.h = i; s.q = []; s.ack = 0; s.debt = s.starve = 0; s.last = {}; });
    this.sim = new Sim({ seed: Math.random() * 1e9 | 0, mode: S.mode, wipes: S.wipes, goal: S.mode === 'ffa' ? heroes.length < 4 ? 7 : 12 : 0, heroes });
    this.bots = new Bots(this.sim); for (const s of on) this.mind(s); this.pack = new Packer(this.sim); this.evs = []; this.n = 0; this.last = Date.now(); this.acc = 0; this.after = 0; this.changed(); for (const s of on) this.put(s, this.full(s)); this.tmr = setInterval(() => this.step(), 1000 * TICK * SNAP);
  }
  stop() { clearInterval(this.tmr); this.tmr = null; this.sim = null; for (const s of this.people) s.h = null; }
  /** The next tick of a player's hands. Late packets are bridged with the last known input and then skipped, so nobody moves twice. */
  hands(s) {
    const q = s.q; while (q.length > 1 && (s.debt > 0 || q.length > 15)) { const o = q.shift().u, u = q[0].u; if (s.debt > 0) s.debt--; for (const k of EDGES) if (o[k]) { u[k] = true; if (!u.tg && k !== 'use') { u.tg = o.tg; u.ax = o.ax; u.az = o.az; } } if (o.cmd && !u.cmd) u.cmd = o.cmd; } // a skipped tick never loses a press or an order
    if (q.length) { if (s.debt > 0) s.debt--; const o = q.shift(); s.ack = o.n; s.last = o.u; s.starve = 0; return o.u; }
    s.starve++; if (s.starve > 20) { s.debt = 0; return {}; } s.debt = Math.min(12, s.debt + 1); const u = { ...s.last, cmd: null, tg: null }; for (const k of EDGES) u[k] = false; return u; // orders stand while the line is silent
  }
  step() {
    const now = Date.now(); this.acc = Math.min(.4, this.acc + (now - this.last) / 1000); this.last = now; const S = this.sim, by = new Map(this.people.filter((s) => s.h !== null).map((s) => [s.h, s]));
    while (this.acc >= TICK) {
      this.acc -= TICK; const u = S.heroes.map((h) => { const s = by.get(h.id); if (!s) return this.bots.think(h, TICK); const m = this.hands(s); return s.starve > AWAY * 60 ? this.bots.think(h, TICK) : s.ord.read(h, m, TICK); });
      for (const e of S.step(TICK, u)) this.evs.push(e); if (S.over) this.after += TICK; if (++this.n % SNAP === 0) this.send();
      if (this.after > 4) { const stats = S.heroes.map((h) => [h.kills, h.deaths, Math.round(h.dealt), h.lvl, Math.round(h.healed)]); this.all({ t: 'end', rank: S.rank, win: S.win, stats }); this.stop(); this.changed(); return; }
    }
  }
  send() { const t = this.pack.common(this.evs); this.evs = []; for (const s of this.people) if (s.c && s.h !== null) this.put(s, `${t},"a":${s.ack + s.debt},"my":${JSON.stringify(meOut(this.sim.heroes[s.h], s.ord))}}`); }
}
