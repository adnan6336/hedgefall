// A match that runs in the room, shown here. Three clocks matter:
//  - my own hero runs ahead: every key press moves him at once, and each report from the room is used to correct him;
//  - everyone else is shown a moment late, so their movement can be drawn as a smooth line between two reports;
//  - things I caused (hits, arrows) are shown the moment the room confirms them.
import { Sim, ITEM, SIEGE } from './sim.js'; import { SKILLS } from './rules.js';
import { packIn, readIn, heroIn, meIn, dropIn, lookIn, TICK } from './wire.js';
const lerp = (a, b, t) => a + (b - a) * t, turn = (a, b, t) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * t; };
const MINE = new Set(['act', 'swing', 'shoot', 'cancel']); // what my own screen may announce before the room does

class Mirror extends Sim {
  constructor(o, me) { super(o); this.me = me; this.live = false; this.said = []; this.ghosts = []; this.events = []; this.saidN = 0; this.swungN = 0; /* every act has a number, the same here and in the room: this is how far my screen has shown them */ this.lag = .15; this.slack = .1; /* begin a hair later than the room would, so the two agree */ }
  ev(t, o) { if (!this.live || !MINE.has(t)) return; if (t === 'act') { if (o.n <= this.saidN) return; this.saidN = o.n; } else if (t === 'swing') { if (o.c <= this.swungN) return; this.swungN = o.c; } this.said.push({ t, ...o }); }
  /** Others are shown a moment late. For my own orders, reckon with where they are by now. */
  where(o) { if (o.vx === undefined || o === this.heroes[this.me]) return o; const q = Math.min(.3, this.lag * .85), x = o.x + o.vx * q, z = o.z + o.vz * q; return this.free(x, z, .3) ? { x, z } : o; }
  lose() {} deal() {}
  pickups() {} use() {} hurt() { return 0; } unveil(h) { h.invis = 0; } area() {} smash() {} blast() {} gain() {} stepSiege() {} burstShell(h) { h.shell = 0; if (h.act && h.act.k === 'e') h.act = null; }
  fire(h, a) { // only what carries or shows my own hero; damage is the room's business
    const k = h.key + '.' + a.k; if (a.k === 'atk') {
      const A = h.b.atk; h.invis = 0; h.guard = 0; if (!this.live) return; if (A.melee) { this.ev('swing', { id: h.id, n: 0, aim: a.aim, c: h.combo }); return; }
      const o = this.find(a.tg); if (!o || this.ghosts.some(g => g.c === h.combo)) return; const d = Math.max(.5, Math.hypot(o.x - h.x, o.z - h.z) - .7), v = d / (d / A.v + Math.min(.25, this.rtt || 0)), g = { id: 'g' + this.uid++, owner: h.id, kind: A.kind, x: h.x + Math.sin(a.aim) * .7, z: h.z + Math.cos(a.aim) * .7, vx: Math.sin(a.aim) * v, vz: Math.cos(a.aim) * v, v, to: a.tg, left: 1, age: 0, sid: 0, c: h.combo }; this.ghosts.push(g); this.ev('shoot', { id: h.id, s: g.id, kind: A.kind }); return; // it travels a little slower here, so it arrives together with the news that it has hit
    }
    if (k === 'gnomon.q') this.skip(h, a); else if (k === 'tatters.e') this.leap(h, a.aim); else if (k === 'fathom.q') h.hold = .5; else if (k === 'flick.e') h.hold = .3; else if (k === 'fathom.e') h.bub = this.sk(h, 'e').t; else if (k === 'neva.r') { h.winter = this.sk(h, 'r').t; h.cd.atk = 0; } else if (k === 'flick.q') h.invis = this.sk(h, 'q').t; else if (k === 'flick.r') h.act = { k: 'cuts', t: 0, w: 9, d: 1.6, mv: 0, aim: a.aim, done: true }; 
    else if (k === 'rollo.q') { h.act = null; this.roll(h, a.aim); } else if (k === 'rollo.e') h.shell = this.sk(h, 'e').t; else if (k === 'rollo.r') { const K = this.sk(h, 'r'), d = Math.hypot(a.px - h.x, a.pz - h.z), q = d > K.range ? K.range / d : 1; this.hop(h, h.x + (a.px - h.x) * q, h.z + (a.pz - h.z) * q, K.air); h.untouch = K.air * .8; } else if (k === 'digby.e') { h.act = null; this.dig(h, a.aim); } else if (k === 'saffi.e') h.spin = this.sk(h, 'e').t;
    else if (a.k === 'item') { const it = a.item; if (it === 'boots') { h.haste = ITEM.boots.t; h.slowT = h.root = 0; } else if (it === 'shove') this.shove(h, a.aim); else if (it === 'ghost') { h.phase = ITEM.ghost.t; h.root = 0; } else if (it === 'cloak') h.invis = ITEM.cloak.t; else if (it === 'fury') h.fury = ITEM.fury.t; if (this.live) h.item = null; }
  }
  mine(v, dt, ord) { // one tick of my hero, by the same rules and the same orders the room uses
    const h = this.heroes[this.me], u = ord.read(h, v, dt); for (const k of ['q', 'e', 'r']) if (u['u' + k]) this.raise(h, k); this.stepHero(h, u, dt); for (const z of this.zones) if (z.kind === 'whirl' && this.heroes[z.owner].team !== h.team && h.guard <= 0 && !h.run && Math.hypot(z.x - h.x, z.z - h.z) < z.r + h.r) this.drag(z, h, dt);
    if (this.solidBody(h)) for (const o of this.heroes) if (o !== h && this.solidBody(o)) { const dx = h.x - o.x, dz = h.z - o.z, d = Math.hypot(dx, dz) || .01, q = h.r + o.r, w = o.team === h.team ? .3 : .5; if (d < q) this.move(h, dx / d * (q - d) * w, dz / d * (q - d) * w, h.r); }
  }
}

