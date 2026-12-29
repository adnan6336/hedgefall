/** One room: five seats, the host's settings, and the running match. Knows nothing about how players are connected.
 *  The match is the same Sim the browser uses for solo games; here it is the only truth. */
import { Sim, HEROES } from '../public/js/sim.js';
import { Bots } from '../public/js/bots.js';
import { Packer, readIn, meOut, VER, TICK, SNAP, EDGES } from '../public/js/wire.js';
const ORDER = Object.keys(HEROES), NAME = { gnomon: 'Gnomon', fathom: 'Fathom', flick: 'Flick', neva: 'Neva', tatters: 'Tatters' };
const SKILL = { easy: .25, normal: .6, hard: .95 }, SEATS = 5, GRACE = { lobby: 10000, match: 45000 }, AWAY = 8; // seconds without a sign of life before a computer minds the hero
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Player';
export class RoomCore {
  /** @param io {onEmpty()} */
  constructor(code, io) { this.code = code; this.io = io; this.seats = Array(SEATS).fill(null); this.host = 0; this.set = { level: 'normal' }; this.sim = null; this.tmr = null; this.care = setInterval(() => this.sweep(), 2000); this.dead = false; }
  get people() { return this.seats.filter(Boolean); }
  put(s, m) { if (s.c) s.c.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  all(m) { const t = JSON.stringify(m); for (const s of this.people) this.put(s, t); }
  changed() { this.all({ t: 'room', code: this.code, host: this.host, set: this.set, busy: !!this.sim, seats: this.seats.map((s) => s && { name: s.name, on: !!s.c, hero: s.hero, play: s.h !== null }) }); }
  bye(c, why) { c.send(JSON.stringify({ t: 'bye', why })); c.close(); return false; }
  freeHero(want, but) { const used = this.people.filter((s) => s !== but).map((s) => s.hero); return ORDER.includes(want) && !used.includes(want) ? want : ORDER.find((k) => !used.includes(k)); }

  join(c, q) {
    if (q.v !== VER) return this.bye(c, 'version'); const pid = String(q.pid ?? ''); if (!/^[0-9a-f]{32}$/.test(pid)) return this.bye(c, 'bad');
    let k = this.seats.findIndex((s) => s && s.pid === pid);
    if (k >= 0) { const s = this.seats[k], old = s.c; s.c = c; s.name = clean(q.name); if (old && old !== c) old.close(); }
    else {
      if (q.create ? this.people.length : !this.people.length) { const r = this.bye(c, q.create ? 'taken' : 'none'); this.sweep(); return r; }
      k = this.seats.findIndex((s) => !s); if (k < 0) k = this.seats.findIndex((s) => !s.c && s.h === null); if (k < 0) return this.bye(c, 'full'); this.seats[k] = null;
      this.seats[k] = { pid, name: clean(q.name), c, off: 0, hero: this.freeHero(q.hero), h: null, q: [], ack: 0, last: {}, starve: 0, debt: 0 }; if (this.people.length === 1) this.host = k;
    }
    const s = this.seats[k]; s.off = 0; s.q = []; s.ack = 0; s.debt = 0; s.starve = 0; s.last = {}; this.put(s, { t: 'you', seat: k }); if (this.sim && !this.sim.over && s.h === null) this.takeOver(s); this.changed(); if (this.sim && s.h !== null) { this.who(); this.put(s, this.full(s)); } return true;
  }
  /** Someone comes in while a match is running: they get a hero that a computer was playing. */
  takeOver(s) { const mine = (i) => this.people.some((q) => q.h === i), L = this.sim.heroes, i = L.findIndex((h) => h.key === s.hero && !mine(h.id)), j = i >= 0 ? i : L.findIndex((h) => !mine(h.id)); if (j < 0) return; const key = L[j].key, other = this.people.find((q) => q !== s && q.hero === key); if (other) other.hero = s.hero; s.hero = key; s.h = j; this.name(j); }
  name(i) { const s = this.people.find((q) => q.h === i), h = this.sim.heroes[i]; h.name = s ? s.name : NAME[h.key]; h.bot = !s; }
  who() { this.all({ t: 'who', w: this.roster() }); }
  roster() { return this.sim.heroes.map((h) => ({ key: h.key, name: h.name, bot: !!h.bot })); }
  full(s) { return { t: 'full', me: s.h, w: this.roster(), b: this.pack.full(), my: meOut(this.sim.heroes[s.h]) }; }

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
    if (k !== this.host) return;
    if (m.t === 'set' && !this.sim && ['none', 'easy', 'normal', 'hard'].includes(m.level)) { this.set.level = m.level; this.changed(); }
    else if (m.t === 'kick' && m.seat !== k && this.seats[m.seat]) { const o = this.seats[m.seat]; if (o.c) o.c.send(JSON.stringify({ t: 'bye', why: 'kicked' })); this.quit(m.seat); }
    else if (m.t === 'start' && !this.sim) this.start();
  }
  start() {
    const on = this.people.filter((s) => s.c), bots = this.set.level !== 'none'; if (!on.length || !bots && on.length < 2) return; const keys = [...on.map((s) => s.hero), ...(bots ? ORDER.filter((k) => !on.some((s) => s.hero === k)) : [])], sk = SKILL[this.set.level] ?? .6;
    this.people.forEach((s) => { s.h = null; }); on.forEach((s, i) => { s.h = i; s.q = []; s.ack = 0; s.debt = s.starve = 0; s.last = {}; });
    this.sim = new Sim({ seed: Math.random() * 1e9 | 0, length: 300, goal: keys.length < 4 ? 7 : 12, heroes: keys.map((key, i) => ({ key, name: on[i] ? on[i].name : NAME[key], bot: i >= on.length, skill: Math.min(1, sk + (i - 2.5) * .04) })) });
    this.bots = new Bots(this.sim); this.pack = new Packer(this.sim); this.evs = []; this.n = 0; this.last = Date.now(); this.acc = 0; this.after = 0; this.changed(); for (const s of on) this.put(s, this.full(s)); this.tmr = setInterval(() => this.step(), 1000 * TICK * SNAP);
  }
  stop() { clearInterval(this.tmr); this.tmr = null; this.sim = null; for (const s of this.people) s.h = null; }
  /** The next tick of a player's hands. Late packets are bridged with the last known input and then skipped, so nobody moves twice. */
  hands(s) {
    const q = s.q; while (q.length > 1 && (s.debt > 0 || q.length > 15)) { const o = q.shift(); if (s.debt > 0) s.debt--; for (const k of EDGES) if (o.u[k]) q[0].u[k] = true; if (o.u.atk) q[0].u.atk = true; }
    if (q.length && s.debt <= 0) { const o = q.shift(); s.ack = o.n; s.last = o.u; s.starve = 0; return o.u; }
    if (q.length) { const o = q.shift(); s.debt--; s.ack = o.n; s.last = o.u; s.starve = 0; return o.u; }
    s.starve++; if (s.starve > 20) { s.debt = 0; return {}; } s.debt = Math.min(12, s.debt + 1); const u = { ...s.last }; for (const k of EDGES) u[k] = false; return u;
  }
  step() {
    const now = Date.now(); this.acc = Math.min(.4, this.acc + (now - this.last) / 1000); this.last = now; const S = this.sim, by = new Map(this.people.filter((s) => s.h !== null).map((s) => [s.h, s])); let sent = false;
    while (this.acc >= TICK) {
      this.acc -= TICK; const u = S.heroes.map((h) => { const s = by.get(h.id); if (!s) return this.bots.think(h, TICK); const m = this.hands(s); return s.starve > AWAY * 60 ? this.bots.think(h, TICK) : m; });
      for (const e of S.step(TICK, u)) this.evs.push(e); if (S.over) this.after += TICK; if (++this.n % SNAP === 0) { this.send(); sent = true; }
      if (this.after > 4) { const stats = S.heroes.map((h) => [h.kills, h.deaths, Math.round(h.dealt), h.lvl]); this.all({ t: 'end', rank: S.rank, stats }); this.stop(); this.changed(); return; }
    }
    void sent;
  }
  send() { const t = this.pack.common(this.evs); this.evs = []; for (const s of this.people) if (s.c && s.h !== null) this.put(s, `${t},"a":${s.ack + s.debt},"my":${JSON.stringify(meOut(this.sim.heroes[s.h]))}}`); }
}
