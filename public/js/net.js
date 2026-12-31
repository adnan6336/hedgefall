/** Connection to a room. Tries a WebSocket first. If that is blocked or silent it switches by itself to one long web answer
 *  ("stream"), and then to short repeated requests ("poll"). See server/web.mjs for the other end. */
import { VER } from './wire.js';
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
class WebLink {
  readyState = 0; onmessage = null; onclose = null; id = ''; got = 0; q = []; sent = 0; fly = 0; busy = false; over = false; stop = new AbortController();
  bye = () => { if (this.id && this.readyState === 1) navigator.sendBeacon?.(this.url, JSON.stringify({ mode: 'shut', id: this.id })); };
  constructor(url, mode, hello) { this.url = url; addEventListener('pagehide', this.bye); (mode === 'stream' ? this.stream(hello) : this.poll(hello)).catch(() => {}).then(() => this.end()); }
  async post(b, tries = 1) {
    for (let i = 1; ; i++) { let r = null; try { r = await fetch(this.url, { method: 'POST', body: JSON.stringify(b), cache: 'no-store', signal: this.stop.signal }); } catch { /* counted below */ } if (r?.ok) return r; if (i >= tries || r?.status === 410 || this.readyState > 1) throw new Error('link'); await nap(300 * i); }
  }
  line(t) { if (!t || t[0] === ' ' || this.readyState > 1) return; if (t === '!') { this.over = true; return; } if (t[0] === '#') { this.id = t.slice(1); this.readyState = 1; this.flush(); return; } this.got++; this.onmessage?.({ data: t }); }
  async stream(hello) {
    const r = (await this.post({ ...hello, mode: 'stream' })).body.getReader(), d = new TextDecoder(); let rest = '';
    for (;;) { const { done, value } = await r.read(); if (done) return; const l = (rest + d.decode(value, { stream: true })).split('\n'); rest = l.pop(); for (const t of l) this.line(t); }
  }
  async poll(hello) { let r = await this.post({ ...hello, mode: 'poll' }); for (;;) { for (const t of (await r.text()).split('\n')) this.line(t); if (this.over || this.readyState > 1) return; r = await this.post({ mode: 'poll', id: this.id, after: this.got }, 4); } }
  async flush() { // one request at a time keeps messages in order; a short pause keeps the number of requests low
    if (this.busy) return; this.busy = true;
    try { while (this.q.length && this.id && this.readyState === 1) { const m = this.q.slice(0, 40); this.fly = m.length; const t = performance.now(); await this.post({ mode: 'send', id: this.id, n: this.sent, m }, 4); this.q.splice(0, m.length); this.sent += m.length; this.fly = 0; await nap(Math.max(0, 60 - performance.now() + t)); } } catch { this.end(); } this.busy = false;
  }
  end() { if (this.readyState > 1) return; this.readyState = 3; removeEventListener('pagehide', this.bye); this.stop.abort(); this.onclose?.({}); }
  send(t) { this.q.push(t); if (this.q.length > 400) this.end(); else this.flush(); }
  close() { this.bye(); setTimeout(() => this.end(), 0); }
}
const secret = () => [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('');
export const roomCode = () => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; return [...crypto.getRandomValues(new Uint8Array(5))].map((v) => L[v % L.length]).join(''); };
/** A code for a new room that is near. Cloudflare puts a room in one data centre for good, and from Karachi that made anything from 105 to
 *  370 ms, also within one region. So several are tried at once and the quickest wins; '' leaves the choice to Cloudflare. */
