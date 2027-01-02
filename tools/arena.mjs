/** The practice arena: who moves whom, and what the panel does. The room and the players run in here, with a line as slow as I like and a clock of their own. */
import { RoomCore } from '../public/js/room.js';
import { Online } from '../public/js/online.js';
import { Orders } from '../public/js/orders.js';
import { Bots } from '../public/js/bots.js';
import { VER } from '../public/js/wire.js';
import { ORDER, NAME, ITEM } from '../public/js/rules.js';
let bad = 0, count = 0, T = 5e6; const ok = (c, n) => { count++; if (!c) { bad++; console.log('FAIL', n); } }, MS = 1000 / 60, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
performance.now = () => T; Date.now = () => T; const every = globalThis.setInterval; globalThis.setInterval = () => 0; globalThis.clearInterval = () => {}; // my clock, and the beat comes from me
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, rnd = dice(+process.argv[3] || 7), pick = (L) => L[rnd() * L.length | 0];

Math.random = dice(99); // the same games every time

class Player { // the page, without a picture: what main.js does with a message, and the real Online behind it
  constructor(W, k, name, hero) { this.W = W; this.k = k; this.view = { snap() {} }; this.ev = []; this.jump = 0; this.turns = 0; this.net = { rtt: W.lag * 2 * MS, send: (m) => W.post(() => W.core.message(this.c, JSON.stringify(m))) }; this.c = { send: (t) => W.post(() => this.heard(JSON.parse(t))), close() {} }; this.p = { name, hero, team: 0 }; }
  mind() { this.orders = new Orders(this.on.S, this.on.me, (h, x, z) => this.bots.route(h, x, z)); }
  heard(m) {
    if (m.t === 'full') { this.on = new Online(this.net, m, this); this.bots = new Bots(this.on.S); this.mind(); this.fulls = (this.fulls || 0) + 1; }
    else if (!this.on) return; else if (m.t === 's') this.on.report(m); else if (m.t === 'who') this.on.names(m.w); else if (m.t === 'drill') this.s = m.s;
    else if (m.t === 'be') { const S = this.on.S, was = S.heroes.map((h) => [h.x + (h.ox || 0), h.z + (h.oz || 0)]); this.on.turn(m); this.mind(); this.turns++; S.heroes.forEach((h, i) => { if (h.dead <= 0) this.jump = Math.max(this.jump, Math.hypot(h.x + (h.ox || 0) - was[i][0], h.z + (h.oz || 0) - was[i][1])); }); }
  }
  get me() { return this.on.S.heroes[this.on.me]; }
  do(c, v) { this.net.send({ t: 'drill', c, v }); }
}
class World { // one room as it runs in a browser, and everybody in it
  constructor(lag = 0) { this.lag = lag; this.Q = []; this.core = new RoomCore('ARENATST', { onEmpty() {} }, { local: true, drill: true }); this.L = []; this.n = 0; }
  post(f) { if (!this.lag) this.Q.push([T, f]); else this.Q.push([T + this.lag * MS, f]); }
  open(...P) { P.forEach(([name, hero], k) => { const p = new Player(this, k, name, hero); this.L.push(p); this.core.place(k, p.c, p.p); }); this.core.start(); this.run(this.lag + 12); }
  join(name, hero) { const k = this.core.seats.findIndex((s) => !s), p = new Player(this, k, name, hero); this.L[k] = p; this.core.place(k, p.c, p.p); this.run(this.lag + 12); return p; }
  quit(p) { this.core.quit(p.k); this.L[p.k] = null; this.run(2); }
  get S() { return this.core.sim; }
  get D() { return this.core.drill; }
  seat(p) { return this.core.seats[p.k]; }
  hero(p) { return this.S.heroes[this.seat(p).h]; }
  run(ticks, hands = {}) { // hands: player number -> what he does, either the same all the time or a function of the tick. Presses count once.
    for (let i = 0; i < ticks; i++) {
      T += MS; this.n++; while (this.Q.length && this.Q[0][0] <= T + .01) this.Q.shift()[1]();
      for (const p of this.L) if (p?.on) { let u = hands[p.k] || {}; if (typeof u === 'function') u = u(i) || {}; else if (i) u = { ...u, cmd: null, tg: null, q: false, e: false, r: false, item: false }; const h = p.me; for (const e of p.on.tick({ ax: h.x, az: h.z + 1, ...u })) p.ev.push(e); }
      if (this.n % 2 === 0) { this.core.last = T - MS * 2; this.core.step(); }
    }
  }
  be(p, id) { p.do('be', id); this.run(this.lag * 2 + 6); }
}
const alive = (W) => W.S.heroes.filter((h) => h.dead < 900).map((h) => h.id).join(), who = (W) => W.S.heroes.filter((h) => h.dead < 900).map((h) => `${h.id}${h.bot ? 'c' : 'p'}`).join(' ');