export class Online {
  constructor(net, m, app) {
    this.net = net; this.app = app; this.me = m.me; this.S = new Mirror({ seed: 1, mode: m.b.mode, length: m.b.len, goal: m.b.goal, wipes: m.b.need, heroes: m.w.map(w => ({ key: w.key, name: w.name, bot: w.bot, team: w.team })) }, m.me);
    this.snaps = []; this.seq = 1 + Math.floor(performance.now() * .06); this.pend = []; this.out = []; this.due = []; this.off = []; this.delay = .1; this.rt = null; this.acked = 0; this.quiet = 0; this.stat = { fix: 0 }; this.late = []; this.ahead = 0; this.aimed = new Set(); /* shots on their way to me */ this.base = performance.now() / 1000 - m.b.T / 1000;
    const S = this.S; S.drops = m.b.dn.map(dropIn); this.adopt(m.b); m.b.h.forEach((a, i) => heroIn(S.heroes[i], a, true)); S.t = m.b.T / 1000; this.latest = { ...m.b, my: m.my, at: performance.now() / 1000 }; meIn(S.heroes[this.me], m.my); S.heroes[this.me].ox = S.heroes[this.me].oz = 0;
  }
  /** Who plays whom. True when a hero or a side changed, which only happens in the practice arena. */
  names(w) { let fresh = false; w.forEach((q, i) => { const h = this.S.heroes[i]; h.name = q.name; h.bot = q.bot; if (h.key !== q.key || h.team !== q.team) { this.S.recast(h, q.key); h.team = q.team; fresh = true; if (i === this.me) this.fresh = false; /* the last report still speaks of the old hero: if he was digging, the new one cannot carry on with that */ } }); return fresh; }
  /** In the practice arena: from now on my hands move another hero. Everybody goes on from exactly where my screen shows him. */
  turn(m) {
    const S = this.S, a = S.heroes[this.me], b = S.heroes[m.me], N = this.latest, at = h => [h.x + (h.ox || 0), h.z + (h.oz || 0)], from = [[a, at(a)], [b, at(b)]];
    for (const e of this.due) this.own(e, this.late); this.due = []; S.ghosts = S.ghosts.filter(g => g.sid); this.me = S.me = b.id; this.pend = []; this.out = []; this.aimed.clear(); this.ahead = 0; this.fresh = this.wasHit = false; this.names(m.w);
    heroIn(a, N.h[a.id], true); a.line = []; a.item = a.peek = null; heroIn(b, N.h[b.id], true); meIn(b, m.my); S.saidN = S.swungN = b.combo; this.latest = { ...N, my: m.my }; this.world(0, this.late);
    for (const [h, [x, z]] of from) { h.ox = x - h.x; h.oz = z - h.z; if (Math.hypot(h.ox, h.oz) > 6) h.ox = h.oz = 0; } this.ease = performance.now() + 900; // what is shown of me runs ahead and of others behind: the difference melts away
  }
  driven(h) { return h.dead > 0 || h.froz || !!h.pull || h.act && h.act.k === 'cuts'; } // the room carries me; do not guess