const PLACES = ['me', 'me', 'me', 'afr', 'afr', 'eeur', 'eeur', 'weur', ''];
export async function nearRoom(path = '', limit = 2600) {
  const stop = new AbortController(), T = PLACES.map((at) => ({ at, code: roomCode(), ms: 1e9, n: 0 }));
  const all = Promise.all(T.map(async (r) => { try { for (let i = 0; i < 5; i++) { const t = performance.now(), a = await fetch(`${path}/ws/${r.code}/ping${r.at ? '?at=' + r.at : ''}`, { cache: 'no-store', signal: stop.signal }); if (!a.ok) return; if (i) { r.ms = Math.min(r.ms, performance.now() - t); r.n++; } } } catch { /* too slow, or no line */ } }));
  await Promise.race([all, new Promise((r) => setTimeout(r, limit))]); stop.abort(); const b = T.filter((r) => r.n > 1).sort((x, y) => x.ms - y.ms)[0]; nearRoom.last = T.map((r) => [r.at, Math.round(r.ms)]); return b ? b.code : roomCode();
}
const WAYS = ['socket', 'stream', 'poll'], PATIENCE = [5000, 7000, 10000]; // best first, and how long each may take to answer
const keep = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch { return null; } };
export class Net {
  way = 0; proved = -1; ws = null; closed = true; tries = 0; code = ''; rtt = 0; ping = 0; seated = false; took = [];
  /** @param o {path, ver, key} for another game on the same server */
  constructor(on, { path = '', ver = VER, key = 'hf' } = {}) { this.on = on; this.path = path; this.ver = ver; this.key = key; this.pid = keep(key + '.pid') || secret(); keep(key + '.pid', this.pid); this.way = clamp3(+(keep(key + '.way') ?? 0)); const f = new URLSearchParams(location.search).get('link'); if (WAYS.includes(f)) { this.way = WAYS.indexOf(f); this.force = true; } }
  get wayName() { return WAYS[this.way]; }
  connect(code, name, create = false, hero = '') {
    this.code = code; this.closed = false; const way = this.way, base = `${location.host}${this.path}/ws/${code}`, tls = location.protocol === 'https:'; let ws;
    try { ws = WAYS[way] === 'socket' ? new WebSocket(`${tls ? 'wss' : 'ws'}://${base}?` + new URLSearchParams({ pid: this.pid, v: this.ver, name, create: create ? '1' : '', hero })) : new WebLink(`${location.protocol}//${base}/web`, WAYS[way], { pid: this.pid, v: this.ver, name, create: create ? '1' : '', hero }); }
    catch { ws = { readyState: 3, close() {}, send() {} }; setTimeout(() => end(), 0); }
    this.ws = ws; clearInterval(this.ping); let live = false, gone = false, quiet = 0; const limit = setTimeout(() => end(), PATIENCE[way]), off = () => { gone = true; clearTimeout(limit); ws.onmessage = ws.onclose = null; };
    const end = () => { // closed, refused or silent
      if (gone) return; off(); try { ws.close(); } catch { /* never opened */ } if (this.ws !== ws) return; clearInterval(this.ping); if (this.closed) return; const n = ++this.tries;
      if (!live && !this.force && (way !== this.proved || n % 4 === 0)) this.way = (way + 1) % WAYS.length; // a way that has worked gets more chances before the next one
      if (n <= (this.proved < 0 ? 6 : 12)) { this.on({ t: 'drop', tries: n, way: WAYS[this.way] }); setTimeout(() => { if (!this.closed && this.ws === ws) this.connect(code, name, create && !this.seated, hero); }, this.proved < 0 ? 200 : Math.min(4000, 400 * n)); } else { this.closed = true; this.on({ t: 'lost' }); }
    };
    ws.onmessage = (e) => {
      if (gone || this.ws !== ws) return; // late messages after leaving must not bring the room back
      quiet = 0; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (!live) { live = true; clearTimeout(limit); this.tries = 0; this.proved = way; keep(this.key + '.way', way); const beat = () => { if (++quiet > 6) end(); else this.send({ t: 'ping', at: Math.round(performance.now()) }); }; this.took = []; this.ping = setInterval(beat, 2000); for (const t of [0, 300, 600, 900, 1200]) setTimeout(() => { if (this.ws === ws && !gone) beat(); }, t); }
      if (m.t === 'pong') { const r = performance.now() - m.at; this.took.push(r); if (this.took.length > 7) this.took.shift(); this.rtt = [...this.took].sort((a, b) => a - b)[this.took.length >> 1]; return; } // the middle of the last seven, so one hiccup does not count
      if (m.t === 'bye') { off(); clearInterval(this.ping); if (m.why === 'taken') { this.connect(roomCode(), name, true, hero); return; } this.closed = true; this.seated = false; try { ws.close(); } catch { /* gone */ } }
      if (m.t === 'you') this.seated = true; this.on(m);
    };
    ws.onclose = () => end();
  }
  send(m) { const w = this.ws; if (w && w.readyState === 1) { const t = JSON.stringify(m); w.send(t); } }
  close() { if (this.closed) return; this.send({ t: 'quit' }); this.closed = true; this.seated = false; clearInterval(this.ping); const w = this.ws; this.ws = null; setTimeout(() => w?.close(), 250); }
}
function clamp3(n) { return n === 1 || n === 2 ? n : 0; }
