// Keyboard, mouse, gamepad and touch all end up as the same small command for the simulation.
export const SCHEMES = {
  wasd: { label: 'WASD + mouse', q: ['KeyQ', 'Q'], e: ['KeyE', 'E'], r: ['KeyR', 'R'], item: ['KeyF', 'F'], use: ['Space', 'Space'], move: 'W A S D', letters: true },
  arrows: { label: 'Arrows + QWE', q: ['KeyQ', 'Q'], e: ['KeyW', 'W'], r: ['KeyE', 'E'], item: ['KeyR', 'R'], use: ['Space', 'Space'], move: 'Arrow keys', letters: false },
};
export class Input {
  constructor(el) {
    this.k = {}; this.edge = {}; this.m = { x: 0, y: 0, down: false, t: -9 }; this.scheme = 'wasd'; this.goal = null; this.pad = null; this.padPrev = {}; this.touch = { on: false, mx: 0, mz: 0, atk: false }; this.on = false; this.onKey = () => {};
    const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
    addEventListener('keydown', e => { if (typing(e)) return; if (this.onKey(e.code, e)) { e.preventDefault(); return; } if (!this.on) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.k[e.code] = true; for (const a of ['q', 'e', 'r', 'item', 'use']) if (SCHEMES[this.scheme][a][0] === e.code) this.edge[a] = true; } });
    addEventListener('keyup', e => { this.k[e.code] = false; }); addEventListener('blur', () => { this.k = {}; this.m.down = false; });
    el.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = el.getBoundingClientRect(); this.m.x = e.clientX - r.left; this.m.y = e.clientY - r.top; this.m.t = performance.now() / 1000; });
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; this.m.t = performance.now() / 1000; if (e.button === 0) this.m.down = this.m.tap = true; if (e.button === 2) this.m.right = this.m.walk = true; try { el.setPointerCapture(e.pointerId); } catch { } });
    el.addEventListener('pointerup', e => { if (e.button === 0) this.m.down = false; if (e.button === 2) this.m.right = false; }); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  key(a) { return SCHEMES[this.scheme][a][1]; }
  press(a) { this.edge[a] = true; }
  // h: my hero, view: for mouse -> ground, foes: visible targets, route(x,z): next step on the way
  read(h, view, foes, route) {
    const u = {}, k = this.k, S = SCHEMES[this.scheme], L = S.letters; let mx = (k.ArrowRight || L && k.KeyD ? 1 : 0) - (k.ArrowLeft || L && k.KeyA ? 1 : 0), mz = (k.ArrowDown || L && k.KeyS ? 1 : 0) - (k.ArrowUp || L && k.KeyW ? 1 : 0), aim = null, atk = this.m.down || this.m.tap || !!k.KeyJ || (!L && !!k.KeyA), t = performance.now() / 1000;
    if (this.touch.on) { if (Math.hypot(this.touch.mx, this.touch.mz) > .12) { mx = this.touch.mx; mz = this.touch.mz; } atk = atk || this.touch.atk; }
    const g = navigator.getGamepads ? [...(navigator.getGamepads() || [])].find(p => p && p.connected) : null; if (g) { const ax = g.axes, B = i => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .4), E = (i, a) => { const d = B(i); if (d && !this.padPrev[i]) this.edge[a] = true; this.padPrev[i] = d; if (d) this.padT = t; }; if (Math.hypot(ax[0], ax[1]) > .22) { mx = ax[0]; mz = ax[1]; this.padT = t; } if (Math.hypot(ax[2] || 0, ax[3] || 0) > .35) { this.padAim = Math.atan2(ax[2], ax[3]); this.padT = t; aim = { x: h.x + Math.sin(this.padAim) * 7, z: h.z + Math.cos(this.padAim) * 7 }; } if (B(7)) { atk = true; this.padT = t; } E(2, 'q'); E(3, 'e'); E(1, 'r'); E(4, 'item'); E(5, 'item'); E(0, 'use'); }
    const pad = this.padT && t - this.padT < 2, mouse = !pad && !this.touch.on && (t - this.m.t < 1.6 || this.m.down || L && this.m.t > 0);
    if ((this.m.right || this.m.walk) && !this.touch.on) { const p = view.ground(this.m.x, this.m.y); this.goal = p; this.goalT = t; } if (mx || mz) this.goal = null;
    if (this.goal) { const d = Math.hypot(this.goal.x - h.x, this.goal.z - h.z); if (d < .35 || h.dead > 0) this.goal = null; else { const n = route(this.goal.x, this.goal.z), dx = n[0] - h.x, dz = n[1] - h.z, q = Math.hypot(dx, dz) || 1; mx = dx / q; mz = dz / q; } }
    this.m.tap = this.m.walk = false; u.mx = mx; u.mz = mz; u.atk = atk;
    if (!aim) { if (mouse) aim = view.ground(this.m.x, this.m.y); else { // no pointer: help by facing the best target ahead
      let b = null, bs = 1e9; const A = h.b.atk, R = Math.max(A.range || 0, 7), mv = mx || mz ? Math.atan2(mx, mz) : h.yaw; for (const f of foes) { const d = Math.hypot(f.x - h.x, f.z - h.z); if (d > R + 1.5) continue; let a = Math.abs(((Math.atan2(f.x - h.x, f.z - h.z) - mv + 9.4248) % 6.2832) - 3.1416); const s = d + a * 1.6 + (f.w || 0); if (s < bs) { bs = s; b = f; } } if (b) { const lead = A.v ? Math.hypot(b.x - h.x, b.z - h.z) / A.v : 0; aim = { x: b.x + (b.vx || 0) * lead * .8, z: b.z + (b.vz || 0) * lead * .8 }; u.soft = true; } else aim = { x: h.x + Math.sin(mv) * 6, z: h.z + Math.cos(mv) * 6 }; } }
    u.ax = aim.x; u.az = aim.z; u.face = mouse || (this.padAim !== undefined && pad) || u.soft; for (const a of ['q', 'e', 'r', 'item', 'use']) if (this.edge[a]) u[a] = true; this.edge = {}; this.mouseAim = mouse; return u;
  }
}