  /** Whom have I clicked on? The room then tells me what he can do right now. id: -1 for nobody. */
  watch(id) { this.net.send({ t: 'look', i: id }); }
  report(b) { // a report arrived
    const now = performance.now() / 1000, T = b.T / 1000; b.at = now; if (b.v) { const q = lookIn(b.v), h = this.S.heroes[q.id]; if (h) h.peek = { ...q, at: now }; } for (const q of b.s) if (q[9] === this.me + 1) this.aimed.add(q[0]); if (this.aimed.size > 60) this.aimed.clear(); this.latest = b; this.snaps.push(b); while (this.snaps.length > 90) { const o = this.snaps.shift(); if (!o.seen) { this.finds(o); if (o.e && o.e.some(e => e.t === 'over')) this.S.over = true; } } if (this.due.length > 60) this.due = []; this.fresh = true;
    this.off.push(now - T); if (this.off.length > 90) this.off.shift(); const s = [...this.off].sort((a, z) => a - z), lo = s[0], hi = s[Math.floor(s.length * .95)]; this.base = lo; const want = Math.min(.45, Math.max(.055, .045 + (hi - lo) * 1.15)); this.delay += (want - this.delay) * (want > this.delay ? .25 : .02);
    if (b.e) { const wait = []; for (const e of b.e) { const own = e.id === this.me && e.t !== 'level' || e.src === this.me && e.t === 'hurt' || (e.t === 'shotend' || e.t === 'miss') && this.S.ghosts.some(g => g.sid === e.s) || e.t === 'shotend' && this.aimed.has(e.s); (own ? this.due : wait).push(e); } b.e = wait; }
  }
  server() { return performance.now() / 1000 - this.base; } // the room's clock, as best we know

