// The model room: one hero in an open court, seen from every side, with a button for everything he can do. It runs the real
// rules and the real view, so a skill looks exactly as in a match; only the camera and the clock belong to this room.
import { Sim, HEROES, SKILLS } from './sim.js';
import { INFO, ORDER } from './data.js';
import { LINES, VOICES } from './voices.js';
import * as snd from './audio.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], STEP = 1 / 60, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rad = d => d * Math.PI / 180;
/** Heroes whose model has been made anew. */
export const REMADE = ['gnomon'];
/** Where to look from: degrees round him, degrees up, distance, height of what we look at ('head': his face). */
const LOOK = { front: ['Front', 0, 7, 6.9, 1.25], half: ['Half front', 32, 11, 6.9, 1.25], side: ['Side', 90, 7, 6.9, 1.25], back: ['Back', 180, 9, 6.9, 1.25], game: ['The match', 0, 56.4, 19.5, .5], face: ['Face', 16, 5, 2.9, 'head'] };
const RUN_R = 14, WAIT = { hit: .9, stun: 2, fall: 2.6, up: 1.1, pull: 1.8, open: 2.4 }; // running goes round in a great circle; how long the others take
const RAW = ['pull', 'open', 'item', 'win']; // movements without a skill behind them
/** When he says each of his lines. */
const SAYS = { pick: 'Is chosen', q: 'First skill', e: 'Second skill', r: 'Third skill', kill: 'Takes somebody down', kill2: 'Takes somebody down', fall: 'Falls', back: 'Comes back', win: 'Wins', find: 'Finds a treasure', shout: 'Strikes', hurt: 'Is hit' };
const BUSY = ['stun', 'sleep', 'invis', 'spin', 'shell', 'shield', 'winter', 'canopy', 'bub'];

