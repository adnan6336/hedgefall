// A match that runs in the room, shown here. Three clocks matter:
//  - my own hero runs ahead: every key press moves him at once, and each report from the room is used to correct him;
//  - everyone else is shown a moment late, so their movement can be drawn as a smooth line between two reports;
//  - things I caused (hits, arrows) are shown the moment the room confirms them.
import { Sim, HEROES } from './sim.js';
import { packIn, readIn, heroIn, meIn, dropIn, TICK } from './wire.js';
const lerp = (a, b, t) => a + (b - a) * t, turn = (a, b, t) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * t; };
const MINE = new Set(['act', 'swing', 'shoot']); // what my own screen may announce before the room does

class Mirror extends Sim {
  constructor(o, me) { super(o); this.me = me; this.live = false; this.out = []; this.ghosts = []; this.events = []; this.guess = {}; }
  ev(t, o) { if (this.live && MINE.has(t)) { this.out.push({ t, ...o }); if (t === 'act') this.guess[o.k] = 1.6; } }
  pickups() {} use() {} hurt() { return 0; } unveil(h) { h.invis = 0; }
  fire(h, a) { // only what carries or shows my own hero; damage is the room's business
    const k = h.key + '.' + a.k; if (a.k === 'atk') { const A = h.b.atk; h.invis = 0; h.guard = 0; if (!this.live) return; if (A.melee) this.ev('swing', { id: h.id, n: 0, aim: a.aim }); else { const v = A.v, g = { id: 'g' + this.uid++, owner: h.id, kind: A.kind, x: h.x + Math.sin(a.aim) * .7, z: h.z + Math.cos(a.aim) * .7, vx: Math.sin(a.aim) * v, vz: Math.cos(a.aim) * v, left: A.range, age: 0, sid: 0 }; this.ghosts.push(g); this.ev('shoot', { id: h.id, s: g.id, kind: A.kind }); } return; }
    if (k === 'gnomon.q') this.skip(h, a.aim); else if (k === 'tatters.e') this.leap(h, a.aim); else if (k === 'fathom.q') h.hold = .5; else if (k === 'flick.e') h.hold = .3; else if (k === 'fathom.e') h.bub = 4.6; else if (k === 'neva.r') { h.winter = 5; h.cd.atk = 0; } else if (k === 'flick.q') h.invis = 4.2; else if (k === 'flick.r') h.act = { k: 'cuts', t: 0, w: 9, d: 1.6, mv: 0, aim: a.aim, done: true }; else if (a.k === 'item' && a.item === 'boots') { h.haste = 5; h.slowT = h.root = 0; }
  }
  mine(u, dt) { // one tick of my hero, by the same rules the room uses
    const h = this.heroes[this.me]; this.stepHero(h, u, dt); for (const z of this.zones) if (z.kind === 'whirl' && z.owner !== this.me && h.guard <= 0 && Math.hypot(z.x - h.x, z.z - h.z) < z.r + h.r) this.drag(z, h, dt);
    if (!h.dash) for (const o of this.heroes) if (o !== h && this.target(o) && !o.dash && !o.pull) { const dx = h.x - o.x, dz = h.z - o.z, d = Math.hypot(dx, dz) || .01, q = h.r + o.r; if (d < q) this.move(h, dx / d * (q - d) * .5, dz / d * (q - d) * .5, h.r); }
  }
}

