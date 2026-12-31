// The shortest way between players. Everybody meets in the room at Cloudflare; from there each guest tries to reach the host
// directly, browser to browser (WebRTC). In the same city that takes a few milliseconds instead of a trip to another country and back.
// If everybody has such a line when a match starts, the match runs in the host's browser (host.js). If not, it runs at Cloudflare
// as before. Somebody who joins later without a direct line is served through the room.
const STUN = { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }; let help = null; // help: relays from the room (server/ice.mjs), if it has any
const nap = ms => new Promise(r => setTimeout(r, ms));
class Peer { // one line to one other browser
  constructor(sig, on, first) {
    this.sig = sig; this.on = on; this.wait = []; this.took = []; this.rtt = null; this.ch = null; this.dead = false; const pc = this.pc = new RTCPeerConnection({ iceServers: help ? [STUN, ...help] : [STUN] }); pc.onicecandidate = e => { if (e.candidate) sig({ c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.end(); }; if (first) { this.use(pc.createDataChannel('game')); pc.setLocalDescription().then(() => sig({ s: pc.localDescription.toJSON() })).catch(() => this.end()); } else pc.ondatachannel = e => this.use(e.channel);
  }
  async hear(d) { const pc = this.pc; try { if (d.s) { await pc.setRemoteDescription(d.s); for (const c of this.wait.splice(0)) await pc.addIceCandidate(c); if (d.s.type === 'offer') { await pc.setLocalDescription(); this.sig({ s: pc.localDescription.toJSON() }); } } else if (d.c) { if (pc.remoteDescription) await pc.addIceCandidate(d.c); else this.wait.push(d.c); } } catch { /* a line that does not come up is simply not used */ } }
  use(ch) {
    this.ch = ch; const beat = () => this.send(JSON.stringify({ t: 'hi', at: performance.now() })); ch.onopen = () => { this.last = performance.now(); beat(); this.tick = setInterval(() => { if (performance.now() - this.last > 6000) this.end(); else beat(); }, 700); this.on.open?.(); };
    ch.onmessage = e => { this.last = performance.now(); const t = e.data; if (t.startsWith('{"t":"hi"')) { this.send('{"t":"ho"' + t.slice(9)); return; } if (t.startsWith('{"t":"ho"')) { this.took.push(performance.now() - JSON.parse(t).at); if (this.took.length > 7) this.took.shift(); this.rtt = [...this.took].sort((a, b) => a - b)[this.took.length >> 1]; if (this.took.length > 2) this.on.rtt?.(this.rtt); return; } this.on.msg?.(t); }; ch.onclose = () => this.end();
  }
  get open() { return !this.dead && this.ch?.readyState === 'open'; }
  send(t) { if (this.open) try { this.ch.send(t); } catch { /* closing */ } }
  end() { if (this.dead) return; this.dead = true; clearInterval(this.tick); try { this.pc.close(); } catch { /* gone */ } this.on.end?.(); }
}

export class Direct {
  /** net: the way to the room. hear(message): something from a match that runs in a browser. */
  constructor(net, hear) { this.net = net; this.hear = hear; this.peers = new Map(); this.r = null; this.seat = -1; this.work = null; this.via = new Set(); this.inside = false; this.tries = 0; this.lag = 0; this.said = undefined; this.ways = 0; this.off = /[?&]direct=off/.test(location.search); /* read once: the address changes when a room opens */ this.can = typeof RTCPeerConnection === 'function' && !this.off; }
  get hosting() { return !!this.work; }
  /** The room says which relays there are, if any. */
  ice(s) { help = Array.isArray(s) ? s : null; this.told = true; }
  /** Is my match in a browser rather than at Cloudflare? */
  get on() { return this.hosting || this.inside; }
  /** The room was described. */
  room(r, seat) {
    this.r = r; this.seat = seat; if (!r) { this.close(); return; } const host = r.host === seat, S = r.seats;
    if (this.hosting) { S.forEach((s, k) => { if (k !== seat && !s && this.known.has(k)) { this.known.delete(k); this.via.delete(k); this.work.postMessage({ o: 'out', k }); this.drop(k); } }); if (r.away !== seat) this.net.send({ t: 'away', on: true }); return; }
    if (host) { for (const k of [...this.peers.keys()]) if (!S[k]) this.drop(k); return; }
    for (const k of [...this.peers.keys()]) if (k !== r.host) this.drop(k); if (this.inside && r.away === null) { this.inside = false; this.hear({ t: 'gone' }); } // whoever ran the match is no longer there
    if (S[r.host]?.on && this.can && !this.peers.has(r.host) && !this.trying) this.reach(r.host); if (r.away !== null && r.away !== seat && !this.inside && !this.asked) this.enter();
  }
  async reach(k) { // a guest calls the host, a few times
    this.trying = true; for (let q = 0; q < 15 && !this.told; q++) await nap(100); for (let i = 0; i < 4 && this.r && this.r.host === k && this.seat !== k && !this.peers.get(k)?.open; i++) { if (i) await nap(1500 * i); if (!this.r || this.r.host !== k || this.seat === k) break; this.drop(k); const p = new Peer(d => this.net.send({ t: 'sig', to: k, d }), { open: () => { this.tries = 0; if (this.inside && this.slow) this.hello(); }, msg: t => this.got(t), rtt: v => this.tell(v), end: () => { if (this.peers.get(k) !== p) return; this.peers.delete(k); this.tell(null); if (this.inside) this.hello(); if (this.r && !this.trying) this.reach(k); } }, true); this.peers.set(k, p); for (let q = 0; q < 50 && !p.open && !p.dead; q++) await nap(100); if (p.open) break; } this.trying = false;
  }
  tell(v) { const q = v === null ? null : Math.round(v); if (q === this.said || q !== null && this.said != null && Math.abs(q - this.said) < Math.max(4, this.said * .25)) return; this.said = q; this.net.send({ t: 'line', ms: q }); }
  /** A message about lines, from the room. */
  sig(from, d) {
    if (!this.r || !d) return; let p = this.peers.get(from); if (d.s?.type === 'offer') { if (this.r.host !== this.seat || !this.can) return; this.drop(from); const n = p = new Peer(q => this.net.send({ t: 'sig', to: from, d: q }), { msg: t => this.guest(from, t, false), end: () => { if (this.peers.get(from) === n) { this.peers.delete(from); if (this.hosting && !this.via.has(from)) this.work.postMessage({ o: 'off', k: from }); } } }, false); this.peers.set(from, p); } p?.hear(d);
  }
  relay(from, t) { if (this.hosting) this.guest(from, t, true); else if (this.inside) this.got(t); }
  drop(k) { const p = this.peers.get(k); if (!p) return; this.peers.delete(k); p.end(); }

  // ---------- the host's side
  /** Does everybody here have a direct line to me? */
  ready() { return !!this.r && this.r.host === this.seat && typeof Worker === 'function' && !this.off && this.r.seats.every((s, k) => !s || !s.on || k === this.seat || this.peers.get(k)?.open); }
  start() {
    const r = this.r, me = this.seat, seats = r.seats.map(s => s && s.on ? { name: s.name, hero: s.hero, team: s.team } : null); this.stop(); let w; try { w = new Worker(new URL('./host.js', import.meta.url), { type: 'module' }); } catch { return false; } this.work = w; this.known = new Set(seats.map((s, k) => s ? k : -1).filter(k => k >= 0)); this.via.clear();
    w.onmessage = ({ data: [k, t] }) => { if (this.work !== w) return; if (k === me) this.late(() => this.hear(JSON.parse(t), t)); else if (this.via.has(k)) this.net.send({ t: 'via', to: k, d: t }); else this.peers.get(k)?.send(t); if (k === me && t.startsWith('{"t":"end"')) this.stop(true); };
    w.onerror = () => { if (this.work === w) { this.stop(); this.hear({ t: 'gone' }); } }; this.net.send({ t: 'away', on: true }); w.postMessage({ o: 'open', code: r.code, drill: !!r.drill, set: r.set, host: me, seats }); return true;
  }
  stop(over) { const w = this.work; if (!w) return; this.work = null; setTimeout(() => w.terminate(), over ? 300 : 0); this.net.send({ t: 'away', on: false }); }
  guest(k, t, via) { // something from a guest: into the match
    if (!this.hosting) return; if (via) this.via.add(k); else this.via.delete(k); if (t.startsWith('{"t":"in"')) { const s = this.r.seats[k]; if (!s) return; this.known.add(k); this.work.postMessage({ o: 'in', k, p: { name: s.name, hero: s.hero, team: s.team } }); return; } this.work.postMessage({ o: 'msg', k, t });
  }

  // ---------- a guest's side
  async enter() { this.asked = true; for (let i = 0; i < 30 && this.r && this.r.away !== null && !this.peers.get(this.r.host)?.open; i++) await nap(100); this.asked = false; if (this.r && this.r.away !== null && !this.inside) { this.inside = true; this.hello(); } }
  /** Take my place in the match, by whichever way is open now. */
  hello() { this.slow = !this.peers.get(this.r?.host)?.open; this.send({ t: 'in' }, true); }
  got(t) { const m = JSON.parse(t); if (m.t === 'full') this.inside = true; if (!this.inside) return; if (m.t === 'pong') { this.pong = performance.now() - m.at; return; } this.late(() => this.hear(m, t)); if (m.t === 'end') this.inside = false; }
  /** From my hands into the match. */
  send(m) { this.late(() => { const t = JSON.stringify(m); if (this.hosting) { this.work.postMessage({ o: 'msg', k: this.seat, t }); return; } const p = this.r && this.peers.get(this.r.away ?? this.r.host); if (p?.open) p.send(t); else this.net.send({ t: 'via', d: t }); }); }
  /** How long there and back, in ms. */
  get rtt() { if (this.hosting) return this.lag; const p = this.r && this.peers.get(this.r.host); return (p?.open ? p.rtt ?? 0 : (this.net.rtt || 0) * 2) + this.lag; }
  get wayName() { return this.hosting ? 'here' : this.peers.get(this.r?.host)?.open ? 'direct' : 'via'; }
  /** The practice arena can make the line slower on purpose. */
  late(f) { if (!this.lag) { f(); return; } const now = performance.now(), key = f, t = Math.max(this.lastT || 0, now + this.lag / 2 * (1 + Math.random() * .15)); this.lastT = t; setTimeout(key, t - now); }
  close() { this.stop(); for (const k of [...this.peers.keys()]) this.drop(k); this.inside = this.asked = this.trying = false; this.said = undefined; this.via.clear(); this.r = null; this.lag = 0; }
}
