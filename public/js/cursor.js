// The mouse pointer: a real system cursor with our own drawing, so it moves with no delay at any frame rate.
// Safari and Firefox on a Mac hide the system cursor on every key press, so there we draw it into the page instead.
// The tip of the arrow and the tip of the sword are the same point: nothing jumps when it changes over a foe.
// While the map is dragged it is a cross of arrows around the spot you hold, always small.
// The system cursor runs a little ahead of the picture. While the map is dragged that would look as if the map were lagging, so then
// ours is drawn into the page, in the same frame as the map: the two are glued together.
// Browsers show their own arrow instead of a cursor over 32 px that would stick out of the window, so near the edges ours shrinks.
const BIG = 44, SMALL = 32;
const draw = (edge, inside, dark = 3, light = 5, f = dark > 3 ? 'none' : 0) => `<g stroke-linejoin="round" stroke-linecap="round"><path d="${edge}" fill="${f || '#fff'}" stroke="#fff" stroke-width="${light}"/><path d="${edge}" fill="${f || '#0d1f2b'}" stroke="#0d1f2b" stroke-width="${dark}"/>${inside}</g>`, MID = { grip: 1, aim: 1 }; // these two are drawn around the point they show
const ART = {
  move: draw('M3 3L28 13L17.8 17.8L13 28Z', '<path d="M3 3L28 13L17.8 17.8Z" fill="#9df5ff"/><path d="M3 3L17.8 17.8L13 28Z" fill="#1f7ae0"/>'),
  aim: draw('M16 5a11 11 0 1 0 .01 0M16 1.5V9M16 23V30.5M1.5 16H9M23 16H30.5', '<path d="M16 5a11 11 0 1 0 .01 0M16 1.5V9M16 23V30.5M1.5 16H9M23 16H30.5" fill="none" stroke="#ff3b2f" stroke-width="2.6"/><circle cx="16" cy="16" r="2.2" fill="#ff3b2f" stroke="#0d1f2b" stroke-width="1.4"/>', 6.4, 9),
  grip: draw('M16 1.5L21 8H11ZM30.5 16L24 21V11ZM16 30.5L11 24H21ZM1.5 16L8 11V21ZM16 13a3 3 0 1 0 .01 0Z', '<path d="M16 1.5L21 8H11ZM30.5 16L24 21V11ZM16 30.5L11 24H21ZM1.5 16L8 11V21ZM16 13a3 3 0 1 0 .01 0Z" fill="#ffd23f"/>'),
  foe: draw('M3 3L12.2 5.2L20.8 13.8L23 11.4L27 15.4L24.4 18L28.6 22.2L22.2 28.6L18 24.4L15.4 27L11.4 23L13.8 20.8L5.2 12.2Z', '<path d="M3 3L12.2 5.2L21.4 14.4L17.9 17.9Z" fill="#ff9b8f"/><path d="M3 3L17.9 17.9L14.4 21.4L5.2 12.2Z" fill="#e8190f"/><path d="M22.4 20L28.6 22.2L22.2 28.6L20 22.4Z" fill="#8a4522"/><path d="M23 11.4L27 15.4L15.4 27L11.4 23Z" fill="#ffd23f"/>'),
};
const tip = (s, k) => Math.round(s * (MID[k] ? 16 : 3) / 32), svg = (k, s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 32 32">${ART[k]}</svg>`;
const made = {}, css = (k, s) => made[k + s] ||= `url("data:image/svg+xml,${encodeURIComponent(svg(k, s))}") ${tip(s, k)} ${tip(s, k)}, ${k === 'foe' || k === 'aim' ? 'crosshair' : k === 'grip' ? 'move' : 'default'}`;

export class Cursor {
  constructor(canvas, force) {
    const ua = navigator.userAgent, mac = /Mac/.test(navigator.platform || ua) && !navigator.maxTouchPoints; this.soft = force || mac && !/Chrom(e|ium)\//.test(ua); this.c = canvas; this.k = 'move'; this.s = SMALL; const R = document.documentElement;
    if (this.soft) {
      R.classList.add('softcur'); const el = this.el = document.createElement('div'); el.id = 'cur'; el.innerHTML = svg('move', BIG) + svg('foe', BIG) + svg('grip', SMALL) + svg('aim', SMALL); el.hidden = true; document.body.append(el);
      addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; el.hidden = false; el.style.transform = `translate3d(${e.clientX - tip(BIG)}px,${e.clientY - tip(BIG)}px,0)`; }, { passive: true }); R.addEventListener('pointerleave', () => { el.hidden = true; }); return;
    }
    const size = (x, y) => { const s = x > tip(BIG) && y > tip(BIG) && x < innerWidth - BIG && y < innerHeight - BIG ? BIG : SMALL; if (s !== this.s) { this.s = s; this.show(); } };
    addEventListener('pointermove', e => { if (e.pointerType !== 'touch') size(e.clientX, e.clientY); }, { passive: true }); this.show();
  }
  /** at: {x, y} while the map is being dragged, else null. */
  hold(at) {
    if (this.soft || !at && !this.held) return; if (!at) { this.held = false; this.hand.hidden = true; this.show(); return; } if (!this.hand) { const el = this.hand = document.createElement('div'); el.id = 'hand'; el.innerHTML = svg('grip', SMALL); document.body.append(el); }
    if (!this.held) { this.held = true; this.hand.hidden = false; this.c.style.cursor = 'none'; document.documentElement.style.setProperty('--cur', 'none'); } this.hand.style.transform = `translate3d(${at.x - SMALL / 2}px,${at.y - SMALL / 2}px,0)`;
  }
  show() { if (this.held) return; const k = this.k, own = css(k, MID[k] ? SMALL : this.s); document.documentElement.style.setProperty('--cur', k === 'aim' ? own : css('move', this.s)); this.c.style.cursor = own; }
  /** 'move', 'foe' while a click would attack somebody, 'grip' while the map is dragged, 'aim' while a click says where to attack. */
  set(k) { if (k === this.k) return; this.k = k; if (this.soft) this.el.dataset.k = k; else this.show(); }
}