for (const lag of [0, 4, 15]) { // alone, on a line of 0, 130 and 500 ms there and back
  const W = new World(lag), L = `${Math.round(lag * 2 * MS)} ms: `; W.open(['Ali', 'neva']); const A = W.L[0], S = W.S; ok(who(W) === '0p 4c' && A.on.me === 0, L + 'at first I am the lower one, and a computer stands above ' + who(W)); ok(A.on.S.heroes[4].bot && !A.on.S.heroes[0].bot, L + 'my screen knows who is played by nobody');
  // take over the opponent
  const at = S.heroes.map((h) => ({ x: h.x, z: h.z })); W.be(A, 4); ok(W.seat(A).h === 4 && A.on.me === 4 && A.turns === 1 && A.fulls === 1, L + 'a click makes the opponent mine, without loading anything again'); ok(who(W) === '0c 4p' && S.heroes[4].name === 'Ali' && S.heroes[0].name === NAME.neva, L + 'now my old hero is played by nobody'); ok(far(at[0], S.heroes[0]) < .05 && far(at[4], S.heroes[4]) < .05 && A.jump < .02, L + `nobody moves by it (${A.jump.toFixed(3)})`); ok(S.heroes[0].key === 'neva' && S.heroes[4].key === 'gnomon' && S.heroes[0].lvl === 6, L + 'and nobody changes');
  // it is he who walks, at once and where the room has him, and my old hero stays
  { const h = S.heroes[4], x0 = h.x, o0 = { ...S.heroes[0] }; W.run(40, { 0: { mx: 1, mz: 0 } }); ok(A.me.x - x0 > 2, L + `he walks on my screen at once (${(A.me.x - x0).toFixed(1)})`); W.run(lag * 2 + 30); ok(h.x - x0 > 2.2 && far(h, A.me) < .05, L + `and in the room, to the same place (${(h.x - x0).toFixed(2)}, off by ${far(h, A.me).toFixed(3)})`); ok(far(o0, S.heroes[0]) < .05, L + 'my old hero stays where he is'); ok(A.on.stat.fix < .2, L + `no jerk on the way (${A.on.stat.fix.toFixed(2)})`); }
  // skills, orders, treasure: all of the new one
  W.run(20); A.ev.length = 0; W.run(1, { 0: { e: true, ax: A.me.x, az: A.me.z + 1 } }); W.run(lag * 2 + 40); ok(A.ev.filter((e) => e.t === 'act' && e.id === 4 && e.k === 'e').length === 1, L + 'his skill, shown once ' + A.ev.filter((e) => e.t === 'act').map((e) => e.id + e.k)); ok(!A.ev.some((e) => e.t === 'act' && e.id === 0), L + 'and not one of the old hero');
  A.ev.length = 0; W.run(1, { 0: { cmd: ['a', 'hero', 0, 0] } }); W.run(260); { const acts = A.ev.filter((e) => e.t === 'act' && e.id === 4 && e.k === 'atk').length, hits = A.ev.filter((e) => e.t === 'land' && e.id === 4).length; ok(hits >= 2 && acts - hits <= 1 && !A.ev.some((e) => e.t === 'miss'), L + `a right click on my old hero: ${acts} blows, ${hits} landed`); }
  A.do('item', 'fury'); W.run(lag * 2 + 6); ok(S.heroes[4].item === 'fury' && !S.heroes[0].item && A.me.item === 'fury', L + 'a treasure for me goes to him'); W.run(1, { 0: { item: true } }); W.run(lag * 2 + 40); ok(S.heroes[4].fury > 0 && !(S.heroes[0].fury > 0), L + 'and he uses it');
  // what nobody plays does what the panel says, whoever it is
  W.run(1, { 0: { cmd: ['x'] } }); A.do('do', 'attack'); A.ev.length = 0; W.run(240); ok(A.ev.filter((e) => e.t === 'hurt' && e.id === 4 && e.src === 0).length >= 2, L + 'my old hero attacks me when the panel says so'); A.do('do', 'skills'); A.ev.length = 0; W.run(60 * 9); ok('qer'.split('').every((k) => A.ev.some((e) => e.t === 'act' && e.id === 0 && e.k === k)), L + 'or uses all his skills ' + [...new Set(A.ev.filter((e) => e.t === 'act').map((e) => e.id + e.k))]); A.do('do', 'stand'); W.run(60);
  // and back
  W.be(A, 0); ok(who(W) === '0p 4c' && A.on.me === 0 && S.heroes[0].name === 'Ali' && S.heroes[4].name === 'Gnomon' && A.jump < .02, L + 'and back to the first one ' + who(W)); { const h = S.heroes[0], z0 = h.z, o = { ...S.heroes[4] }; W.run(40, { 0: { mz: 1 } }); W.run(lag * 2 + 30); ok(h.z - z0 > 2 && far(h, A.me) < .05 && far(o, S.heroes[4]) < .05, L + 'he walks again, the other one stays'); }
  // while both are in motion, in the middle of a blow, and very quickly one after the other
  { A.do('do', 'circle'); W.run(60, { 0: { mx: 1, mz: -1 } }); A.jump = 0; for (let i = 0; i < 24; i++) { A.do('be', i % 2 ? 0 : 4); W.run(1 + (rnd() * 30 | 0), { 0: { mx: pick([-1, 0, 1]), mz: pick([-1, 0, 1]), q: rnd() < .3, hit: rnd() < .3 } }); } W.run(lag * 2 + 60); ok(A.on.me === 0 && W.seat(A).h === 0, L + 'after 24 quick clicks the last one counts'); ok(A.jump < .9, L + `nobody jumps on my screen when I change while all are moving (${A.jump.toFixed(2)})`); ok(far(A.me, S.heroes[0]) < .05, L + `both agree where I am (${far(A.me, S.heroes[0]).toFixed(3)})`); A.do('do', 'stand'); W.run(lag + 30); }
}
{ // presses meant for the last hero, and nonsense
  const W = new World(0); W.open(['Ali', 'flick']); const A = W.L[0], S = W.S, c = A.c, say = (m) => W.core.message(c, JSON.stringify(m)); say({ t: 'drill', c: 'be', v: 4 }); const n = W.seat(A).ack + 50, p0 = { ...S.heroes[4] }; say({ t: 'i', n, h: 0, u: [[100, 0, 0, 0, 2], [100, 0, 0, 0, 2]] }); ok(W.seat(A).q.length === 0, 'a press for the hero I have left moves nobody'); say({ t: 'i', n, h: 4, u: [[100, 0, 0, 0, 0]] }); ok(W.seat(A).q.length === 1, 'one for the new hero counts'); W.run(10);
  for (const v of [4, 1, 5, 6, 7, 99, -1, 1.5, '0', null, undefined, {}, [0], NaN, true]) say({ t: 'drill', c: 'be', v }); W.run(4); ok(W.seat(A).h === 4 && who(W) === '0c 4p', 'my own hero, empty places and nonsense change nothing'); say({ t: 'drill', c: 'be', v: 0 }); say({ t: 'drill', c: 'be', v: 0 }); say({ t: 'drill', c: 'be', v: 0 }); W.run(6); ok(W.seat(A).h === 0 && A.turns === 2, 'a double click changes once');
}
{ // the panel after a change
  const W = new World(0); W.open(['Ali', 'neva']); const A = W.L[0], S = W.S, d = (c, v) => { A.do(c, v); W.run(8); }, is = (i) => S.heroes[i]; W.be(A, 4);
  d('foe', 'saffi'); ok(is(0).key === 'saffi' && is(0).name === NAME.saffi && is(4).key === 'gnomon' && A.on.S.heroes[0].key === 'saffi', 'another opponent: the one I left becomes her, I stay'); d('me', 'morel'); ok(is(4).key === 'morel' && is(0).key === 'saffi' && is(4).name === 'Ali', 'another hero for me: the one I play now');
  d('lvl0', 20); ok(is(4).lvl === 20 && is(0).lvl === 6, 'my level'); d('lvl1', 1); ok(is(4).lvl === 20 && is(0).lvl === 1, 'their level'); W.be(A, 0); ok(is(4).lvl === 20 && is(0).lvl === 1, 'levels stay with the heroes'); d('lvl0', 10); ok(is(0).lvl === 10 && is(4).lvl === 20, 'and mine is again the one I play'); W.be(A, 4); d('lvl1', 6);
  d('n', 3); { const E = S.heroes.filter((h) => h.dead < 900 && h.bot); ok(E.length === 3 && E.every((h) => h.team === 0 && h.key === 'saffi' && h.lvl === 6 && h.name === 'Saffi') && alive(W) === '0,1,2,4', 'three opponents stand on the other side: ' + who(W)); ok(A.on.S.heroes.filter((h) => h.dead < 900 && h.key === 'saffi' && h.bot).length === 3, 'and on my screen'); } d('do', 'attack'); A.ev.length = 0; W.run(300); ok(new Set(A.ev.filter((e) => e.t === 'hurt' && e.id === 4).map((e) => e.src)).size === 3, 'all three attack me'); d('do', 'stand');
  W.be(A, 1); ok(who(W) === '0c 1p 2c 4c', 'I can be each of them: ' + who(W)); d('n', 2); ok(S.heroes.filter((h) => h.dead < 900 && h.bot).every((h) => h.team === 1) && alive(W) === '1,4,5', 'how many: that many against me, nobody else ' + who(W)); d('n', 1); ok(alive(W) === '1,4', 'and one again'); ok(is(1).key === 'saffi' && is(4).key === 'morel', 'with the heroes they had');
  // who cannot fall
  d('life0', false); d('life1', true); S.hurt(is(4), 9e5, is(1)); ok(is(4).dead <= 0 && is(4).hp === is(4).max, 'they cannot fall'); S.hurt(is(1), 9e5, is(4)); ok(is(1).dead > 0 && is(1).dead < 900, 'I can'); W.run(200); ok(is(1).dead <= 0 && far(is(1), is(4)) > 2, 'and I come back'); W.be(A, 4); S.hurt(is(4), 9e5, is(1)); ok(is(4).dead > 0, 'the rule follows me, not the hero'); S.hurt(is(1), 9e5, is(4)); ok(is(1).dead <= 0, 'and the one I left is safe now'); W.be(A, 1); ok(W.seat(A).h === 1 && is(4).dead > 0, 'I can leave a hero who has fallen'); W.be(A, 4); ok(W.seat(A).h === 4 && A.on.me === 4, 'and take him again'); W.run(200); ok(is(4).dead <= 0 && far(is(4), A.me) < .05, 'he comes back in my hands'); d('life0', true);
  d('reset'); ok(far(is(4), { x: 2, z: -1.7 }) < .1 && far(is(1), { x: -5, z: 1.7 }) < .1, 'start again: everybody at his place'); d('side'); ok(is(4).team === 0 && is(1).team === 0, 'I change sides'); d('foe', 'rollo'); ok(is(1).key === 'rollo', 'without an opponent, the other one still changes'); d('n', 1); { const E = S.heroes.filter((h) => h.dead < 900 && h.bot); ok(E.length === 1 && E[0].team === 1, 'and the panel finds me an opponent again ' + who(W)); }
}
{ // recording: what I do with one hero, he repeats while I play the other
  const W = new World(0); W.open(['Ali', 'neva']); const A = W.L[0], S = W.S, d = (c, v) => { A.do(c, v); W.run(6); }; d('rec'); W.run(50, { 0: { mx: 1, mz: 1 } }); const way = { x: S.heroes[0].x + 2, z: S.heroes[0].z - 1.7 }; ok(way.x > 2 && way.z > 2, 'recording'); W.be(A, 4); ok(!W.D.s.rec && W.D.s.tape > 50 && W.D.s.do === 'stand', 'the recording ends when I take another hero'); const T0 = W.D.tape.length;
  d('do', 'replay'); let mx = 0, mz = 0; for (let i = 0; i < 60; i++) { W.run(1); mx = Math.max(mx, S.heroes[0].x + 2); mz = Math.max(mz, S.heroes[0].z - 1.7); } ok(mx > 2 && mz > 2, `my old hero does it the same way round (${mx.toFixed(1)}, ${mz.toFixed(1)})`); ok(far(S.heroes[4], { x: 2, z: -1.7 }) < .1 && W.D.tape.length === T0, 'while I stand'); W.be(A, 0); d('reset'); let m4 = 0; mx = 0; for (let i = 0; i < 60; i++) { W.run(1); mx = Math.min(mx, S.heroes[4].x - 2); m4 = Math.min(m4, S.heroes[4].z + 1.7); } ok(mx < -2 && m4 < -2, `and the one on the other side does it turned round (${mx.toFixed(1)}, ${m4.toFixed(1)})`);
  W.be(A, 4); d('do', 'stand'); d('rec'); W.run(40, { 0: { mx: -1, mz: 0 } }); d('rec'); ok(W.D.s.do === 'replay', 'from the upper side, too'); W.run(4); d('reset'); let x0 = -2; for (let i = 0; i < 50; i++) { W.run(1); x0 = Math.max(x0, S.heroes[0].x); } ok(x0 > -.5, 'and he repeats it, turned round');
}
for (const lag of [0, 6]) { // with a friend
  const W = new World(lag); W.open(['Ali', 'neva']); const A = W.L[0], S = W.S; W.be(A, 4); let B = W.join('Sara', 'rollo'); ok(who(W) === '0c 1p 4p' && W.hero(B).key === 'rollo' && W.hero(B).name === 'Sara' && W.hero(B).team === 0, 'a friend gets an empty place, not the hero I left: ' + who(W)); ok(A.on.S.heroes[1].name === 'Sara' && !A.on.S.heroes[1].bot && B.on.S.heroes[4].name === 'Ali', 'both see who plays whom');
  W.be(B, 4); W.be(A, 1); ok(W.seat(B).h === 1 && W.seat(A).h === 4, 'nobody takes the hero of the other'); W.be(B, 0); ok(who(W) === '0p 1c 4p' && B.on.me === 0 && W.hero(B).key === 'neva' && A.on.S.heroes[0].name === 'Sara' && A.on.S.heroes[1].bot && A.on.S.heroes[1].name === 'Rollo', 'she takes the one I left ' + who(W)); { const x = S.heroes[0].x; W.run(40, { 1: { mx: -1 }, 0: { mx: 1 } }); W.run(lag * 2 + 40); ok(x - S.heroes[0].x > 1.5 && far(B.me, S.heroes[0]) < .05 && far(A.me, S.heroes[4]) < .05 && far(A.on.S.heroes[0], S.heroes[0]) < .05, 'both move their own, and both screens agree'); }
  A.do('be', 1); B.do('be', 1); W.run(lag * 2 + 6); ok([A, B].filter((p) => W.seat(p).h === 1).length === 1 && W.seat(A).h !== W.seat(B).h, 'if both want the same one, one gets him'); W.be(A, 4); W.be(B, 0); W.run(10); ok(W.seat(A).h === 4 && W.seat(B).h === 0, 'back ' + who(W));
  W.quit(B); ok(alive(W) === '1,4', 'she leaves, and her hero with her: ' + who(W)); B = W.join('Sara', 'wick'); W.be(B, 1); ok(who(W).split(' ').length === 3, who(W)); { const empty = S.heroes.filter((h) => h.dead < 900 && h.bot).map((h) => h.id); A.do('n', 1); W.run(lag * 2 + 6); W.quit(A); ok(S.heroes.some((h) => h.dead < 900 && h.team !== W.hero(B).team), `I leave, and she still has an opponent (${empty}): ` + who(W)); }
  // somebody whose line broke: his hero waits for him, and he comes back to the hero he had taken
  const C = W.join('Omar', 'digby'); W.be(C, S.heroes.find((h) => h.dead < 900 && h.bot).id); const id = W.seat(C).h; W.core.leave(C.c); W.run(60); W.be(B, id); ok(W.seat(B).h !== id, 'the hero of somebody who is coming back is not free'); const C2 = new Player(W, C.k, 'Omar', 'digby'); W.L[C.k] = C2; W.core.place(C.k, C2.c, C2.p); W.run(lag + 12); ok(C2.on.me === id && W.seat(C2).h === id, 'he comes back to him'); { const x = S.heroes[id].x; W.run(40, { [C.k]: { mx: 1 } }); W.run(lag * 2 + 20); ok(Math.abs(S.heroes[id].x - x) > 1, 'and moves him'); }
}
{ // four people, every place taken
  const W = new World(2); W.open(['A', 'neva'], ['B', 'wick'], ['C', 'rollo'], ['D', 'saffi']); const A = W.L[0]; ok(who(W) === '0p 1p 2p 3p 4c', who(W)); W.be(A, 4); ok(who(W) === '0c 1p 2p 3p 4p', 'four people, one of them above ' + who(W)); const E = W.join('E', 'morel'); ok(W.hero(E).id === 0 && W.hero(E).key === 'morel' && !W.hero(E).bot, 'a fifth gets the hero nobody plays'); const F = W.join('F', 'flick'); ok(!F.on && W.seat(F).h === null, 'a sixth can only wait'); W.quit(W.L[1]); W.run(60); ok(alive(W) === '0,2,3,4', who(W));
}
{ // the same room at Cloudflare, where people come in by themselves
  const core = new RoomCore('ARENATST', { onEmpty() {} }, { drill: true }), got = [[], []], c = got.map((L) => ({ send: (t) => L.push(JSON.parse(t)), close() {} })), q = (i, name) => core.join(c[i], { v: VER, pid: String(i).repeat(32), name, hero: 'neva' }), last = (i, t) => got[i].findLast((m) => m.t === t); q(0, 'Ali'); core.message(c[0], '{"t":"start"}'); ok(last(0, 'full')?.me === 0 && last(0, 'drill'), 'the arena opens at Cloudflare, too'); core.message(c[0], '{"t":"drill","c":"be","v":4}'); ok(last(0, 'be')?.me === 4 && last(0, 'be').w[4].name === 'Ali' && last(0, 'be').w[0].bot, 'and I can change there'); q(1, 'Sara'); ok(last(1, 'full')?.me === 1 && last(1, 'drill')?.s.do === 'stand', 'a friend who comes in later gets the panel'); ok(last(1, 'full').w[4].name === 'Ali' && last(1, 'full').w[0].bot && !last(1, 'full').w[1].bot, 'and sees who plays whom'); core.end();
}
// anything, in any order, on a line of any length: nothing may break, and when the hands rest, the screens show what the room knows
for (let g = 0; g < (+process.argv[2] || 40); g++) {
  const lag = pick([0, 2, 5, 9, 15]), W = new World(lag); W.open(['Ali', pick(ORDER)], ...(g % 2 ? [['Sara', pick(ORDER)]] : [])); const P = W.L, S = W.S, K = ['stand', 'walk', 'circle', 'away', 'attack', 'q', 'e', 'r', 'skills', 'dodge', 'fight', 'replay']; let why = '', log = [];
  try {
    for (let i = 0; i < 70; i++) {
      const p = pick(P), c = rnd(); let m = null; if (c < .42) m = ['be', rnd() * 7 | 0]; else if (c < .5) m = ['me', pick(ORDER)]; else if (c < .58) m = ['foe', pick(ORDER)]; else if (c < .64) m = ['n', 1 + (rnd() * 3 | 0)]; else if (c < .74) m = ['do', pick(K)]; else if (c < .78) m = [pick(['lvl0', 'lvl1']), pick([1, 6, 20])]; else if (c < .82) m = ['item', pick(Object.keys(ITEM))]; else if (c < .85) m = ['reset']; else if (c < .88) m = ['rec']; else if (c < .9) m = ['side']; else if (c < .93) m = [pick(['life0', 'life1']), rnd() < .6]; else if (c < .95) m = ['cool', rnd() < .5]; if (m) { p.do(...m); log.push(p.k + ':' + m.join(' ')); }
      const hands = {}; for (const q of P) { const mx = pick([-1, 0, 1]), mz = pick([-1, 0, 1]), press = pick(['q', 'e', 'r', 'item', '', '', '']), E = q.on.S.heroes.filter((h) => h.dead <= 0 && h.team !== q.me.team), o = pick(E); hands[q.k] = { mx, mz, hit: rnd() < .2, ...(press ? { [press]: true } : {}), ...(o ? { ax: o.x, az: o.z, tg: { k: 'hero', id: o.id }, ...(rnd() < .3 ? { cmd: ['a', 'hero', o.id, 0] } : {}) } : {}) }; } W.run(rnd() * 50 | 0, hands);
      for (const q of P) { const h = q.me; if (![h.x, h.z, h.hp, h.ox, h.oz].every(Number.isFinite)) throw new Error('a hero is nowhere'); } const men = P.map((q) => W.seat(q).h); if (new Set(men).size !== men.length) throw new Error('two people play one hero'); for (const h of S.heroes) { if (men.includes(h.id) === !!h.bot) throw new Error(`hero ${h.id}: bot is ${h.bot}`); if (![h.x, h.z, h.hp].every(Number.isFinite)) throw new Error('nowhere in the room'); } if (men.some((i) => S.heroes[i].dead > 900)) throw new Error('somebody plays an empty place');
    }
    W.D.s.rec = 0; /* a recording that gets too long ends by itself and is repeated */ for (const q of P) { q.do('do', 'stand'); q.do('life0', true); } W.run(lag * 2 + 420, Object.fromEntries(P.map((q) => [q.k, { cmd: ['x'] }])));
    for (const q of P) { if (q.on.me !== W.seat(q).h) why = `his screen moves ${q.on.me}, the room ${W.seat(q).h}`; for (const h of S.heroes) { const s = q.on.S.heroes[h.id]; if (s.name !== h.name || s.bot !== !!h.bot || s.key !== h.key || s.team !== h.team) why = `hero ${h.id} is ${s.name}, ${s.key} on his screen and ${h.name}, ${h.key} in the room`; if (h.dead <= 0 && Math.hypot(s.x + (s.ox || 0) - h.x, s.z + (s.oz || 0) - h.z) > .12) why = `hero ${h.id} ${h.key} stands ${Math.hypot(s.x + (s.ox || 0) - h.x, s.z + (s.oz || 0) - h.z).toFixed(2)} away from where he is`; } }
  } catch (e) { why = e.stack.split('\n').slice(0, 4).join(' '); } ok(!why, `game ${g}, ${Math.round(lag * 2 * MS)} ms: ${why}\n     ${log.slice(-6).join(' | ')}`);
}
console.log(bad ? `${bad} of ${count} failed` : `all ${count} arena checks passed`); process.exit(bad ? 1 : 0);