  tick(u) { // 60 times a second
    const S = this.S, h = S.heroes[this.me], dt = TICK; S.said = [];
    // 1. correct my hero with the newest report, then replay what the room had not seen yet
    if (this.fresh) { this.fresh = false; this.correct(h); } S.now = this.server();
    // 2. this tick's hands: shown now, sent in a moment
    const a = packIn(u), v = readIn(a); this.seq++; this.pend.push([this.seq, v]); if (this.pend.length > 90) this.pend.shift(); this.out.push(a); const hot = v.q || v.e || v.r || v.item || v.use || v.uq || v.ue || v.ur || v.cmd || v.hit && !this.wasHit; this.wasHit = v.hit; if (hot || this.out.length >= 3) this.flush();
    this.app.view.snap(); if (!this.driven(h) && !S.over) { S.live = true; S.rtt = (this.net.rtt || 0) / 1000; S.mine(v, dt, this.app.orders); S.live = false; }
    const k = Math.exp(-(11 - 6 * Math.min(1, Math.max(0, S.rtt - .12) * 4)) * dt); h.ox *= k; h.oz *= k; /* the longer the line, the softer the corrections */ if (this.S.mode === 'drill') for (const q of S.heroes) if (q !== h && (q.ox || q.oz)) { q.ox *= k; q.oz *= k; }
    // 3. everyone else, a moment ago
    const ev = [...this.late, ...S.said]; this.late = []; this.world(dt, ev); for (const e of this.due) this.own(e, ev); this.due = []; this.fly(dt); return ev;
  }
  flush() { if (!this.out.length) return; this.net.send({ t: 'i', n: this.seq - this.out.length + 1, u: this.out, ...(this.S.mode === 'drill' ? { h: this.me } : {}) }); this.out = []; }
  correct(h) {
    const S = this.S, b = this.latest, x = h.x, z = h.z, was = this.driven(h); heroIn(h, b.h[this.me], false); meIn(h, b.my); if (b.my[15]) this.app.orders.take(b.my[15]); S.lag = Math.min(.5, Math.max(0, b.T / 1000 + this.pend.length * TICK - (this.rt ?? b.T / 1000))); this.acked = b.a; while (this.pend.length && this.pend[0][0] <= b.a) this.pend.shift();
    if (!this.driven(h)) for (const [, u] of this.pend) { S.mine(u, TICK, this.app.orders); }
    // an act that the room began before I did, or one that only came up while replaying, still has to be seen; one that never happened does not count
    if (h.combo >= S.saidN) this.ahead = 0; else if (++this.ahead > 5) { this.ahead = 0; S.saidN = h.combo; S.swungN = Math.min(S.swungN, h.combo); } if (h.combo > S.saidN) { S.saidN = h.combo; const c = h.act; if (c && !c.done && c.k !== 'cuts') this.late.push({ t: 'act', id: h.id, k: c.k, n: h.combo, wind: Math.max(.05, c.w - c.t), item: c.item, aim: c.aim }); }
    const ex = x - h.x + h.ox, ez = z - h.z + h.oz, d = Math.hypot(ex, ez); this.stat.fix = Math.max(this.stat.fix * .98, Math.hypot(x - h.x, z - h.z)); if (d < 2.6 || d < 6 && performance.now() < this.ease /* see turn() */ || was && d < 3.5) { h.ox = ex; h.oz = ez; } else h.ox = h.oz = 0;
  }
  own(e, ev) { // something I did or that happened to me
    const S = this.S; if (e.t === 'act') { if (e.n <= S.saidN) return; S.saidN = e.n; } else if (e.t === 'cancel') { if (e.n < S.saidN) return; } else if (e.t === 'swing') { if (e.c <= S.swungN) { if (!e.n) return; e = { ...e, t: 'landed' }; } else S.swungN = e.c; }
    else if (e.t === 'shoot' && !e.f && e.kind === S.heroes[this.me].b.atk.kind) { const g = S.ghosts.find(q => !q.sid && q.c === e.c); S.ghosts = S.ghosts.filter(q => q.sid || q.c >= e.c); if (g) { g.sid = e.s; return; } } else if (e.t === 'shotend') { const g = S.ghosts.find(q => q.sid === e.s); if (g) S.ghosts.splice(S.ghosts.indexOf(g), 1); this.aimed.delete(e.s); } else if (e.t === 'miss' && e.s) { const g = S.ghosts.find(q => q.sid === e.s); if (g) g.to = null; }
    ev.push(e);
  }
  adopt(b) { // the slow-changing things, exactly as reported
    const S = this.S, w = b.w, set = (L, n, f) => L.forEach((v, i) => f(v, !!(n >> i & 1))); set(S.chests, w[0], (c, on) => c.open = on); set(S.pots, w[1], (p, on) => p.alive = on); set(S.gourds, w[2], (g, on) => g.alive = on); set(S.pears, w[3], (p, on) => p.alive = on); set(S.gourds, w[4], (g, on) => g.fuse = on ? g.fuse || .2 : 0); S.gates.forEach((g, i) => g.shut = w[5 + i] / 100);
    S.ice = b.i.map(q => ({ id: q[0], x: q[1] / 100, z: q[2] / 100, r: .62, t: q[3] / 100, life: q[4] / 100 })); S.decoys = b.d.map(q => ({ id: q[0], owner: q[1], x: q[2] / 100, z: q[3] / 100, yaw: q[4] / 100, t: q[5] / 100, kind: q[6] ? 'turret' : 'straw', r: .5, life: S.heroes[q[1]] ? S.sk(S.heroes[q[1]], q[6] ? 'q' : 'e').t : 9, hp: 1 }));
    if (b.W) { S.wipes = b.W; S.last = !!b.L; } if (b.tw) { b.tw.forEach((v, i) => { const t = S.towers[i]; if (v < t.hp) t.sore = S.t; t.hp = v; t.alive = v > 0; }); S.waveT = b.wt / 100; this.march(b); }
  }
  march(b) { // soldiers: where they were at this report, and how fast they were going
    const S = this.S, T = b.T / 1000, was = this.sq ||= new Map(), now = new Map(); for (const a of b.k) { const x = a[2] / 20, z = a[3] / 20; let t = was.get(a[0]); if (!t) { const bow = !!(a[1] & 2); t = { id: a[0], team: a[1] & 1, bow, r: (bow ? SIEGE.bow : SIEGE.foot).r, max: 100, x, z, vx: 0, vz: 0, hop: a[0] % 7 / 7, yaw: a[4] / 20 }; } else { const d = Math.max(.05, T - t.T); t.vx = (x - t.sx) / d; t.vz = (z - t.sz) / d; if (Math.hypot(t.vx, t.vz) > 6) t.vx = t.vz = 0; } t.sx = x; t.sz = z; t.T = T; t.sy = a[4] / 20; t.hp = a[5]; now.set(t.id, t); } this.sq = now; S.troops = [...now.values()];
  }
  world(dt, ev) {
    const S = this.S, L = this.snaps, goal = this.server() - this.delay; if (this.rt === null || Math.abs(goal - this.rt) > .6) this.rt = goal; else this.rt += dt * (1 + Math.max(-.12, Math.min(.12, (goal - this.rt) * 2.5)));
    const rt = this.rt; let late = false; while (L.length > 1 && L[1].T / 1000 <= rt || L.length && !L[0].seen && L[0].T / 1000 <= rt) { if (!L[0].seen) { this.pass(L[0], ev, rt); continue; } L.shift(); if (!L[0].seen) this.pass(L[0], ev, rt); if (++late > 80) break; }
    const A = L[0]; if (!A) return; const B = L[1], ta = A.T / 1000, seen = A.seen, tb = B ? B.T / 1000 : ta, k = seen && B ? Math.max(0, Math.min(1, (rt - ta) / (tb - ta || 1))) : 0, more = !B && seen ? Math.min(.12, Math.max(0, rt - ta)) : 0; if (!seen) return;
    S.heroes.forEach((h, i) => { if (i === this.me) return; const a = A.h[i], b = B ? B.h[i] : a, far = Math.hypot(b[0] - a[0], b[1] - a[1]) > 170; h.x = far ? a[0] / 100 : lerp(a[0], b[0], k) / 100 + a[3] / 100 * more; h.z = far ? a[1] / 100 : lerp(a[1], b[1], k) / 100 + a[4] / 100 * more; h.yaw = turn(a[2] / 100, b[2] / 100, k); h.vx = lerp(a[3], b[3], k) / 100; h.vz = lerp(a[4], b[4], k) / 100; });
    const me = S.heroes[this.me]; if (this.driven(me) && !me.dead) { me.x = this.latest.my[0] / 1000; me.z = this.latest.my[1] / 1000; }
    S.mobs.forEach((m, i) => { const a = A.m[i], b = B ? B.m[i] : a; m.alive = !!a; if (!a) return; const q = b || a, hop = Math.hypot(q[0] - a[0], q[1] - a[1]) > 200; m.x = hop ? a[0] / 100 : lerp(a[0], q[0], k) / 100; m.z = hop ? a[1] / 100 : lerp(a[1], q[1], k) / 100; m.yaw = turn(a[2] / 100, q[2] / 100, k); m.hop = q[3] < a[3] ? a[3] / 100 : lerp(a[3], q[3], k) / 100; m.max = 100; m.hp = a[4] || 100; });
    if (A.g) { const a = A.g, b = B && B.g || a, g = S.gold ||= { gold: true, alive: true, hop: 0 }; g.x = lerp(a[0], b[0], k) / 100; g.z = lerp(a[1], b[1], k) / 100; g.yaw = turn(a[2] / 100, b[2] / 100, k); g.hop = b[3] < a[3] ? a[3] / 100 : lerp(a[3], b[3], k) / 100; g.r = .5; g.max = 100; g.hp = a[4]; } else S.gold = null;
    // shots, throws and zones: mine and those on their way to me from the newest report, the rest from the shown moment
    const N = this.latest, dn = Math.min(.15, S.now - N.T / 1000), da = Math.min(.15, rt - ta), hide = new Set(S.ghosts.map(g => g.sid)), own = q => q[2] === this.me || q[9] === this.me + 1, pick = (key, f) => { const out = []; for (const q of A[key]) if (key === 's' ? !own(q) : q[2] !== this.me) out.push(f(q, da)); for (const q of N[key]) if (key === 's' ? own(q) : q[2] === this.me) out.push(f(q, dn)); return out; };
    S.shots = pick('s', (q, d) => ({ id: q[0], kind: q[1], owner: q[2], x: q[3] / 100 + (q[7] ? 0 : q[5] / 100 * d), z: q[4] / 100 + (q[7] ? 0 : q[6] / 100 * d), vx: q[5] / 100, vz: q[6] / 100, back: !!q[7], frost: !!q[8], at: q[9] - 1 })).filter(q => !hide.has(q.id)); { const m = N.h[this.me], ox = me.x + (me.ox || 0) - m[0] / 100, oz = me.z + (me.oz || 0) - m[1] / 100; for (const q of S.shots) if (q.at === this.me) { const w = Math.max(0, 1 - Math.hypot(q.x - m[0] / 100, q.z - m[1] / 100) / 8); q.x += ox * w; q.z += oz * w; } } /* I am a moment ahead of the room: bend what follows me towards where I am drawn */ for (const g of S.ghosts) S.shots.push(g);
    S.lobs = pick('l', (q, d) => ({ id: q[0], kind: q[1], owner: q[2], x0: q[3] / 100, z0: q[4] / 100, x1: q[5] / 100, z1: q[6] / 100, t: Math.min(q[8] / 100, q[7] / 100 + d), d: q[8] / 100 }));
    S.zones = pick('z', (q, d) => ({ id: q[0], kind: q[1], owner: q[2], x: q[3] / 100, z: q[4] / 100, r: q[5] / 100, t: q[6] / 100 + d, life: q[7] / 100, a0: q[8] / 100, follow: !!q[9] }));
    for (const z of S.zones) if (z.kind === 'wave') { const v = SKILLS.wick.r.v * (z.owner === this.me ? dn : da); z.x += Math.sin(z.a0) * v; z.z += Math.cos(z.a0) * v; }
    { const e = 1 - Math.exp(-12 * dt); for (const t of S.troops) { const d = Math.max(0, Math.min(.25, rt - t.T)); t.x += (t.sx + t.vx * d - t.x) * e; t.z += (t.sz + t.vz * d - t.z) * e; t.yaw = turn(t.yaw, t.sy, e); t.hop += dt * Math.hypot(t.vx, t.vz) * .75; } if (S.waveT > 0) S.waveT -= dt; }
    for (const d of S.drops) d.t += dt;
    for (const q of S.ice) q.t += dt; for (const q of S.decoys) q.t += dt; S.t = S.now;
  }
  finds(b) { const S = this.S; if (b.dn) for (const d of b.dn) S.drops.push(dropIn(d)); if (b.dx) { const x = new Set(b.dx); S.drops = S.drops.filter(d => !x.has(d.id)); } }
  pass(b, ev, rt) { // the shown moment reaches this report
    b.seen = true; const S = this.S; this.adopt(b); this.finds(b);
    b.h.forEach((a, i) => { if (i !== this.me) { const h = S.heroes[i]; heroIn(h, a, true); } }); if (b.e && rt - b.T / 1000 < 1) for (const e of b.e) { if (e.t === 'over') { S.over = true; } ev.push(e); } else if (b.e && b.e.some(e => e.t === 'over')) S.over = true;
  }
  fly(dt) { // my arrows, drawn before the room knows about them
    const S = this.S; for (const g of S.ghosts) {
      g.age += dt; if (g.left <= 0) continue; const o = g.to && S.find(g.to), m = o && o.x !== undefined ? o : null; if (m) { g.tx = m.x; g.tz = m.z; } if (g.tx === undefined) { g.left = 0; continue; } const dx = g.tx - g.x, dz = g.tz - g.z, d = Math.hypot(dx, dz) || .01, s = g.v * dt; g.vx = dx / d * g.v; g.vz = dz / d * g.v; if (d <= s + .5) g.left = 0; else { g.x += dx / d * s; g.z += dz / d * s; }
    } for (const g of S.ghosts) if (g.left <= 0) { g.x = 999; g.vx = g.vz = 0; } S.ghosts = S.ghosts.filter(g => g.age < 2.5);
  }
}
