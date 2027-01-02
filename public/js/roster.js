// The hero selection: a wheel of cards. The one in the middle is alive, the real hero of the game; the others are pictures of the
// same models. They have a small canvas of their own, so that the cards can turn and overlap freely and the garden can rest meanwhile.
import * as THREE from 'three';
import { INFO, ORDER } from './data.js';
import { SPEC } from './view.js';
import { Animator, buildSkinned } from './rig.js';
import { fogU } from './world.js';
import * as snd from './audio.js';
const $ = (s, r = document) => r.querySelector(s), N = ORDER.length, rad = d => d * Math.PI / 180, wrap = o => { o = (o % N + N) % N; return o > N / 2 ? o - N : o; };
// A card measures 20 x 25.25 em. The picture stands 2.5 em above its lower edge and reaches out of the top: 20 x 32 em, not quite three metres of the hero.
const W = 20, H = 32, TALL = 2.94, LOW = -.02, YAW = rad(26), PITCH = rad(7), DIST = 11;
/** The colour of the ground behind a hero: his own, darkened until white writing on it is easy to read. */
export function ground(c, ink) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = rgb(c), b = rgb(ink), lum = q => q.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  for (let t = 0; ; t += .03) { const m = a.map((v, i) => v + (b[i] - v) * t); if (t >= 1 || 1.05 / (lum(m) + .05) >= 5.2) return `rgb(${m.map(Math.round).join(' ')})`; }
}
export class Roster {
  constructor(app) { this.app = app; this.i = -1; this.turn = 0; this.L = []; }
  /** The ten cards and everybody's picture. */
  async build(icons) {
    const box = $('#picks'), arrow = (k, d, t) => `<button class="arr ${k}" aria-label="${t}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg></button>`;
    box.innerHTML = `<div class="in">${ORDER.map((k, i) => `<button class="pick" data-i="${i}" style="--c:${INFO[k].color}" aria-label="${INFO[k].name}, ${INFO[k].role}"><span class="sh"></span><span class="cut"><span class="bg"></span><canvas class="im"></canvas><span class="pl"><b>${INFO[k].name}</b><small>${INFO[k].role}</small></span><span class="dim"></span></span><span class="ring"></span></button>`).join('')}</div>${arrow('l', 'M15 4l-8 8 8 8', 'Previous hero')}${arrow('r', 'M9 4l8 8-8 8', 'Next hero')}`;
    this.L = [...box.querySelectorAll('.pick')].map((b, i) => ({ b, i, k: ORDER[i], im: $('.im', b), deep: ground(INFO[ORDER[i]].color, INFO[ORDER[i]].ink), o: wrap(i) })); this.hands(box);
    try {
      const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 0); this.el = r.domElement; this.el.className = 'live'; this.sc = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(15, W / H, 1, 40);
      for (const c of this.L) { const s = SPEC[c.k]; c.an = new Animator(s); c.m = buildSkinned(s, c.an); c.m.shadow.visible = false; c.m.root.visible = false; c.size = s.size || 1; c.m.root.scale.setScalar(c.size); this.sc.add(c.m.root); for (let n = 0; n < 24; n++) this.move(c, 1 / 60); }
      this.measure(); this.fit(); new ResizeObserver(() => { clearTimeout(this.late); this.late = setTimeout(() => this.fit(), 140); }).observe($('.cut', box));
    } catch (e) { console.warn('No second canvas here, so the cards show still pictures', e); this.r = null; for (const c of this.L) c.im.replaceWith(Object.assign(new Image(), { src: icons[c.k], className: 'im flat', alt: '' })); }
  }
  move(c, dt) { c.an.update({ dt, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, scale: c.size }); }
  /** Draw one hero. */
  draw(c) { for (const q of this.L) q.m.root.visible = q === c; const y = LOW + c.tall / 2, a = Math.cos(YAW), b = Math.sin(YAW), X = c.x * a, Z = -c.x * b; this.cam.position.set(X + b * Math.cos(PITCH) * DIST, y + Math.sin(PITCH) * DIST, Z + a * Math.cos(PITCH) * DIST); this.cam.lookAt(X, y, Z); this.cam.fov = Math.atan(c.tall / 2 / DIST) * 360 / Math.PI; this.cam.updateProjectionMatrix(); fogU.uFogP.value.set(0, 0, 90, 99); this.r.render(this.sc, this.cam); }
  /** A still picture of him as he stands now, for when his card is not in the middle. */
  still(c) { this.draw(c); const w = this.el.width, h = this.el.height; if (c.im.width !== w || c.im.height !== h) { c.im.width = w; c.im.height = h; } const g = c.im.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(this.el, 0, 0); }
  /** Everybody stands in the middle of his card, with his weapon, and nobody is so tall that he reaches the buttons at the top. */
  measure() {
    const t = document.createElement('canvas'), w = t.width = 72, h = t.height = Math.round(w * H / W), g = t.getContext('2d', { willReadFrequently: true }); this.r.setSize(w * 3, h * 3, false);
    for (const c of this.L) {
      c.x = 0; c.tall = 3.8; this.draw(c); g.clearRect(0, 0, w, h); g.drawImage(this.el, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; let a = w, b = 0, s = 0, n = 0, top = h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 90) { a = Math.min(a, x); b = Math.max(b, x); s += x; n++; top = Math.min(top, y); }
      if (n) c.x = ((a + b) / 2 * .65 + s / n * .35 - w / 2 + .5) / w * c.tall * W / H; c.tall = Math.max(TALL, (1 - top / h) * c.tall * H / 27.4);
    }
  }
  fit() {
    if (!this.r) return; const e = $('.cut', this.L[0].b), k = Math.min(2, window.devicePixelRatio || 1), w = Math.round(e.offsetWidth * k), h = Math.round(w * H / W); if (!w || Math.abs(w - this.el.width) < 3) return; this.r.setPixelRatio(1); this.r.setSize(w, h, false); for (const c of this.L) this.still(c); if (this.i >= 0) this.draw(this.L[this.i]);
  }
  /** Turn the wheel to this hero. */
  show(i, quiet) {
    const old = this.i; if (!this.L.length) return; const c = this.L[i], d = old < 0 ? i : wrap(i - old); document.querySelector('#menu').style.setProperty('--bg', c.deep); document.querySelector('#menu').style.setProperty('--c', INFO[c.k].color); if (old === i) return; this.i = i;
    for (const q of this.L) { if (q.late) { clearTimeout(q.late); q.late = 0; this.jump(q); } const u = q.o - d, to = wrap(u); q.o = to; if (u !== to) { this.put(q, u, true); q.late = setTimeout(() => { q.late = 0; this.jump(q, true); }, 360); } else this.put(q, to); q.b.classList.toggle('on', q.i === i); q.b.setAttribute('aria-pressed', q.i === i); }
    if (this.r) { if (old >= 0) this.still(this.L[old]); c.im.after(this.el); if (!quiet) c.an.play('win'); this.draw(c); }
  }
  /** Who leaves the wheel on one side comes back on the other, unseen. */
  jump(q, fade) { const s = q.b.style; s.transition = 'none'; this.put(q, q.o, fade); void q.b.offsetWidth; s.transition = ''; if (fade) this.put(q, q.o); }
  put(q, o, gone) {
    const a = Math.abs(o), s = Math.sign(o), on = o === 0, e = q.b.style; e.transform = on ? 'none' : `translateX(${s * (7.5 + a * 10.3)}em) translateZ(${-a * 7.5}em) rotateY(${-s * 34}deg) scale(.9)`; e.zIndex = 20 - a; e.opacity = a < 4 && !gone ? 1 : 0; e.pointerEvents = a < 4 && !gone ? '' : 'none'; e.setProperty('--dim', on ? 0 : .04 + Math.min(a, 4) * .1); q.b.dataset.side = on ? '' : s > 0 ? 'r' : 'l'; q.b.tabIndex = a < 4 ? 0 : -1;
  }
  /** One card on. In a room, heroes that somebody else has are passed over. */
  step(d) { const A = this.app; for (let n = 1; n < N; n++) { const j = ((A.sel + d * n) % N + N) % N; if (!A.taken(j)) { A.pick(j); return; } } }
  /** Clicked again: he shows what he can do. */
  again() { const c = this.L[this.i]; if (!this.r) return; const M = ['atk1', 'atk2', 'win'].filter(k => SPEC[c.k].clips[k]); c.an.play(M[c.n = ((c.n ?? -1) + 1) % M.length]); snd.start(); snd.play('ui', .6); }
  frame(dt) { const c = this.L[this.i]; if (!this.r || !c) return; this.move(c, dt); this.draw(c); }
  hands(box) { // click, wheel, drag or swipe
    let x = null, moved = false, last = 0; box.addEventListener('pointerdown', e => { x = e.clientX; moved = false; }); addEventListener('pointermove', e => { if (x === null) return; const d = e.clientX - x; if (Math.abs(d) < (moved ? 130 : 44)) return; moved = true; x = e.clientX; this.step(d < 0 ? 1 : -1); }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { x = null; });
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (moved || !b) return; b.blur(); if (b.classList.contains('arr')) this.step(b.classList.contains('l') ? -1 : 1); else if (+b.dataset.i === this.app.sel) this.again(); else this.app.pick(+b.dataset.i); });
    box.addEventListener('wheel', e => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) < 6 || performance.now() - last < 170) return; last = performance.now(); this.step(d > 0 ? 1 : -1); }, { passive: true });
  }
}