export class Stage {
  constructor(app) { this.app = app; this.key = null; this.speed = 1; this.paused = false; this.loop = false; this.turn = false; this.acc = 0; this.cam = null; this.hands(); }
  async open() {
    const A = this.app, V = A.view; if (A.busy || A.room) return; A.busy = true; await A.planted('stage'); A.busy = false; A.on = null; A.input.on = false; for (const s of ['#how', '#join']) $(s).hidden = true;
    this.cam = { yaw: rad(32), pitch: rad(11), dist: 6.9, y: 1.25, base: 0, c: null, snap: true, look: 'half' }; this.speed = 1; this.paused = this.turn = this.loop = false; V.base = Math.min(window.devicePixelRatio || 1, 2); V.setRes(1); this.panel(); this.load(ORDER[A.sel]); A.state = 'show'; document.body.dataset.state = 'show'; document.body.dataset.mode = '';
  }
  close() { const A = this.app; A.view.orbit = null; A.view.raw = false; A.applyQuality(); A.menu(); A.pick(A.sel, true); }
  /** Put a hero on the stage. */
  load(key) {
    const A = this.app, V = A.view; this.key = key; const foe = key === 'rollo' ? 'morel' : 'rollo', S = this.S = A.sim = new Sim({ mode: 'drill', map: 'stage', seed: 7, heroes: [{ key, name: INFO[key].name, team: 0 }, { key: foe, name: INFO[foe].name, team: 1 }] }); A.me = 0;
    S.gain = () => {}; S.goldT = 1e9; const kill = S.kill.bind(S); S.kill = h => { if (h.id === 0 && this.now === 'fall') kill(h); else h.hp = h.max; }; for (const h of S.heroes) { h.lvl = 6; h.rk = null; } S.heroes[1].dead = 1e9;
    V.orbit = this.cam; V.begin(S, 0); this.cam.snap = true; this.play('stand'); A.sel = ORDER.indexOf(key); A.store.set('hero', A.sel); this.names();
  }
  /** Everything back to the beginning, then do this. */
  play(k) {
    const S = this.S, V = this.app.view, [h, o] = S.heroes, v = V.heroes[0], lay = h.dead > 0; this.now = k; this.t = 0; this.rest = 0; this.sent = this.done = false; for (const q of ['shots', 'zones', 'lobs', 'ice', 'decoys', 'drops', 'bolts']) S[q] = []; S.early = []; S.events = [];
    for (const q of S.heroes) { const c = q.combo; S.recast(q, q.key); q.combo = c; q.opening = null; q.item = null; q.vx = q.vz = 0; } h.dead = 0; V.raw = RAW.includes(k); v.an.stop(); v.dieT = undefined; V.domeT = undefined; V.pil = []; V.zips = [];
    h.x = k === 'run' ? -RUN_R : 0; h.z = 0; h.yaw = 0; this.cam.with = k === 'run'; if (k === 'run' || this.was === 'run') this.cam.snap = true; this.was = k;
    const d = this.gap(k); if (d) { if (o.dead > 0) { o.dead = 0; S.early.push({ t: 'spawn', id: 1 }); } /* the hero turns to him, so he stands where the hero is still seen from the chosen side, but never in the way */ const w = ((-this.cam.yaw % TAU) + TAU * 1.5) % TAU - Math.PI, a = this.cam.yaw + (w > .14 ? 1 : -1) * clamp(Math.abs(w), rad(62), rad(165)); o.x = Math.sin(a) * d; o.z = Math.cos(a) * d; o.yaw = a + Math.PI; } else o.dead = 1e9; V.snap();
    if (k === 'up') { S.early.push({ t: 'spawn', id: 0 }); } else if (lay && k !== 'fall') v.grow = 1; if (V.raw) v.an.play(k); if (RAW.includes(k) && !this.mute && k !== 'pull') this.app.talk.show(this.key, k === 'win' ? 'win' : 'find'); this.paint(); this.say(k);
  }
  /** How far away the other one stands, or 0 when nobody is needed. */
  gap(k) { const b = HEROES[this.key], K = SKILLS[this.key][k]; if (k === 'hit') return 2.4; if (k === 'atk') return b.atk.melee ? b.atk.melee + this.S.heroes[1].r - .15 : 5.2; if (!K) return 0; return K.type === 'self' ? Math.max(1.7, (K.r || 0) * .55) : Math.min(5.4, (K.reach || K.range || 6) * .85); }
  /** One sixtieth of a second. */
  tick() {
    const S = this.S, [h, o] = S.heroes, V = this.app.view, v = V.heroes[0], k = this.now; this.t += STEP; const t = this.t, front = { look: { x: h.x, z: h.z + 9 }, ax: h.x, az: h.z + 9 }, face = { look: { x: o.x, z: o.z }, ax: o.x, az: o.z }, now = f => { const n = S.events.length; f(); S.early.push(...S.events.splice(n)); }; let u = front;
    if (k === 'run') { const a = Math.atan2(h.z, -h.x), out = (Math.hypot(h.x, h.z) - RUN_R) * .15, d = a + out; u = { mx: Math.sin(d), mz: Math.cos(d) }; }
    else if (this.gap(k) && k !== 'hit' && !this.done) { u = { ...face }; if (!this.sent && t > .4) { if (k === 'atk') u.atk = { k: 'hero', id: 1 }; else { u[k] = true; u.tg = { k: 'hero', id: 1 }; } } }
    else if (!this.sent && t > .3) { if (k === 'hit') { this.sent = true; now(() => S.hurt(h, 70, o)); } else if (k === 'stun') { this.sent = true; h.stun = 1.7; } else if (k === 'fall') { this.sent = true; h.by = 1; h.byT = 1; now(() => S.kill(h)); h.dead = 800; } }
    V.snap(); const ev = S.step(STEP, [u, { look: { x: h.x, z: h.z }, ax: h.x, az: h.z }]); if (h.act && !this.sent) this.sent = true; if (k === 'fall' && h.dead > 0) h.dead = 800; for (const e of ev) { V.on(e); this.app.sounds.on(e); if (e.id === 0 && !this.mute) this.app.talk.on(e, true); }
    if (k === 'stand' || k === 'run' || this.done) return; const act = v.an.act, busy = h.act || h.run || h.dash || h.pull || BUSY.some(q => h[q] > 0) || S.shots.length || S.lobs.length || S.zones.length || S.ice.length || act && !act.c.loop && !(act.c.hold && act.t > act.c.d) || t < (WAIT[k] || .6) || WAIT[k] === undefined && !RAW.includes(k) && !this.sent && t < 1.5;
    this.rest = busy && t < 8 ? 0 : this.rest + STEP; if (this.rest > .55) { if (this.loop) { this.mute = true; /* repeated movements are for the eyes */ this.play(k); } else if (k === 'fall') this.done = true; else this.play('stand'); }
  }
  frame(dt) {
    const V = this.app.view, c = this.cam, s = this.paused ? 0 : dt * this.speed; if (this.turn && !this.drag) c.yaw += dt * .55; if (c.look === 'face') { const v = V.heroes[0]; c.y = v.an.p[v.an.id.head].y * v.size + .14; }
    let al = this.al ?? 1, sd = s; if (this.one) { this.one = false; this.tick(); al = this.al = 1; sd = STEP; } else if (!this.paused) { this.acc += s; let n = 0; while (this.acc >= STEP && n < 6) { this.tick(); this.acc -= STEP; n++; } if (n === 6) this.acc = 0; al = this.al = this.acc / STEP; }
    const o = this.S.heroes[1], wide = o.dead <= 0 && ['front', 'half', 'side', 'back'].includes(c.look); c.mid = wide ? { x: o.x, z: o.z, dist: 3.6 + this.gap(this.now) * 1.55 } : null; const p = $('#show aside'), phone = innerWidth <= 760; c.ox = phone ? 0 : (p.offsetWidth + 12) / 2; c.oy = phone ? p.offsetHeight / 2 : 0; c.far = Math.max(1, innerHeight / (innerHeight - c.oy * 2), .95 * innerHeight / (innerWidth - c.ox * 2)); /* what the panel leaves free has to hold him */ V.frame(sd, al, dt);
  }
  /** Look from one of the fixed places. */
  look(k) { const [, yaw, pitch, dist, y] = LOOK[k], c = this.cam; c.look = k; c.yaw += ((rad(yaw) - c.yaw) % TAU + TAU * 1.5) % TAU - Math.PI; c.pitch = rad(pitch); c.dist = dist; if (y !== 'head') c.y = y; this.paint(); }
  typed(c, e) {
    const K = this.app.input.keys, hit = { [K.q]: 'q', [K.e]: 'e', [K.r]: 'r', [K.aim]: 'atk', [K.hit]: 'atk' }[c]; if (c === 'Escape') this.close(); else if (c === 'Space') this.press('pause'); else if (c === 'Period') this.press('one'); else if (c === 'ArrowLeft' || c === 'ArrowRight') { this.load(ORDER[(ORDER.indexOf(this.key) + (c === 'ArrowRight' ? 1 : ORDER.length - 1)) % ORDER.length]); this.app.talk.pick(this.key); } else if (hit) { if (!e.repeat) this.go(hit); } else return false; return true;
  }
  /** He has chosen something: do it, also when the time stood still. */
  go(k) { this.paused = this.mute = false; this.app.talk.hush(); this.play(k); }
  /** His next line, one after the other through all twelve. */
  talk() { const i = this.word = ((this.word ?? -1) + 1) % LINES.length, e = $('#shcap'); this.app.talk.show(this.key, LINES[i]); e.hidden = false; e.firstChild.textContent = SAYS[LINES[i]]; e.lastChild.textContent = `“${VOICES[this.key][i][3]}”`; $('#show [data-talk]').textContent = `Next line (${i + 1} of ${LINES.length})`; }
  press(k) { if (k === 'pause') this.paused = !this.paused; else if (k === 'one') { this.paused = this.one = true; } else if (k === 'loop') { this.loop = !this.loop; if (this.loop && this.done) this.play(this.now); } else if (k === 'turn') this.turn = !this.turn; snd.play('ui'); this.paint(); }
  /** Mouse and fingers on the picture: turn, zoom, move up and down. */
  hands() {
    const el = $('#c'), P = new Map(), on = () => this.app.state === 'show'; let pinch = 0; const zoom = f => { const c = this.cam; c.dist = clamp(c.dist * f, 2, 20); if (c.look) { c.look = ''; this.paint(); } };
    el.addEventListener('pointerdown', e => { if (!on()) return; e.preventDefault(); P.set(e.pointerId, [e.clientX, e.clientY, e.button === 2 || e.button === 1 || e.shiftKey]); this.drag = true; try { el.setPointerCapture(e.pointerId); } catch { /* a finger that is already gone */ } pinch = 0; });
    el.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q || !on()) return; const c = this.cam, dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; if (P.size > 1) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / Math.max(20, d)); pinch = d; return; } if (!dx && !dy) return; if (q[2]) c.y = clamp(c.y + dy * c.dist * .0011, .1, 3.2); else { c.yaw -= dx * .0085; c.pitch = clamp(c.pitch + dy * .006, rad(-4), rad(88)); } if (c.look) { c.look = ''; this.paint(); } });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, e => { P.delete(e.pointerId); pinch = 0; if (!P.size) this.drag = false; }); el.addEventListener('contextmenu', e => { if (on()) e.preventDefault(); }); el.addEventListener('dblclick', () => { if (on()) this.look('half'); }); addEventListener('wheel', e => { if (on() && e.target === el) zoom(Math.exp(clamp(e.deltaY, -80, 80) * .0022)); }, { passive: true });
  }
  // ---------- the panel
  panel() {
    const I = this.app.view.icons, b = (d, v, t) => `<button data-${d}="${v}">${t}</button>`; $('#show').innerHTML = `<div id="shcap" hidden><b></b><span></span></div><aside><header><b>Model room</b><button id="shx">Leave</button></header><div class="in">
      <div class="hs">${ORDER.map(k => `<button data-hero="${k}" title="${INFO[k].name}" aria-label="${INFO[k].name}" style="--c:${INFO[k].color}"><img src="${I[k]}" alt="">${REMADE.includes(k) ? '<i>New</i>' : ''}</button>`).join('')}</div><h3></h3>
      <h4>Look from</h4><div class="do three">${Object.entries(LOOK).map(([k, q]) => b('look', k, q[0])).join('')}</div>
      <h4>Movement</h4><div class="do">${b('do', 'stand', 'Stands')}${b('do', 'run', 'Runs')}</div>
      <h4>Attack and skills</h4><div class="do">${['atk', 'q', 'e', 'r'].map(k => b('do', k, '')).join('')}</div>
      <h4>Everything else</h4><div class="do three">${b('do', 'fall', 'Falls')}${b('do', 'up', 'Comes back')}${b('do', 'hit', 'Is hit')}${b('do', 'stun', 'Is stunned')}${b('do', 'pull', 'Is pulled')}${b('do', 'item', 'Treasure')}${b('do', 'open', 'Chest')}${b('do', 'win', 'Wins')}</div>
      <h4>Voice</h4><div class="do" style="grid-template-columns:1fr">${b('talk', '1', 'Speaks')}</div>
      <p>Drag to turn, wheel to zoom, right drag to look higher or lower. Space stops the time, the full stop key goes one step on, the arrow keys change the hero.</p></div>
      <footer><div class="seg">${[[1, 'Normal'], [.5, 'Half'], [.25, 'Quarter'], [.1, 'Tenth']].map(([v, t]) => b('speed', v, t)).join('')}</div>
      <div class="sw">${b('sw', 'loop', 'Repeat')}${b('sw', 'turn', 'Turn by itself')}${b('sw', 'pause', '')}${b('sw', 'one', 'One step')}</div></footer></aside>`;
    const on = (s, f) => $$('#show ' + s).forEach(q => q.onclick = () => { q.blur(); snd.start(); f(q.dataset); }); on('[data-hero]', d => { snd.play('ui'); this.load(d.hero); this.app.talk.pick(d.hero); }); on('[data-look]', d => { snd.play('ui'); this.look(d.look); }); on('[data-do]', d => this.go(d.do)); on('[data-talk]', () => this.talk()); on('[data-speed]', d => { this.speed = +d.speed; snd.play('ui'); this.paint(); }); on('[data-sw]', d => this.press(d.sw)); on('#shx', () => { snd.play('ui'); this.close(); });
  }
  names() { this.word = -1; $('#show [data-talk]').textContent = 'Speaks'; const I = INFO[this.key], k = a => { const t = this.app.input.key(a); return t ? `<kbd>${t}</kbd>` : ''; }; $('#show h3').textContent = I.name; $('#show').style.setProperty('--c', I.color); $('#show [data-do=atk]').innerHTML = k('aim') + 'Attacks'; for (const q of 'qer') $(`#show [data-do=${q}]`).innerHTML = k(q) + I.skills[q][0]; this.paint(); }
  paint() {
    const is = { hero: this.key, do: this.now, look: this.cam.look, speed: String(this.speed) }; for (const k in is) $$(`#show [data-${k}]`).forEach(b => { const on = b.dataset[k] === is[k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); for (const k of ['loop', 'turn', 'pause']) { const b = $(`#show [data-sw=${k}]`), on = k === 'pause' ? this.paused : this[k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } $('#show [data-sw=pause]').textContent = this.paused ? 'Go on' : 'Stop the time';
  }
  /** What the skill is meant to do, so that it can be compared with how it looks. */
  say(k) { const s = INFO[this.key].skills[k], e = $('#shcap'); if (!e) return; if (k === 'stand') return; e.hidden = !s; if (s) { e.firstChild.textContent = s[0]; e.lastChild.textContent = s[1]; } }
}
