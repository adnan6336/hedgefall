// Keyboard, mouse, gamepad and touch all end up as the same small command for the simulation.
// Clicks become standing orders (orders.js); keys and sticks steer by hand and win over them.
export const SCHEMES = {
  wasd: { label: 'WASD + mouse', q: ['KeyQ', 'Q'], e: ['KeyE', 'E'], r: ['KeyR', 'R'], item: ['KeyF', 'F'], use: ['KeyG', 'G'], aim: ['KeyX', 'X'], move: 'W A S D', letters: true },
  arrows: { label: 'Mouse + QWE', q: ['KeyQ', 'Q'], e: ['KeyW', 'W'], r: ['KeyE', 'E'], item: ['KeyR', 'R'], use: ['KeyG', 'G'], aim: ['KeyA', 'A'], move: 'Arrow keys', letters: false },
};
const HOLD = .2; // seconds: a shorter press is a click, a longer one keeps attacking where you point
const GRIP = .15; // the same for dragging the map with the right button: a quick click counts as a click even while the mouse flies
export class Input {
  constructor(el) {
    this.k = {}; this.edge = {}; this.m = { x: 0, y: 0, down: false, right: false, t: -9 }; this.scheme = 'arrows'; /* aim: the attack key was pressed, the next click says where */ this.aim = this.aimed = false; this.pad = null; this.padPrev = {}; this.touch = { on: false, mx: 0, mz: 0, atk: false }; this.on = false; this.onKey = () => {}; this.things = () => []; this.clicks = []; this.press0 = null; this.press2 = null; this.castT = -1; this.hit = false; this.hover = null;
    const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName), now = () => performance.now() / 1000, at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    addEventListener('keydown', e => { if (typing(e)) return; if (this.onKey(e.code, e)) { e.preventDefault(); return; } if (!this.on) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.k[e.code] = true; if (e.code === 'KeyJ') this.tap = true; if (e.code === SCHEMES[this.scheme].aim[0]) { this.aim = true; this.aimed = false; } if (e.code === 'KeyS' && !SCHEMES[this.scheme].letters) this.stop = true; for (const a of ['q', 'e', 'r', 'item', 'use']) if (SCHEMES[this.scheme][a][0] === e.code) this.edge[a] = true; } });
    addEventListener('keyup', e => { this.k[e.code] = false; if (e.code === SCHEMES[this.scheme].aim[0] && this.aimed) this.aim = false; }); addEventListener('blur', () => { this.k = {}; this.m.down = this.m.right = false; this.lost = true; });
    // While one mouse button is down, a second one only shows up as a move, so every event is asked which buttons are down now
    const mouse = e => { const [x, y] = at(e), B = e.buttons, M = this.m; M.x = x; M.y = y; M.t = now(); for (const [b, bit, k] of [[0, 1, 'down'], [2, 2, 'right']]) { const d = !!(B & bit); if (d === M[k]) continue; if (d && (!this.on || e.button !== b)) continue; M[k] = d; if (d) { M.used = true; this.clicks.push({ b, x, y }); } } };
    el.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') mouse(e); });
    el.addEventListener('pointerdown', e => { if (!this.on) return; const [x, y] = at(e); if (e.pointerType === 'touch') { this.clicks.push({ b: 0, x, y, touch: true }); return; } mouse(e); try { el.setPointerCapture(e.pointerId); } catch { } });
    for (const q of ['pointerup', 'pointercancel']) el.addEventListener(q, e => { if (e.pointerType === 'touch') return; if (q === 'pointerup') { [this.m.x, this.m.y] = at(e); } else this.lost = true; this.m.down = this.m.right = false; }); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  key(a) { return SCHEMES[this.scheme][a][1]; }
  press(a) { this.edge[a] = true; }
  /** An attack click was made. While the key stays down, the next click is one too. */
  shot() { this.aimed = true; this.aim = !!this.k[SCHEMES[this.scheme].aim[0]]; }
  reset() { this.edge = {}; this.tap = this.aim = false; this.clicks = []; this.press0 = this.press2 = null; this.castT = -1; this.k = {}; this.m.down = this.m.right = this.m.used = false; }
  /** The best thing to hit without a pointer: close, and roughly ahead. */
  ahead(h, foes, mx, mz) {
    let b = null, bs = 1e9; const R = Math.max(h.b.atk.range || 0, 7), mv = mx || mz ? Math.atan2(mx, mz) : h.yaw; for (const f of foes) { if (f.soft === false) continue; const d = Math.hypot(f.x - h.x, f.z - h.z); if (d > R + 1.5) continue; const a = Math.abs(((Math.atan2(f.x - h.x, f.z - h.z) - mv + 9.4248) % 6.2832) - 3.1416), s = d + a * 1.6 + (f.w || 0); if (s < bs) { bs = s; b = f; } } return b;
  }
  // h: my hero, view: for mouse -> world, foes: what I can hit, orders: my standing orders, lag: how late I see the others
  read(h, view, foes, orders, dt, lag = 0) {
    const u = {}, k = this.k, S = SCHEMES[this.scheme], L = S.letters, t = performance.now() / 1000; let mx = (k.ArrowRight || L && k.KeyD ? 1 : 0) - (k.ArrowLeft || L && k.KeyA ? 1 : 0), mz = (k.ArrowDown || L && k.KeyS ? 1 : 0) - (k.ArrowUp || L && k.KeyW ? 1 : 0), aim = null, hit = this.tap || !!k.KeyJ; this.tap = false; // a press shorter than one frame still counts
    if (this.touch.on) { if (Math.hypot(this.touch.mx, this.touch.mz) > .12) { mx = this.touch.mx; mz = this.touch.mz; } hit = hit || this.touch.atk; }
    const g = navigator.getGamepads ? [...(navigator.getGamepads() || [])].find(p => p && p.connected) : null; if (g) { const ax = g.axes, B = i => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .4), E = (i, a) => { const d = B(i); if (d && !this.padPrev[i]) this.edge[a] = true; this.padPrev[i] = d; if (d) this.padT = t; }; if (Math.hypot(ax[0], ax[1]) > .22) { mx = ax[0]; mz = ax[1]; this.padT = t; } if (Math.hypot(ax[2] || 0, ax[3] || 0) > .35) { this.padAim = Math.atan2(ax[2], ax[3]); this.padT = t; aim = { x: h.x + Math.sin(this.padAim) * 7, z: h.z + Math.cos(this.padAim) * 7 }; } if (B(7)) { hit = true; this.padT = t; } E(2, 'q'); E(3, 'e'); E(1, 'r'); E(4, 'item'); E(5, 'item'); E(0, 'use'); }
    const pad = this.padT && t - this.padT < 2, mouse = !pad && !this.touch.on && (t - this.m.t < 1.6 || this.m.down || this.m.used || L && this.m.t > 0);
    // clicks: on somebody, on the ground, or held down
    if (this.stop) { this.stop = this.aim = false; orders.clear(); }
    for (const c of this.clicks) {
      if (c.map) { const q = orders.spot(c.map.x, c.map.z); if (c.b === 2) { this.aim = false; orders.walk(q.x, q.z); } else { orders.charge(q.x, q.z); this.shot(); } view.mark(q.x, q.z, c.b !== 2); this.press0 = null; continue; } // on the small map
      const f = view.under(c.x, c.y, foes); if (c.b === 2) { this.press2 = { t, x: c.x, y: c.y, f, p: view.ground(c.x, c.y), off: this.aim }; this.aim = false; continue; }
      if (this.aim && !c.touch) { const q = f || view.under(c.x, c.y, this.things()) || view.ground(c.x, c.y); if (q.k) orders.attack(q); else orders.charge(q.x, q.z); view.mark(q.x, q.z, true); this.press0 = null; this.shot(); continue; } if (f) { orders.attack(f); view.mark(f.x, f.z, true); this.press0 = null; continue; }
      const p = view.ground(c.x, c.y); if (c.touch) orders.clear(); else { orders.clear(); this.press0 = { t, p }; }
    } this.clicks = [];
    const p0 = this.press0; if (p0 && !this.m.down) { this.press0 = null; if (t - p0.t < HOLD) { orders.walk(p0.p.x, p0.p.z); view.mark(p0.p.x, p0.p.z); } } let point = !!p0 && this.m.down && t - p0.t >= HOLD;
    // right button: a click attacks or walks when it comes up; held and dragged, it moves the camera and orders nothing
    const p2 = this.press2; if (p2) {
      if (!p2.on && this.m.right && t - p2.t >= GRIP && Math.hypot(this.m.x - p2.x, this.m.y - p2.y) > 5) { p2.on = true; view.grab(p2.x, p2.y); } if (p2.on) view.drag(this.m.x, this.m.y);
      if (!this.m.right) { this.press2 = null; if (p2.on) view.drop(); else if (!this.lost && !p2.off) { const f = p2.f && orders.find(p2.f); if (f) { orders.attack(p2.f); view.mark(f.x, f.z, true); } else { orders.walk(p2.p.x, p2.p.z); view.mark(p2.p.x, p2.p.z); } } }
    } this.lost = false; if (mx || mz) { if (!this.press2?.on) view.home(); }
    // the attack key, the touch button and the pad trigger: one press fights the nearest foe from where you stand
    if (hit && !this.hit && !aim && !orders.foe) { const f = this.ahead(h, foes, mx, mz); if (f) orders.attack(f, true); } this.hit = hit;
    // The mouse never turns the hero: he looks where he walks, at whoever he attacks, or where a skill goes.
    // skills go where you point, not where the standing order looks
    for (const a of ['q', 'e', 'r', 'item', 'use']) if (this.edge[a]) { this.aim = false; u[a] = true; if (a === 'item' ? h.item : a !== 'use' && h.cd[a] <= .28) this.castT = t + .3; } this.edge = {};
    const cast = t < this.castT || !!h.act && h.act.k !== 'atk' && !h.act.done, steer = !!(mx || mz), o = orders.step(h, dt, steer, lag, foes); if (o && !(mx || mz)) { mx = o.mx; mz = o.mz; }
    u.mx = mx; u.mz = mz; const lock = !!orders.foe && !!o && o.ax !== undefined; u.atk = !cast && (point || hit && !lock || lock && o.atk); if (lock && u.atk && !point && (orders.foe.k === 'drop' || orders.foe.k === 'chest')) u.brk = true;
    if (lock && !cast && !point && !aim) { u.ax = o.ax; u.az = o.az; u.face = o.face && !steer; }
    else {
      if (!aim) { if (mouse) aim = view.ground(this.m.x, this.m.y); else if (lock) { aim = { x: o.ax, z: o.az }; u.soft = true; } else { const b = this.ahead(h, foes, mx, mz), A = h.b.atk, mv = mx || mz ? Math.atan2(mx, mz) : h.yaw; if (b) { const lead = (A.v ? Math.hypot(b.x - h.x, b.z - h.z) / A.v * .8 : 0) + lag * .85; aim = { x: b.x + (b.vx || 0) * lead, z: b.z + (b.vz || 0) * lead }; u.soft = true; } else aim = { x: h.x + Math.sin(mv) * 6, z: h.z + Math.cos(mv) * 6 }; } }
      u.ax = aim.x; u.az = aim.z; u.face = cast || !!u.atk || this.padAim !== undefined && pad;
    }
    this.hover = mouse && !this.press2?.on ? view.under(this.m.x, this.m.y, foes) || this.aim && view.under(this.m.x, this.m.y, this.things()) || null : null; return u;
  }
}
