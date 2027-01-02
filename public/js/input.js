// Keyboard, mouse, gamepad and touch all end up as the same small command: steer, point, press, order (see orders.js).
// Every key can be changed. How a skill is aimed depends on its type in rules.js: unit, line, area, place, dir or self.
import { SKILLS, ITEM, AIM, READY, skill } from './rules.js';
import { EDGES } from './carry.js';
import { closest } from './orders.js';
/** The keys, in the order the settings show them. */
export const ACTIONS = { q: 'First skill', e: 'Second skill', r: 'Big skill', item: 'Use your treasure', aim: 'Attack and guard a place', hit: 'Attack the nearest', stop: 'Stop', use: 'Well or gate', home: 'Camera to your hero', up: 'Walk up', left: 'Walk left', down: 'Walk down', right: 'Walk right', map: 'Hide or show the small map', board: 'Stats of all players', chat: 'Chat' };
export const PRESETS = {
  arrows: { q: 'KeyQ', e: 'KeyW', r: 'KeyE', item: 'KeyR', aim: 'KeyA', hit: 'KeyJ', stop: 'KeyS', use: 'KeyG', home: 'Space', up: '', left: '', down: '', right: '', map: 'KeyM', board: 'Tab', chat: 'Enter' },
  wasd: { q: 'KeyQ', e: 'KeyE', r: 'KeyR', item: 'KeyF', aim: 'KeyX', hit: 'KeyJ', stop: 'KeyC', use: 'KeyG', home: 'Space', up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', map: 'KeyM', board: 'Tab', chat: 'Enter' },
};
const NAMES = { Space: 'Space', Enter: 'Enter', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Tab: 'Tab', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', CapsLock: 'Caps', Backspace: 'Back' };
export const keyName = c => !c ? '' : NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const GRIP = .09, TAP = .12; // dragging the map with the right button: see pulled()

export class Input {
  constructor(el) {
    this.k = {}; this.edge = {}; this.m = { x: 0, y: 0, down: false, right: false, t: -9, vx: 0, vy: 0, mt: -9, up: -9 }; this.keys = { ...PRESETS.arrows };
    this.aim = this.aimed = false; // the attack key was pressed: the next click says where
    this.armed = null; // a skill is being aimed: { a, by }. by: 'key' goes off when the key comes up, 'click' at the next click, 'tap' at the next touch of the garden or the small map
    this.spot = null; // where a click on the small map, or a finger, has sent a skill that reaches everywhere
    this.cast = 'hold'; // hold: shows while the key is down · now: at once · click: press, then click
    this.next = true; // auto attack: when one falls, on to the next close by
    this.arrows = 'walk'; this.edgePan = true; this.edgeV = 22; this.pad = null; this.padPrev = {}; this.touch = { on: false, mx: 0, mz: 0, atk: false }; this.on = false; this.onKey = () => {}; this.things = () => []; this.clicks = []; this.learn = []; this.press2 = null; this.hover = null; this.W = { x: 0, y: 0, in: false, ui: false };
    const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName), now = () => performance.now() / 1000, stamp = e => { const a = e.timeStamp / 1000, b = now(); return a > b - 1 && a <= b ? a : b; /* when the hand did it, not when I hear of it */ }, at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    addEventListener('keydown', e => {
      if (typing(e)) return; if (this.onKey(e.code, e)) { e.preventDefault(); return; } if (this.on && (e.shiftKey || e.ctrlKey) && !e.metaKey) { const a = ['q', 'e', 'r'].find(q => this.keys[q] === e.code); if (a && (e.ctrlKey || this.grow(a))) { e.preventDefault(); if (!e.repeat && this.grow(a)) this.learn.push(a); return; } } /* as in Dota: Ctrl and the key of a skill raise it. Shift does the same, for browsers that keep Ctrl for themselves */ if (!this.on || e.metaKey || e.ctrlKey && !/^Control/.test(e.code)) return; const K = this.keys; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return;
      this.k[e.code] = true; if (e.code === K.hit) this.tap = true; if (e.code === K.aim) { if (this.armed?.by === 'key') this.go(); this.aim = true; this.aimed = false; this.armed = null; } if (e.code === K.stop) this.stop = true; for (const a of EDGES) if (K[a] && K[a] === e.code) this.down(a);
    });
    addEventListener('keyup', e => { this.k[e.code] = false; if (e.code === 'KeyH' || e.code === 'F1') this.k[this.keys.home] = false; if (e.code === this.keys.aim && this.aimed) this.aim = false; const A = this.armed; if (A && A.by === 'key' && e.code === this.keys[A.a]) this.go(); }); addEventListener('blur', () => { this.k = {}; this.m.down = this.m.right = false; this.lost = true; this.armed = null; this.W.in = false; });
    addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const W = this.W; W.x = e.clientX; W.y = e.clientY; W.in = true; W.ui = e.target !== el; W.map = e.target.id === 'mini'; }, { passive: true }); document.documentElement.addEventListener('pointerleave', () => { this.W.in = false; });
    // While one mouse button is down, a second one only shows up as a move, so every event is asked which buttons are down now
    const mouse = e => { const [x, y] = at(e), B = e.buttons, M = this.m, T = stamp(e), gap = T - (M.mt || 0), rest = gap > .05; if (x !== M.x || y !== M.y) { const q = Math.max(.004, gap), u = rest ? 0 : .4; M.vx = M.vx * u + (x - M.x) / q * (1 - u); M.vy = M.vy * u + (y - M.y) / q * (1 - u); M.mt = T; } const vx = rest ? 0 : M.vx, vy = rest ? 0 : M.vy; M.x = x; M.y = y; M.t = T; for (const [b, bit, k] of [[0, 1, 'down'], [2, 2, 'right']]) { const d = !!(B & bit); if (d === M[k]) continue; if (d && (!this.on || e.button !== b)) continue; M[k] = d; if (d) { M.used = true; this.clicks.push({ b, x, y, t: T, vx, vy, from: rest ? T : M.mt }); } else if (b === 2) M.up = T; } };
    el.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') mouse(e); });
    el.addEventListener('pointerdown', e => { if (!this.on) return; const [x, y] = at(e); if (e.pointerType === 'touch') { this.clicks.push({ b: 0, x, y, touch: true }); return; } mouse(e); try { el.setPointerCapture(e.pointerId); } catch { } });
    for (const q of ['pointerup', 'pointercancel']) el.addEventListener(q, e => { if (e.pointerType === 'touch') return; if (this.m.right) this.m.up = stamp(e); if (q === 'pointerup') { [this.m.x, this.m.y] = at(e); } else this.lost = true; this.m.down = this.m.right = false; }); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  key(a) { return keyName(this.keys[a]); }
  /** How the skill or treasure under this key is aimed right now, or '' when there is nothing. */
  type(a) { const h = this.hero; return !h ? '' : a === 'item' ? h.item ? AIM[h.item] || 'self' : '' : a === 'use' ? 'self' : SKILLS[h.key][a].type; }
  spec(a) { const h = this.hero; return a === 'item' ? ITEM[h.item] : skill(h.key, a, Math.max(1, this.rank(a))); }
  /** Does it reach every place of the garden? Then the small map can be used to aim it. */
  wide(a) { return !!a && a !== 'use' && !!this.type(a) && this.type(a) !== 'self' && this.spec(a).range === Infinity; }
  onMap = () => null; // the place under the pointer when it is over the small map: see minimap.js
  rank = () => 1; // the level of one of my skills
  pick = () => {}; // a left click on somebody or on the ground: see look.js
  grow = () => false; // may this skill be raised right now?
  /** A skill key went down. */
  down(a) {
    this.aim = false; const T = this.type(a), h = this.hero, soon = h && (a === 'item' ? h.item : a !== 'use' && h.cd[a] <= READY && this.can?.(a)); if (this.armed?.a === a) { this.armed = null; return; } const c = this.armed?.by === 'click' ? this.clicks.findIndex(c => c.b === 0 && !c.map) : -1; if (c >= 0) this.clicks.splice(c, 1); if (c >= 0 || this.armed?.by === 'key') this.go(); this.armed = null; // the next key comes down before the first one is up: the first skill goes off now, it is not forgotten
    if (this.cast === 'now' || !T || T === 'self' || !soon) { this.edge[a] = true; return; } this.armed = { a, by: this.cast === 'hold' ? 'key' : 'click' };
  }
  /** Its button on the screen was pressed: with a mouse the next click says where, with a finger it goes off at once. */
  press(a) { if (this.touch.on && this.wide(a)) { this.armed = this.armed?.a === a ? null : { a, by: 'tap' }; return; } if (this.touch.on || this.type(a) === 'self' || !this.type(a) || !(a === 'item' || this.hero.cd[a] <= READY && this.can?.(a))) this.edge[a] = true; else this.armed = this.armed?.a === a ? null : { a, by: 'click' }; }
  go() { if (this.armed) { this.edge[this.armed.a] = true; this.armed = null; } }
  /** An attack click was made. While the key stays down, the next click is one too. */
  shot() { this.aimed = true; this.aim = !!this.k[this.keys.aim]; }
  /** Another hero is mine now: what was meant for the last one is off. Keys and buttons that are down stay down. */
  change() { this.edge = {}; this.tap = this.aim = false; this.armed = this.spot = null; this.clicks = []; this.learn = []; if (this.press2) { this.press2.off = true; this.press2.f = null; } }
  reset() { this.edge = {}; this.tap = this.aim = false; this.armed = this.spot = null; this.clicks = []; this.learn = []; this.press2 = null; this.k = {}; this.m.down = this.m.right = this.m.used = false; }
  /** The best thing to hit without a pointer: close, and roughly ahead. */
  ahead(h, foes, mx, mz) {
    let b = null, bs = 1e9; const R = Math.max(h.b.atk.range || 0, 7), mv = mx || mz ? Math.atan2(mx, mz) : h.yaw; for (const f of foes) { if (f.soft === false) continue; const d = Math.hypot(f.x - h.x, f.z - h.z); if (d > R + 1.5) continue; const a = Math.abs(((Math.atan2(f.x - h.x, f.z - h.z) - mv + 9.4248) % 6.2832) - 3.1416), s = d + a * 1.6 + (f.w || 0); if (s < bs) { bs = s; b = f; } } return b;
  }
  /** Whom would a skill for one person go to? The hero under the pointer, else the one closest to it, else the one being attacked. */
  whom(view, foes, orders, p) { const L = foes.filter(f => f.k === 'hero'), u = view.under(this.m.x, this.m.y, L); if (u) return u; let b = null, bd = 2.6; for (const f of L) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; b = f; } } return b || orders.foe && L.find(f => orders.foe.k === 'hero' && f.id === orders.foe.id) || null; }

  // h: my hero, view: for mouse -> world, foes: what I can hit, orders: what stands right now (orders.js carries it out)
  read(h, view, foes, orders, dt) {
    this.hero = h; const v = {}, k = this.k, K = this.keys, t = performance.now() / 1000, held = a => K[a] && k[K[a]] ? 1 : 0, walk = this.arrows === 'walk' ? 1 : 0, arrow = c => k[c] ? 1 : 0; let aim = null, hit = this.tap || !!held('hit'); this.tap = false; // a press shorter than one frame still counts
    let mx = (held('right') || walk * arrow('ArrowRight')) - (held('left') || walk * arrow('ArrowLeft')), mz = (held('down') || walk * arrow('ArrowDown')) - (held('up') || walk * arrow('ArrowUp'));
    if (this.touch.on) { if (Math.hypot(this.touch.mx, this.touch.mz) > .12) { mx = this.touch.mx; mz = this.touch.mz; } hit = hit || this.touch.atk; }
    const g = navigator.getGamepads ? [...(navigator.getGamepads() || [])].find(p => p && p.connected) : null; if (g) { const ax = g.axes, B = i => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .4), E = (i, a) => { const d = B(i); if (d && !this.padPrev[i]) this.edge[a] = true; this.padPrev[i] = d; if (d) this.padT = t; }; if (Math.hypot(ax[0], ax[1]) > .22) { mx = ax[0]; mz = ax[1]; this.padT = t; } if (Math.hypot(ax[2] || 0, ax[3] || 0) > .35) { this.padAim = Math.atan2(ax[2], ax[3]); this.padT = t; aim = { x: h.x + Math.sin(this.padAim) * 7, z: h.z + Math.cos(this.padAim) * 7 }; } if (B(7)) { hit = true; this.padT = t; } E(2, 'q'); E(3, 'e'); E(1, 'r'); E(4, 'item'); E(5, 'item'); E(0, 'use'); }
    const pad = this.padT && t - this.padT < 2, mouse = !pad && !this.touch.on && (t - this.m.t < 1.6 || this.m.down || this.m.used || this.m.t > 0);
    // clicks
    if (this.stop) { this.stop = this.aim = false; this.armed = null; this.edge = {}; v.cmd = ['x', 1]; }
    for (const c of this.clicks) {
      if (this.armed && c.b === 0 && this.wide(this.armed.a) && (c.map || c.touch)) { this.spot = c.map || view.ground(c.x, c.y); this.go(); continue; }
      if (c.map) { const q = orders.spot(c.map.x, c.map.z); this.armed = null; if (c.b === 2) { this.aim = false; v.cmd = ['w', q.x, q.z]; } else { v.cmd = ['c', q.x, q.z]; this.shot(); } view.mark(q.x, q.z, c.b !== 2); continue; } // on the small map
      if (this.armed && !c.touch) { if (c.b === 0) this.go(); else this.armed = null; if (c.b === 2) this.press2 = { t: c.t, x: c.x, y: c.y, vx: c.vx, vy: c.vy, from: c.from, off: true, p: view.ground(c.x, c.y) }; continue; } // a click sets the skill off, a right click puts it away
      const f = view.under(c.x, c.y, foes); if (c.b === 2) { this.press2 = { t: c.t, x: c.x, y: c.y, vx: c.vx, vy: c.vy, from: c.from, f, p: view.ground(c.x, c.y), off: this.aim }; this.aim = false; continue; }
      if (this.aim && !c.touch) { const q = this.near(view, c.x, c.y, foes) || view.ground(c.x, c.y); v.cmd = q.k ? ['a', q.k, q.id, 2] : ['c', q.x, q.z]; view.mark(q.x, q.z, true); this.shot(); continue; } if (!c.touch) { this.pick(c.x, c.y); continue; } // the left button only looks, as in Dota
      if (f) { v.cmd = ['a', f.k, f.id, this.next ? 4 : 0]; view.mark(f.x, f.z, true); } else v.cmd = ['x'];
    } this.clicks = [];
    if (this.learn.length && !this.wait) v['u' + this.learn.shift()] = true;
    // right button: a click attacks or walks when it comes up; held and dragged, it moves the camera and orders nothing
    const p2 = this.press2; if (p2) {
      if (!p2.on && this.m.right && this.pulled(p2, t)) { p2.on = true; p2.was = view.keep(); view.grab(p2.x, p2.y); } if (p2.on) view.drag(this.m.x, this.m.y);
      if (!this.m.right) { this.press2 = null; const tap = p2.on && (this.m.up >= p2.t ? this.m.up : t) - p2.t < TAP && !(p2.sure && Math.hypot(this.m.x - p2.x, this.m.y - p2.y) > 60); if (tap) view.undo(p2.was); if (p2.on && !tap) view.drop(); else if (!this.lost && !p2.off) { const f = p2.f && orders.find(p2.f); if (f) { v.cmd = ['a', p2.f.k, p2.f.id, this.next ? 4 : 0]; view.mark(f.x, f.z, true); } else { v.cmd = ['w', p2.p.x, p2.p.z]; view.mark(p2.p.x, p2.p.z); } } }
    } this.lost = false;
    this.scroll(view, dt, walk, arrow); if (hit) v.hit = true; v.mx = mx; v.mz = mz;
    // where I point: the mouse if there is one, else the stick, else whoever is in front of me
    if (!aim) { aim = this.spot || this.wide(Object.keys(this.edge)[0] || this.armed?.a) && this.onMap() || null; if (aim) { /* on the small map */ } else if (mouse) { aim = view.ground(this.m.x, this.m.y); } else { const o = orders.foe && orders.find(), b = o ? { x: o.x, z: o.z, vx: o.vx, vz: o.vz, k: orders.foe.k, id: orders.foe.id } : this.ahead(h, foes, mx, mz), A = h.b.atk, dir = mx || mz ? Math.atan2(mx, mz) : h.yaw; if (b) { const lead = A.v ? Math.hypot(b.x - h.x, b.z - h.z) / A.v * .8 : 0; aim = { x: b.x + (b.vx || 0) * lead, z: b.z + (b.vz || 0) * lead }; this.auto = b; } else { aim = { x: h.x + Math.sin(dir) * 6, z: h.z + Math.cos(dir) * 6 }; this.auto = null; } } } v.ax = aim.x; v.az = aim.z;
    const who = a => { const f = mouse ? this.whom(view, foes, orders, aim) : this.auto?.k === 'hero' ? this.auto : foes.filter(q => q.k === 'hero').sort((p, q) => Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z))[0]; return f ? { k: 'hero', id: f.id } : null; };
    if (!this.wait) for (const a in this.edge) { delete this.edge[a]; this.aim = false; v[a] = true; if (this.type(a) === 'unit') v.tg = who(a); this.spot = null; break; } /* one after the other, in the order they were pressed */ if (this.armed && (h.dead > 0 || this.armed.a === 'item' && !h.item)) this.armed = null;
    const A = this.armed; this.show = A && A.by !== 'tap' ? { type: this.type(A.a), s: this.spec(A.a), a: A.a, x: aim.x, z: aim.z, tg: this.type(A.a) === 'unit' ? who(A.a) : null } : this.aim ? { type: 'attack', x: aim.x, z: aim.z } : null;
    this.hover = mouse && !this.press2?.on && !this.W.ui ? this.aim ? this.near(view, this.m.x, this.m.y, foes) : view.under(this.m.x, this.m.y, foes) : null; return v;
  }
  /** Is the right button pulling the map, or is this only a click of a hand in motion? Whoever clicks in passing keeps his speed or slows down.
   *  Whoever pulls goes further than that, or another way: then the map sticks to his hand at once. What still moves after GRIP is a pull in any case.
   *  A start that was over before TAP was a click after all; the camera goes back. */
  pulled(p, t) {
    const dx = this.m.x - p.x, dy = this.m.y - p.y, e = Math.min(.1, Math.max(0, (this.m.mt || t) - (p.from ?? p.t))), d = Math.hypot(dx, dy); if (d < 7) return false; const fly = Math.hypot(p.vx || 0, p.vy || 0) * e;
    if (Math.hypot(dx - (p.vx || 0) * e, dy - (p.vy || 0) * e) > 7 + fly * .6) return p.sure = true; return t - p.t >= GRIP;
  }
  /** What an attack click takes: what is right under the pointer, else the closest thing inside the small circle around it, else nothing (the ground). */
  near(view, x, y, foes) {
    const L = this.things(), p = view.ground(x, y); let b = view.under(x, y, foes) || view.under(x, y, L) || closest(foes, p.x, p.z), bd = 1.3; if (!b) for (const f of L) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; b = f; } } return b;
  }
  /** The camera at the edge of the screen, or with the arrow keys. */
  scroll(view, dt, walk, arrow) {
    let x = 0, z = 0; if (!walk) { x = arrow('ArrowRight') - arrow('ArrowLeft'); z = arrow('ArrowDown') - arrow('ArrowUp'); }
    const W = this.W; if (this.edgePan && W.in && !this.touch.on && !this.press2?.on) { const e = W.ui ? 2 : 22, w = innerWidth, h = innerHeight; if (W.x < e) x = -1; else if (W.x > w - 1 - e) x = 1; if (W.y < e) z = -1; else if (W.y > h - 1 - e) z = 1; }
    if (x || z) { const q = this.edgeV * dt / Math.hypot(x, z); view.pan(x * q, z * q); } this.panning = !!(x || z);
    const hold = this.keys.home && this.k[this.keys.home]; this.homeT = hold ? (this.homeT || 0) + dt : 0; if (this.homeT > .22) view.home(true, true); // held down, it keeps the camera on the hero
  }
}
