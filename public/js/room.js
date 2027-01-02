/** One room: ten seats, the host's settings, and the running match. Knows nothing about how players are connected.
 *  The match is the same Sim the browser uses for solo games; here it is the only truth.
 *  This file runs in two places: at Cloudflare, where everybody meets, and in the browser of whoever hosts, when all the
 *  others have a direct line to him (direct.js). Then only the match moves there; the room itself stays at Cloudflare. */
import { Sim, ORDER, MODES } from './sim.js';
import { NAME, cast } from './rules.js';
import { Bots } from './bots.js';
import { Orders } from './orders.js';
import { carry } from './carry.js';
import { Drill, PEOPLE } from './drill.js';
import { Packer, readIn, meOut, lookOut, VER, TICK, SNAP, EDGES } from './wire.js';
const SEATS = 10, GRACE = { lobby: 10000, match: 45000 }, AWAY = 8; // seconds without a sign of life before a computer minds the hero
const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Player';
export class RoomCore {
  /** @param io {onEmpty(), ice(), move(to, at, state)} */
  constructor(code, io, o = {}) { this.drill = o.drill ? new Drill() : null; /* the practice arena */ this.shut = !!o.shut; this.local = !!o.local; /* runs in a player's browser: only the match, no lobby */ this.away = null; /* the seat whose browser runs the match right now */ this.code = code; /* what players see and type */ this.at = code; /* where this room really is */ this.moved = o.moved || ''; /* it has gone on to another server */ this.srv = []; /* the servers the host can choose from: c code, at wish, p place */ this.io = io; this.seats = Array(SEATS).fill(null); this.host = 0; this.set = { level: 'normal', mode: 'ffa', size: 3, wipes: 1, run: 'host' }; /* run: the match runs in the host's browser if everybody has a line to him, or else on this server; 'server': always here */ this.sim = null; this.tmr = null; this.care = setInterval(() => this.sweep(), 2000); this.dead = false; if (this.drill) this.drill.men = (i) => this.people.some((s) => s.h === i); }
  get people() { return this.seats.filter(Boolean); }
  put(s, m) { if (s.c) s.c.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  all(m) { const t = JSON.stringify(m); for (const s of this.people) this.put(s, t); }
  changed() { if (this.local || this.dead) return; const soon = Date.now(); this.all({ t: 'room', code: this.code, at: this.at, srv: this.srv, host: this.host, set: this.set, busy: !!this.sim || this.away !== null, away: this.away, drill: !!this.drill, seats: this.seats.map((s) => s && { name: s.name, on: !!s.c || s.off > soon, hero: s.hero, team: s.team, play: s.h !== null, line: s.line, pg: s.pg }) }); }
  bye(c, why, more) { c.send(JSON.stringify({ t: 'bye', why, ...more })); c.close(); return false; }
  freeHero(want, but) { const used = this.people.filter((s) => s !== but).map((s) => s.hero); return ORDER.includes(want) && !used.includes(want) ? want : ORDER.find((k) => !used.includes(k)); }
  side(t, but) { return this.people.filter((s) => s !== but && s.team === t).length; }

  join(c, q) {
    if (q.v !== VER) return this.bye(c, 'version'); if (this.shut) { this.bye(c, 'none'); this.sweep(); return false; } if (this.moved) { this.bye(c, 'moved', { to: this.moved }); this.end(); return false; } const pid = String(q.pid ?? ''); if (!/^[0-9a-f]{32}$/.test(pid)) return this.bye(c, 'bad');
    let k = this.seats.findIndex((s) => s && s.pid === pid);
    if (k >= 0) { const s = this.seats[k], old = s.c; s.c = c; s.name = clean(q.name); if (old && old !== c) old.close(); }
    else {
      if (!this.drill && (q.create ? this.people.length : !this.people.length)) { const r = this.bye(c, q.create ? 'taken' : 'none'); this.sweep(); return r; }
      k = this.seats.findIndex((s) => !s); if (k < 0) k = this.seats.findIndex((s) => !s.c && s.h === null); if (k < 0) return this.bye(c, 'full'); this.seats[k] = null;
      this.seats[k] = { pid, name: clean(q.name), c, off: 0, hero: this.freeHero(q.hero), team: this.side(0) <= this.side(1) ? 0 : 1, h: null, q: [], ack: 0, last: {}, starve: 0, debt: 0, line: null, pg: null, say: 5, sayT: 0 }; if (this.people.length === 1) this.host = k; this.fit();
    }
    const s = this.seats[k]; s.off = 0; s.q = []; s.ack = 0; s.debt = 0; s.starve = 0; s.last = {}; this.put(s, { t: 'you', seat: k }); this.io.ice?.().then((v) => this.put(s, { t: 'ice', s: v })); if (this.sim && !this.sim.over && s.h === null) this.takeOver(s); this.changed(); if (this.sim && s.h !== null) { this.who(); this.put(s, this.full(s)); if (this.drill) this.put(s, { t: 'drill', s: this.drill.s }); } return true;
  }
  /** In the host's browser: somebody from the room takes his place in the match. */
  place(k, c, p) {
    const o = this.seats[k]; if (o) { o.c = c; o.off = 0; o.name = clean(p.name); } else this.seats[k] = { pid: String(k), name: clean(p.name), c, off: 0, hero: ORDER.includes(p.hero) ? p.hero : ORDER[0], team: p.team ? 1 : 0, h: null };
    const s = this.seats[k]; Object.assign(s, { q: [], ack: 0, debt: 0, starve: 0, last: {} }); if (!this.sim || this.sim.over) return; if (s.h === null) this.takeOver(s); this.who(); if (s.h !== null) this.put(s, this.full(s)); if (this.drill) this.put(s, { t: 'drill', s: this.drill.s });
  }
  /** Teams must be big enough for everybody here, and nobody may sit in a side that is full. */
  fit() { const n = this.people.length, L = MODES.team.sizes; if (this.set.size * 2 < n) this.set.size = L.find((v) => v * 2 >= n) ?? L.at(-1); for (const t of [0, 1]) while (this.side(t) > this.set.size) this.people.findLast((s) => s.team === t).team = 1 - t; }
  /** Someone comes in while a match is running: they get a hero that a computer was playing, on the side with fewer people. */
  takeOver(s) {
    const mine = (i) => this.people.some((q) => q.h === i), L = this.sim.heroes; if (this.drill) { const P = L.slice(0, PEOPLE).filter((h) => !mine(h.id)), i = (P.find((h) => h.dead > 900) ?? P[0])?.id; /* an empty place, or else one whose hero nobody plays */ if (i === undefined) return; s.h = i; this.mind(s); this.sim.recast(L[i], s.hero); this.drill.enter(L[i]); L[i].team = 0; this.name(i); return; }
    const on = (t) => L.filter((h) => h.team === t && mine(h.id)).length, w = (h) => (h.key === s.hero ? 0 : 1) + (this.sim.team ? on(h.team) * 10 : 0), h = L.filter((q) => !mine(q.id)).sort((a, b) => w(a) - w(b))[0]; if (!h) return;
    const other = this.people.find((q) => q !== s && q.hero === h.key); if (other) other.hero = s.hero; s.hero = h.key; s.h = h.id; this.mind(s); if (this.sim.team) s.team = h.team; this.name(h.id);
  }
  /** This player's standing orders, carried out here, where everybody is where they really are. */
  mind(s) { s.ord = new Orders(this.sim, s.h, (h, x, z) => this.bots.route(h, x, z)); }
  name(i) { const s = this.people.find((q) => q.h === i), h = this.sim.heroes[i]; h.name = s ? s.name : NAME[h.key]; h.bot = !s; }
  who() { this.all({ t: 'who', w: this.roster() }); }
  roster() { return this.sim.heroes.map((h) => ({ key: h.key, name: h.name, bot: !!h.bot, team: h.team })); }
  full(s) { return { t: 'full', me: s.h, w: this.roster(), b: this.pack.full(), my: meOut(this.sim.heroes[s.h], s.ord) }; }

  leave(c) { const s = this.people.find((q) => q.c === c); if (!s) return; s.c = null; s.off = Date.now(); s.q = []; s.line = null; this.hosts(); this.changed(); }
  hosts() { if (this.seats[this.host]?.off > Date.now()) return; /* on his way from the last server */ if (this.away !== null) { const s = this.seats[this.away]; if (s && (s.c || Date.now() - s.off < 8000)) return; this.away = null; } if (!this.seats[this.host]?.c) { const k = this.seats.findIndex((s) => s?.c); if (k >= 0) this.host = k; } }
  quit(k) { const s = this.seats[k]; if (!s) return; const c = s.c, h = s.h; s.c = null; this.seats[k] = null; c?.close(); if (this.sim && h !== null) { if (this.drill) this.drill.gone(this.sim.heroes[h]); this.name(h); this.who(); } this.hosts(); this.changed(); if (!this.people.length) this.end(); }
  sweep() { const now = Date.now(), was = this.away; this.hosts(); if (was !== this.away) this.changed(); this.seats.forEach((s, k) => { if (s && !s.c && now - s.off > (this.away !== null || this.sim && s.h !== null ? GRACE.match : GRACE.lobby)) this.quit(k); }); if (!this.people.length) this.end(); }
  end() { if (this.dead) return; this.dead = true; clearInterval(this.care); this.stop(); this.io.onEmpty(); }

  message(c, text) {
    if (this.dead) return; const k = this.seats.findIndex((s) => s && s.c === c); if (k < 0 || typeof text !== 'string' || text.length > 1500 && !(text.length < 60000 && /^\{"t":"(sig|via)"/.test(text))) return; let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return; const s = this.seats[k];
    if (m.t === 'i') { if (this.sim && s.h !== null && Array.isArray(m.u) && Number.isInteger(m.n) && (!this.drill || m.h === s.h /* in the arena he may have changed his hero since */)) m.u.slice(0, 40).forEach((a, i) => { const n = m.n + i; if (n > (s.q.length ? s.q[s.q.length - 1].n : s.ack)) s.q.push({ n, u: readIn(a) }); }); return; }
    if (m.t === 'ping') return this.put(s, { t: 'pong', at: m.at }); if (m.t === 'quit') return this.quit(k);
    if (m.t === 'lag') { s.ms = Number.isFinite(m.ms) ? Math.max(0, Math.min(9999, Math.round(m.ms))) : null; return; } // how long this player's line is, as he measures it
    if (m.t === 'look') { s.look = Number.isInteger(m.i) ? m.i : -1; return; } // whom he has clicked on
    if (m.t === 'say') return this.say(k, m); if (m.t === 'drill') { if (this.drill && this.sim && s.h !== null) this.tell(s, m.c, m.v); return; }
    if (m.t === 'sig') { const o = this.seats[m.to]; if (o && o !== s) this.put(o, { t: 'sig', from: k, d: m.d }); return; } // two browsers getting to know each other
    if (m.t === 'via') { const h = this.away; if (h === null || typeof m.d !== 'string') return; if (k === h) { const o = this.seats[m.to]; if (o && o !== s) this.put(o, { t: 'via', from: k, d: m.d }); } else if (this.seats[h]) this.put(this.seats[h], { t: 'via', from: k, d: m.d }); return; } // no direct line: pass it on
    if (m.t === 'line') { const v = Number.isFinite(m.ms) ? Math.max(0, Math.min(999, Math.round(m.ms))) : null; if (v !== s.line) { s.line = v; this.changed(); } return; }
    if (m.t === 'pings') { if (Array.isArray(m.p) && m.p.length === this.srv.length) { s.pg = m.p.map((v) => (Number.isFinite(v) ? Math.max(0, Math.min(999, Math.round(v))) : null)); this.changed(); } return; } // how far this player is from every server
    if (m.t === 'again') { const now = Date.now(); if (now - (this.asked ?? 0) > 4000 && !this.sim) { this.asked = now; this.all({ t: 'again' }); } return; }
    if (m.t === 'away') { if (k === this.host && !this.sim && (this.away === null || this.away === k)) { this.away = m.on ? k : null; if (this.drill && !m.on) this.away = null; this.changed(); } return; }
    if (m.t === 'hero') { if (!this.sim && ORDER.includes(m.k) && (this.drill || !this.people.some((q) => q !== s && q.hero === m.k))) s.hero = m.k; this.changed(); return; }
    if (m.t === 'side') { const o = m.seat === undefined ? s : k === this.host ? this.seats[m.seat] : null; if (o && !this.sim && (m.v === 0 || m.v === 1) && this.side(m.v, o) < this.set.size) o.team = m.v; this.changed(); return; }
    if (k !== this.host) return;
    if (m.t === 'server' && !this.sim && this.away === null && !this.drill) { if (m.c === 'host') { this.set.run = 'host'; this.changed(); } else if (this.srv.some((q) => q.c === m.c)) { this.set.run = 'server'; if (m.c === this.at) this.changed(); else this.move(m.c); } return; }
    if (m.t === 'set' && !this.sim) { const S = this.set; if (Array.isArray(m.srv) && !this.srv.length) this.srv = m.srv.filter((q) => q && /^[A-Z]{5}$/.test(q.c)).slice(0, 10).map((q) => ({ c: q.c, at: /^[a-z-]{2,8}$/.test(q.at) ? q.at : '', p: /^[A-Z]{3}$/.test(q.p) ? q.p : '' })); if (['none', 'easy', 'normal', 'hard'].includes(m.level)) S.level = m.level; if (Object.hasOwn(MODES, m.mode) && m.mode !== 'drill') S.mode = m.mode; if (MODES.team.sizes.includes(m.size)) S.size = m.size; if ([1, 2, 3].includes(m.wipes)) S.wipes = m.wipes; this.fit(); this.changed(); }
    else if (m.t === 'kick' && m.seat !== k && this.seats[m.seat]) { const o = this.seats[m.seat]; if (o.c) o.c.send(JSON.stringify({ t: 'bye', why: 'kicked' })); this.quit(m.seat); }
    else if (m.t === 'start' && !this.sim && !this.moving && this.away === null) this.start();
  }
  /** Everybody moves to another server. The room is opened there first, with all seats; only then are they sent after it. */
  async move(to) {
    if (this.moving || !this.io.move) return; this.moving = true; this.all({ t: 'moving', to }); const q = this.srv.find((v) => v.c === to), ok = await this.io.move(to, q.at, { code: this.code, host: this.host, set: this.set, srv: this.srv, seats: this.seats.map((s) => s && { pid: s.pid, name: s.name, hero: s.hero, team: s.team, line: s.line, pg: s.pg }) });
    this.moving = false; if (this.dead) return; if (!ok) { this.all({ t: 'stay' }); this.changed(); return; } this.moved = to; const L = this.people.map((s) => s.c).filter(Boolean); this.all({ t: 'move', to }); this.end(); setTimeout(() => L.forEach((c) => c.close()), 4000);
  }
  /** I am the new server: take over the seats. Their players are on the way, so nobody counts as gone for a moment. */
  take(q) { this.code = q.code; this.host = q.host; this.set = { ...this.set, ...q.set }; this.srv = q.srv; const soon = Date.now() + 8000; this.seats = this.seats.map((_, k) => { const s = q.seats[k]; return s ? { ...s, c: null, off: soon, h: null, q: [], ack: 0, last: {}, starve: 0, debt: 0, say: 5, sayT: 0 } : null; }); }
  /** Chat: to everybody, or to my side while a team match runs. */
  say(k, m) {
    const s = this.seats[k], now = Date.now(), x = String(m.x ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160); s.say = Math.min(5, s.say + (now - s.sayT) / 1000); s.sayT = now; if (!x || s.say < 1) return; s.say--;
    const team = m.to === 'team' && !!MODES[this.set.mode].team; for (const o of this.people) if (!team || o.team === s.team) this.put(o, { t: 'say', from: k, name: s.name, hero: s.hero, team: s.team, side: team, x });
  }
  /** In the arena he wants to play another hero who stands there. The old one stays and does what the panel says. */
  be(s, i) {
    const L = this.sim.heroes, a = L[s.h], b = Number.isInteger(i) ? L[i] : null; if (!b || b === a || b.dead > 900 || this.people.some((q) => q.h === i)) return;
    this.send(); /* what has happened so far still belongs to the old hands */ this.drill.hand(a, b); s.h = i; s.team = b.team; s.q = []; s.last = {}; s.debt = s.starve = 0; s.idle = true; s.look = -1; this.mind(s); this.name(a.id); this.name(i);
    this.put(s, { t: 'be', me: i, w: this.roster(), my: meOut(b, s.ord) }); this.who(); this.all({ t: 'drill', s: this.drill.s });
  }
  /** The practice panel was used. */
  tell(s, c, v) { if (c === 'be') { this.be(s, v); return; } const h = this.sim.heroes[s.h], r = this.drill.tell(h, c, v); if (c === 'me' && r) s.hero = v; if (c === 'side' && r) s.team = h.team; if (r === 'cast') this.who(); if (r) this.all({ t: 'drill', s: this.drill.s }); }
  start() {
    if (this.drill) return this.practise(); const S = this.set, on = this.people.filter((s) => s.c), bots = S.level !== 'none', team = !!MODES[S.mode].team; if (!on.length || !bots && (on.length < 2 || team && new Set(on.map((s) => s.team)).size < 2)) return;
    const heroes = cast(S, on.map((s) => ({ key: s.hero, name: s.name, team: s.team }))); this.people.forEach((s) => { s.h = null; }); on.forEach((s, i) => { s.h = i; s.q = []; s.ack = 0; s.debt = s.starve = 0; s.last = {}; s.look = -1; });
    this.sim = new Sim({ seed: Math.random() * 1e9 | 0, mode: S.mode, wipes: S.wipes, goal: S.mode === 'ffa' ? heroes.length < 4 ? 7 : 12 : 0, heroes });
    this.bots = new Bots(this.sim); for (const s of on) this.mind(s); this.pack = new Packer(this.sim); this.evs = []; this.n = 0; this.last = Date.now(); this.acc = 0; this.after = 0; this.changed(); for (const s of on) this.put(s, this.full(s)); this.tmr = setInterval(() => this.step(), 1000 * TICK * SNAP);
  }
  practise() {
    const on = this.people.filter((s) => s.c).slice(0, PEOPLE); this.people.forEach((s) => { s.h = null; }); on.forEach((s, i) => { s.h = i; s.q = []; s.ack = 0; s.debt = s.starve = 0; s.last = {}; s.look = -1; }); this.set.mode = 'drill';
    this.sim = new Sim({ seed: Math.random() * 1e9 | 0, mode: 'drill', heroes: this.drill.cast(on.map((s) => ({ key: s.hero, name: s.name }))) }); this.bots = new Bots(this.sim); this.drill.begin(this.sim, this.bots); for (const s of on) { this.mind(s); this.drill.enter(this.sim.heroes[s.h]); }
    this.pack = new Packer(this.sim); this.evs = []; this.n = 0; this.last = Date.now(); this.acc = 0; this.after = 0; this.changed(); for (const s of on) { this.put(s, this.full(s)); this.put(s, { t: 'drill', s: this.drill.s }); } this.tmr = setInterval(() => this.step(), 1000 * TICK * SNAP);
  }
  stop() { clearInterval(this.tmr); this.tmr = null; this.sim = null; for (const s of this.people) s.h = null; }
  /** The next tick of a player's hands. Late packets are bridged with the last known input and then skipped, so nobody moves twice. */
  hands(s) {
    const q = s.q; if (q.length) s.idle = false; while (q.length > 1 && (s.debt > 0 || q.length > 15)) { const o = q.shift().u; if (s.debt > 0) s.debt--; carry(o, q[0].u); } // a skipped tick never loses a press or an order
    if (q.length) { if (s.debt > 0) s.debt--; const o = q.shift(); s.ack = o.n; s.last = o.u; s.starve = 0; return o.u; }
    if (s.idle) return {}; /* his first move with this hero is still on its way: nothing to bridge */ s.starve++; if (s.starve > 20) { s.debt = 0; return {}; } s.debt = Math.min(12, s.debt + 1); const u = { ...s.last, cmd: null, tg: null }; for (const k of EDGES) u[k] = false; return u; // orders stand while the line is silent
  }
  step() {
    const now = Date.now(); this.acc = Math.min(.4, this.acc + (now - this.last) / 1000); this.last = now; const S = this.sim, by = new Map(this.people.filter((s) => s.h !== null).map((s) => [s.h, s]));
    while (this.acc >= TICK) {
      this.acc -= TICK; const D = this.drill; if (D) D.tick(TICK); const u = S.heroes.map((h) => { const s = by.get(h.id); if (!s) return (D || this.bots).think(h, TICK); const m = this.hands(s); if (D && D.heard(h, m)) this.all({ t: 'drill', s: D.s }); return D ? s.ord.read(h, m, TICK) : s.starve > AWAY * 60 ? this.bots.think(h, TICK) : s.ord.read(h, m, TICK); });
      for (const e of S.step(TICK, u)) this.evs.push(e); if (S.over) this.after += TICK; if (++this.n % SNAP === 0) this.send(); if (this.n % 60 === 1) this.all({ t: 'st', s: S.heroes.map((h) => { const s = by.get(h.id); return [Math.round(h.dealt), Math.round(h.healed), h.assists, h.creeps, !s ? null : s.c ? s.ms ?? null : -1]; }) });
      if (this.after > 4) { const stats = S.heroes.map((h) => [h.kills, h.deaths, Math.round(h.dealt), h.lvl, Math.round(h.healed), h.assists, h.creeps]); this.all({ t: 'end', rank: S.rank, win: S.win, stats }); this.stop(); this.changed(); return; }
    }
  }
  send() { const t = this.pack.common(this.evs); this.evs = []; for (const s of this.people) if (s.c && s.h !== null) this.put(s, `${t},"a":${s.ack + s.debt},"my":${JSON.stringify(meOut(this.sim.heroes[s.h], s.ord))}${this.looks(s)}}`); }
  /** What the hero he has clicked on can do right now. Nobody learns anything about somebody he cannot see. */
  looks(s) { const S = this.sim, me = S.heroes[s.h], o = s.look >= 0 && s.look !== s.h && S.heroes[s.look]; return o && (S.over || me.dead > 0 || o.dead > 0 || S.sees(me, o)) ? `,"v":${JSON.stringify(lookOut(o))}` : ''; }
}
