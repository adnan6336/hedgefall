/** Plays a room over all three kinds of link at once. Needs "npm run dev" in another terminal, or give another address. */
import WebSocket from 'ws';
import { VER, packIn } from '../public/js/wire.js';
const BASE = process.argv[2] ?? 'http://localhost:8787', wait = (ms) => new Promise((r) => setTimeout(r, ms)), hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('');
let bad = 0; const ok = (c, n) => { console.log(c ? 'ok  ' : 'FAIL', n); if (!c) bad++; };
class P { // a bare player
  constructor(way, code, o = {}) { Object.assign(this, { way, code, pid: o.pid ?? hex(), room: null, seat: -1, n: 0, got: 0, snaps: 0, open: true, seq: 0, ev: [] }); this.hello = { pid: this.pid, v: o.v ?? VER, name: o.name ?? way, create: o.create ? '1' : '', hero: o.hero ?? '' }; this.go().catch(() => { this.open = false; }); }
  take(t) { const m = JSON.parse(t); if (m.t === 'room') this.room = m; else if (m.t === 'you') this.seat = m.seat; else if (m.t === 'full') { this.full = m; this.me = m.me; this.last = m.b; } else if (m.t === 'who') this.who = m.w; else if (m.t === 's') { this.snaps++; this.last = m; this.ack = m.a; if (m.e) this.ev.push(...m.e); } else if (m.t === 'bye') this.why = m.why; else if (m.t === 'pong') this.pong = true; }
  async post(b) { return fetch(`${BASE}/ws/${this.code}/web`, { method: 'POST', body: JSON.stringify(b) }); }
  line(t) { if (!t || t[0] === ' ') return; if (t[0] === '#') { this.id = t.slice(1); return; } if (t === '!') { this.open = false; return; } this.got++; this.take(t); }
  async go() {
    if (this.way === 'socket') { this.ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/ws/${this.code}?` + new URLSearchParams(this.hello)); this.ws.on('message', (d) => this.take(String(d))); this.ws.on('close', () => { this.open = false; }); this.ws.on('error', () => { this.open = false; }); return; }
    if (this.way === 'stream') { const r = await this.post({ ...this.hello, mode: 'stream' }), d = new TextDecoder(); let rest = ''; const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; const l = (rest + d.decode(value, { stream: true })).split('\n'); rest = l.pop(); l.forEach((t) => this.line(t)); } this.open = false; return; }
    let r = await this.post({ ...this.hello, mode: 'poll' }); while (this.open) { (await r.text()).split('\n').forEach((t) => this.line(t)); if (!this.open) break; r = await this.post({ mode: 'poll', id: this.id, after: this.got }); if (!r.ok) break; } this.open = false;
  }
  send(m) { const t = JSON.stringify(m); if (this.way === 'socket') this.ws.send(t); else return this.post({ mode: 'send', id: this.id, n: this.n++, m: [t] }); }
  walk(mx, mz, ticks, more = {}) { const u = Array.from({ length: ticks }, () => packIn({ mx, mz, ...more })), n = this.seq + 1; this.seq += ticks; return this.send({ t: 'i', n, u }); }
  pos() { const h = this.last.h[this.me]; return [h[0] / 100, h[1] / 100]; }
}
const code = 'QA' + [...hex()].map((c) => 'ABCDEFGHJKLMNPQR'[parseInt(c, 16)]).join('').slice(0, 3);
const a = new P('socket', code, { create: 1, name: 'Host<b>', hero: 'neva' }); await wait(800); const b = new P('stream', code, { hero: 'neva' }), c = new P('poll', code, { hero: 'tatters' }); await wait(1500);
ok(a.room?.seats.filter(Boolean).length === 3, 'three players in one room, over socket, stream and poll'); ok(a.room.seats[0].name === 'Hostb', 'names are cleaned'); const heroes = a.room.seats.filter(Boolean).map((s) => s.hero); const own = (p) => a.room.seats[p.seat]?.hero; // the two guests join at the same moment, so either may sit down first
ok(new Set(heroes).size === 3 && own(a) === 'neva' && own(b) !== 'neva' && own(c) === 'tatters', `nobody gets the same hero (${heroes})`);
const n = new P('socket', 'ZZZZZ'); await wait(500); ok(n.why === 'none', 'a wrong code is refused'); const o = new P('stream', code, { v: '0' }); await wait(500); ok(o.why === 'version', 'an old version is told to reload');
b.send({ t: 'hero', k: 'neva' }); b.send({ t: 'start' }); await wait(500); ok(!a.full && b.room.seats[b.seat].hero !== 'neva', 'a taken hero and a start by a guest are refused'); a.send({ t: 'set', level: 'none' }); await wait(500); ok(c.room.set.level === 'none', 'settings reach everyone'); a.send({ t: 'set', level: 'easy' }); await wait(300);
a.send({ t: 'start' }); await wait(1500); ok([a, b, c].every((p) => p.full && p.full.w.length === 5), 'all three get the match, computers fill it up'); ok(a.full.w.filter((h) => h.bot).length === 2, 'two heroes are played by the computer'); const s0 = [a, b, c].map((p) => p.snaps); await wait(2000); console.log('     reports in 2 s:', [a, b, c].map((p, i) => p.snaps - s0[i]).join(', '));
for (const p of [a, b, c]) { const p0 = p.pos(), dx = p0[0] > 0 ? -1 : 1; for (let i = 0; i < 8; i++) { await p.walk(dx, 0, 6); await wait(100); } await wait(700); p.moved = Math.abs(p.pos()[0] - p0[0]); } ok([a, b, c].every((p) => p.moved > 1), 'everyone can walk: ' + [a, b, c].map((p) => p.moved.toFixed(1)).join(', '));
{ const p0 = a.pos(); await a.send({ t: 'i', n: a.seq + 1, u: [[9999999, 0, 0, 0, 0], ['x'], null, 5] }); a.seq += 4; await a.send('nonsense'); await wait(500); ok(Math.hypot(a.pos()[0] - p0[0], a.pos()[1] - p0[1]) < 1.5, 'nonsense from a player does no harm'); }
const seen = () => b.ev.some((e) => e.t === 'act' && e.id === a.me); for (let i = 0; i < 9 && !seen(); i++) { a.walk(0, 0, 3, { ax: 0, az: 0, atk: true }); await wait(900); } ok(seen(), 'others see an attack'); // more than one try: a computer may just have knocked the idle hero out
a.ws.terminate(); await wait(700); ok(b.room.seats[a.seat] && !b.room.seats[a.seat].on, 'a dropped player keeps the seat'); const a2 = new P('poll', code, { pid: a.pid, name: 'Host' }); await wait(1200); ok(a2.seat === a.seat && a2.full?.me === a.me, 'and comes back to the same hero over a backup link');
const d = new P('socket', code, { name: 'Late' }); await wait(900); ok(d.full && !d.full.w[d.me].bot && d.full.w[d.me].name === 'Late', 'a late player takes over a computer hero'); d.send({ t: 'quit' }); await wait(600); ok(b.who[d.me].bot, 'and the computer takes it back');
for (const p of [a2, b, c]) p.send({ t: 'quit' }); await wait(700); const z = new P('socket', code); await wait(500); ok(z.why === 'none', 'an empty room closes');
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
