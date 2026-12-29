/** Backup for networks, antivirus tools and browser extensions that block WebSockets: the same messages over ordinary web requests.
 *  "stream" is one long answer. "poll" asks again and again, for the rare network that holds long answers back.
 *  Answers are lines: "#id" names the link, "!" says the room closed it, a leading space is padding, anything else is one message. */
const HEAD = { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' }, PAD = ' '.repeat(2048), enc = new TextEncoder();
const HOLD = 20000, GAP = 90, IDLE = { stream: 100000, poll: 45000 }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), none = (status) => new Response(null, { status });
export class WebLinks {
  links = new Map(); sweep = null;
  /** @param room gives the live RoomCore, making one if needed */
  async handle(q, room) {
    let m; try { const t = await q.text(); if (t.length > 1.2e6) return none(413); m = JSON.parse(t); } catch { return none(400); } if (!m || typeof m !== 'object') return none(400);
    if (m.mode === 'stream') return this.stream(m, room());
    if (m.mode === 'poll' && !m.id) { const L = this.open('poll', room()); this.join(L, m); return this.answer(L, `#${L.id}\n`); }
    const L = this.links.get(m.id); if (!L) return none(410); L.seen = Date.now();
    if (m.mode === 'poll') return this.poll(L, m);
    if (m.mode === 'shut') { this.drop(L); return none(204); }
    if (m.mode === 'send' && Array.isArray(m.m)) { m.m.slice(0, 60).forEach((t, i) => { const n = m.n + i; if (n === L.got) { L.got++; L.core.message(L.c, t); } }); return none(204); } // a repeated request is counted once
    return none(400);
  }
  open(kind, core) {
    const L = { id: crypto.randomUUID(), kind, core, out: [], base: 0, got: 0, done: false, ctl: null, wake: null, last: 0, seen: Date.now(), c: null };
    L.c = { send: (t) => { if (L.done) return; if (L.ctl) this.write(L, t); else { L.out.push(t); L.wake?.(); } }, close: () => { if (L.done) return; L.done = true; if (L.ctl) { this.links.delete(L.id); try { L.ctl.close(); } catch { /* already gone */ } } L.wake?.(); } };
    this.links.set(L.id, L); this.sweep ??= setInterval(() => { const now = Date.now(); for (const z of [...this.links.values()]) if (now - z.seen > IDLE[z.kind]) this.drop(z); if (!this.links.size) { clearInterval(this.sweep); this.sweep = null; } }, 10000); return L;
  }
  write(L, t) { try { L.ctl.enqueue(enc.encode(t + '\n')); } catch { this.drop(L); } }
  join(L, m) { L.core.join(L.c, { pid: m.pid, v: m.v, name: m.name, create: m.create ? '1' : '', hero: m.hero }); }
  drop(L) { this.links.delete(L.id); L.core.leave(L.c); L.c.close(); }
  stream(m, core) {
    const L = this.open('stream', core), body = new ReadableStream({ start: (c) => { L.ctl = c; }, cancel: () => this.drop(L) }); this.write(L, `#${L.id}\n${PAD}`); this.join(L, m); return new Response(body, { headers: HEAD });
  }
  async poll(L, m) {
    const n = Math.max(0, Math.min(L.out.length, (m.after | 0) - L.base)); L.out.splice(0, n); L.base += n; L.wake?.(); // only what the player has confirmed is forgotten
    if (!L.out.length && !L.done) await new Promise((r) => { const t = setTimeout(r, HOLD), w = () => { clearTimeout(t); if (L.wake === w) L.wake = null; r(); }; L.wake = w; });
    const early = L.last + GAP - Date.now(); if (early > 0 && !L.done) await wait(early); return this.answer(L, '');
  }
  answer(L, head) { L.last = L.seen = Date.now(); const t = head + L.out.map((z) => z + '\n').join('') + (L.done ? '!\n' : ''); return new Response(t || '\n', { headers: HEAD }); }
}