export class Online {
  constructor(net, m, app) {
    this.net = net; this.app = app; this.me = m.me; this.S = new Mirror({ seed: 1, length: m.b.len, goal: m.b.goal, heroes: m.w.map(w => ({ key: w.key, name: w.name, bot: w.bot })) }, m.me);
    this.snaps = []; this.seq = 1 + Math.floor(performance.now() * .06); this.pend = []; this.out = []; this.due = []; this.off = []; this.delay = .1; this.rt = null; this.acked = 0; this.quiet = 0; this.stat = { fix: 0 }; this.base = performance.now() / 1000 - m.b.T / 1000;
    const S = this.S; S.drops = m.b.dn.map(dropIn); this.adopt(m.b); m.b.h.forEach((a, i) => heroIn(S.heroes[i], a, true)); S.t = m.b.T / 1000; this.latest = { ...m.b, at: performance.now() / 1000 }; meIn(S.heroes[this.me], m.my); S.heroes[this.me].ox = S.heroes[this.me].oz = 0;
  }
  names(w) { w.forEach((q, i) => { const h = this.S.heroes[i]; h.name = q.name; h.bot = q.bot; }); }
  driven(h) { return h.dead > 0 || h.froz || !!h.pull || h.act && h.act.k === 'cuts'; } // the room carries me; do not guess

  report(b) { // a report arrived
    const now = performance.now() / 1000, T = b.T / 1000; b.at = now; this.latest = b; this.snaps.push(b); while (this.snaps.length > 90) { const o = this.snaps.shift(); if (!o.seen) { this.seeds(o); if (o.e && o.e.some(e => e.t === 'over')) this.S.over = true; } } if (this.due.length > 60) this.due = []; this.fresh = true;
    this.off.push(now - T); if (this.off.length > 90) this.off.shift(); const s = [...this.off].sort((a, z) => a - z), lo = s[0], hi = s[Math.floor(s.length * .95)]; this.base = lo; const want = Math.min(.45, Math.max(.055, .045 + (hi - lo) * 1.15)); this.delay += (want - this.delay) * (want > this.delay ? .25 : .02);
    if (b.e) { const wait = []; for (const e of b.e) { const own = e.id === this.me && e.t !== 'level' || e.src === this.me && e.t === 'hurt' || e.t === 'shotend' && this.S.ghosts.some(g => g.sid === e.s); (own ? this.due : wait).push(e); } b.e = wait; }
  }
  server() { return performance.now() / 1000 - this.base; } // the room's clock, as best we know

  tick(u) { // 60 times a second
    const S = this.S, h = S.heroes[this.me], dt = TICK; S.out = []; for (const k in S.guess) if ((S.guess[k] -= dt) <= 0) delete S.guess[k];
    // 1. correct my hero with the newest report, then replay what the room had not seen yet
    if (this.fresh) { this.fresh = false; this.correct(h); } S.now = this.server();
    // 2. this tick's hands: shown now, sent in a moment
    const a = packIn(u), v = readIn(a); this.seq++; this.pend.push([this.seq, v]); if (this.pend.length > 90) this.pend.shift(); this.out.push(a); const hot = v.q || v.e || v.r || v.item || v.use || v.atk && !this.wasAtk; this.wasAtk = v.atk; if (hot || this.out.length >= 3) this.flush();
    this.app.view.snap(); if (!this.driven(h) && !S.over) { S.live = true; S.mine(v, dt); S.live = false; }
    const k = Math.exp(-11 * dt); h.ox *= k; h.oz *= k;
    // 3. everyone else, a moment ago
    const ev = [...S.out]; this.world(dt, ev); for (const e of this.due) this.own(e, ev); this.due = []; this.fly(dt); return ev;
  }
  flush() { if (!this.out.length) return; this.net.send({ t: 'i', n: this.seq - this.out.length + 1, u: this.out }); this.out = []; }
  correct(h) {
    const b = this.latest, x = h.x, z = h.z, was = this.driven(h); meIn(h, b.my); heroIn(h, b.h[this.me], false); this.acked = b.a; while (this.pend.length && this.pend[0][0] <= b.a) this.pend.shift();
    if (!this.driven(h)) for (const [, u] of this.pend) { this.S.mine(u, TICK); }
    const ex = x - h.x + h.ox, ez = z - h.z + h.oz, d = Math.hypot(ex, ez); this.stat.fix = Math.max(this.stat.fix * .98, Math.hypot(x - h.x, z - h.z)); if (d < 2.6 || was && d < 3.5) { h.ox = ex; h.oz = ez; } else h.ox = h.oz = 0;
  }
  own(e, ev) { // something I did or that happened to me
    const S = this.S; if (e.t === 'act') { if (S.guess[e.k]) return; } else if (e.t === 'swing') { if (!e.n) return; e = { ...e, t: 'landed' }; }
    else if (e.t === 'shoot' && !e.f && (e.kind === 'arrow' || e.kind === 'shot')) { const g = S.ghosts.find(q => !q.sid); if (g) { g.sid = e.s; return; } } else if (e.t === 'shotend') { const g = S.ghosts.find(q => q.sid === e.s); if (g) S.ghosts.splice(S.ghosts.indexOf(g), 1); }
    ev.push(e);
  }
  adopt(b) { // the slow-changing things, exactly as reported
    const S = this.S, w = b.w, set = (L, n, f) => L.forEach((v, i) => f(v, !!(n >> i & 1))); set(S.chests, w[0], (c, on) => c.open = on); set(S.pots, w[1], (p, on) => p.alive = on); set(S.gourds, w[2], (g, on) => g.alive = on); set(S.pears, w[3], (p, on) => p.alive = on); set(S.gourds, w[4], (g, on) => g.fuse = on ? g.fuse || .2 : 0); S.gates.forEach((g, i) => g.shut = w[5 + i] / 100);
    S.ice = b.i.map(q => ({ id: q[0], x: q[1] / 100, z: q[2] / 100, r: .62, t: q[3] / 100, life: q[4] / 100 })); S.decoys = b.d.map(q => ({ id: q[0], owner: q[1], x: q[2] / 100, z: q[3] / 100, yaw: q[4] / 100, t: q[5] / 100, life: 5, hp: 1 }));
  }
  world(dt, ev) {
    const S = this.S, L = this.snaps, goal = this.server() - this.delay; if (this.rt === null || Math.abs(goal - this.rt) > .6) this.rt = goal; else this.rt += dt * (1 + Math.max(-.12, Math.min(.12, (goal - this.rt) * 2.5)));
    const rt = this.rt; let late = false; while (L.length > 1 && L[1].T / 1000 <= rt || L.length && !L[0].seen && L[0].T / 1000 <= rt) { if (!L[0].seen) { this.pass(L[0], ev, rt); continue; } L.shift(); if (!L[0].seen) this.pass(L[0], ev, rt); if (++late > 80) break; }
    const A = L[0]; if (!A) return; const B = L[1], ta = A.T / 1000, seen = A.seen, tb = B ? B.T / 1000 : ta, k = seen && B ? Math.max(0, Math.min(1, (rt - ta) / (tb - ta || 1))) : 0, more = !B && seen ? Math.min(.12, Math.max(0, rt - ta)) : 0; if (!seen) return;
    S.heroes.forEach((h, i) => { if (i === this.me) return; const a = A.h[i], b = B ? B.h[i] : a, far = Math.hypot(b[0] - a[0], b[1] - a[1]) > 170; h.x = far ? a[0] / 100 : lerp(a[0], b[0], k) / 100 + a[3] / 100 * more; h.z = far ? a[1] / 100 : lerp(a[1], b[1], k) / 100 + a[4] / 100 * more; h.yaw = turn(a[2] / 100, b[2] / 100, k); h.vx = lerp(a[3], b[3], k) / 100; h.vz = lerp(a[4], b[4], k) / 100; });
    const me = S.heroes[this.me]; if (this.driven(me) && !me.dead) { me.x = this.latest.my[0] / 1000; me.z = this.latest.my[1] / 1000; }
    S.mobs.forEach((m, i) => { const a = A.m[i], b = B ? B.m[i] : a; m.alive = !!a; if (!a) return; const q = b || a, hop = Math.hypot(q[0] - a[0], q[1] - a[1]) > 200; m.x = hop ? a[0] / 100 : lerp(a[0], q[0], k) / 100; m.z = hop ? a[1] / 100 : lerp(a[1], q[1], k) / 100; m.yaw = turn(a[2] / 100, q[2] / 100, k); m.hop = q[3] < a[3] ? a[3] / 100 : lerp(a[3], q[3], k) / 100; });
    if (A.g) { const a = A.g, b = B && B.g || a, g = S.gold ||= { gold: true, alive: true, hop: 0 }; g.x = lerp(a[0], b[0], k) / 100; g.z = lerp(a[1], b[1], k) / 100; g.yaw = turn(a[2] / 100, b[2] / 100, k); g.hop = b[3] < a[3] ? a[3] / 100 : lerp(a[3], b[3], k) / 100; } else S.gold = null;
    // shots, throws and zones: mine from the newest report, the rest from the shown moment
    const N = this.latest, dn = Math.min(.15, S.now - N.T / 1000), da = Math.min(.15, rt - ta), hide = new Set(S.ghosts.map(g => g.sid)), pick = (key, o, f) => { const out = []; for (const q of A[key]) if (q[o] !== this.me) out.push(f(q, da)); for (const q of N[key]) if (q[o] === this.me) out.push(f(q, dn)); return out; };
    S.shots = pick('s', 2, (q, d) => ({ id: q[0], kind: q[1], owner: q[2], x: q[3] / 100 + (q[7] ? 0 : q[5] / 100 * d), z: q[4] / 100 + (q[7] ? 0 : q[6] / 100 * d), vx: q[5] / 100, vz: q[6] / 100, back: !!q[7], frost: !!q[8] })).filter(q => !hide.has(q.id)); for (const g of S.ghosts) S.shots.push(g);
    S.lobs = pick('l', 2, (q, d) => ({ id: q[0], kind: q[1], owner: q[2], x0: q[3] / 100, z0: q[4] / 100, x1: q[5] / 100, z1: q[6] / 100, t: Math.min(q[8] / 100, q[7] / 100 + d), d: q[8] / 100 }));
    S.zones = pick('z', 2, (q, d) => ({ id: q[0], kind: q[1], owner: q[2], x: q[3] / 100, z: q[4] / 100, r: q[5] / 100, t: q[6] / 100 + d, life: q[7] / 100, a0: q[8] / 100, follow: !!q[9] }));
    // seeds hop to whoever is close, as in the room
    for (const d of S.drops) { d.t += dt; if (d.kind === 'seed' && d.t > .3) for (const h of S.heroes) if (h.dead <= 0) { const q = Math.hypot(d.x - h.x, d.z - h.z); if (q < 2) { const s = Math.min(1, 11 * dt / (q || 1)); d.x += (h.x - d.x) * s; d.z += (h.z - d.z) * s; } } }
    for (const q of S.ice) q.t += dt; for (const q of S.decoys) q.t += dt; S.t = S.now;
  }
  seeds(b) { const S = this.S; if (b.dn) for (const d of b.dn) S.drops.push(dropIn(d)); if (b.dx) { const x = new Set(b.dx); S.drops = S.drops.filter(d => !x.has(d.id)); } }
  pass(b, ev, rt) { // the shown moment reaches this report
    b.seen = true; const S = this.S; this.adopt(b); this.seeds(b);
    b.h.forEach((a, i) => { if (i !== this.me) { const h = S.heroes[i]; heroIn(h, a, true); } }); if (b.e && rt - b.T / 1000 < 1) for (const e of b.e) { if (e.t === 'over') { S.over = true; } ev.push(e); } else if (b.e && b.e.some(e => e.t === 'over')) S.over = true;
  }
  fly(dt) { // my arrows, drawn before the room knows about them
    const S = this.S; for (const g of S.ghosts) { g.age += dt; if (g.left > 0) { g.x += g.vx * dt; g.z += g.vz * dt; g.left -= Math.hypot(g.vx, g.vz) * dt; if (S.opaqueAt(g.x, g.z)) g.left = 0; } if (g.left <= 0) { g.x = 999; g.vx = g.vz = 0; } } S.ghosts = S.ghosts.filter(g => g.age < (g.left > 0 ? 2 : 1.1));
  }
}
