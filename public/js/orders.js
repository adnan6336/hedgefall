// Standing orders. Click somebody once and the hero goes after them and keeps attacking; click the ground and he lets go and
// walks there. A charge walks to a place, fights whatever it meets on the way and then guards that place. So does an attack given
// with the attack key: once its target is gone, the hero guards the small region where it was.
// The player only sends the order. In an online match the room carries it out, with everybody where they really are, so a slow
// line never makes a blow miss; the player's own screen runs this same file to show the result at once. No drawing, no DOM.
import { GUARD, READY } from './rules.js';
const KEEN = { hero: 0, decoy: 1, gold: 1, tower: 2.5, troop: 3, mob: 4 }; // who is picked first on a charge; pots and gourds never
const KINDS = ['hero', 'mob', 'gold', 'pot', 'gourd', 'decoy', 'troop', 'tower', 'drop', 'chest'];
/** A target, checked: { k, id } or null. */
export const target = t => t && KINDS.includes(t.k) && Number.isInteger(t.id) && t.id >= 0 ? { k: t.k, id: t.id } : null;
/** Whom an attack click near nobody in particular means: the closest to the spot x, z within the small circle, heroes first. */
export function closest(foes, x, z, r = GUARD.click) { let b = null, bs = 1e9; for (const f of foes) { if (KEEN[f.k] === undefined || f.k === 'tower' && f.w > 9) continue; const d = Math.hypot(f.x - x, f.z - z) - (f.r || .5), s = d - (f.k === 'hero' ? .8 : 0); if (d <= r && s < bs) { bs = s; b = f; } } return b; }
export class Orders {
  constructor(sim, me, route) { this.S = sim; this.me = me; this.route = route; this.foe = null; this.goal = null; this.spell = null; this.lost = 0; this.stuck = 0; this.last = null; this.look = 0; this.at = { x: 0, z: 0 }; this.slow = 0; }

  // ---------- giving orders
  /** t: { k, id }. stay: fight from where I stand, do not chase. guard: afterwards, guard the place. next: afterwards, go on to whoever is close by. */
  attack(t, stay = false, guard = false, next = false) { this.spell = null; if (!this.foe || this.foe.k !== t.k || this.foe.id !== t.id) { this.lost = 0; this.last = null; } this.foe = { k: t.k, id: t.id, stay, guard: guard && KEEN[t.k] !== undefined, next: next && KEEN[t.k] !== undefined }; this.goal = null; }
  walk(x, z) { this.foe = this.spell = null; this.goal = { x, z }; this.fresh(); }
  charge(x, z) { this.foe = this.spell = null; this.goal = { x, z, atk: true, done: false }; this.look = 0; this.fresh(); }
  clear() { this.foe = this.goal = this.spell = null; }
  fresh() { this.stuck = this.slow = 0; this.near = 1e9; }
  /** One order as it travels: ['a', kind, id, 1 stay | 2 guard | 4 next] attack, ['w', x, z] walk, ['c', x, z] charge, ['x'] stop. */
  give(c) { if (!Array.isArray(c)) return; const n = v => Number.isFinite(v) ? Math.max(-120, Math.min(120, v)) : 0; if (c[0] === 'a') { const t = target({ k: c[1], id: c[2] }); if (t) this.attack(t, !!(c[3] & 1), !!(c[3] & 2), !!(c[3] & 4)); } else if (c[0] === 'w') this.walk(n(c[1]), n(c[2])); else if (c[0] === 'c') this.charge(n(c[1]), n(c[2])); else if (c[0] === 'x') this.clear(); }
  /** The nearest spot a hero can stand on: somebody pointing at the small map does not aim at the tile. */
  spot(x, z) { const S = this.S; for (let r = 0; r < 5; r += .5) for (let a = 0; a < 6.28; a += r ? .5 : 7) { const X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (S.free(X, Z, .55)) return { x: X, z: Z }; } return { x, z }; }
  // what stands right now, to be sent and taken over
  out() { const f = this.foe, g = this.goal, p = this.spell, c = v => Math.round(v * 100); return [f ? [f.k, f.id, (f.stay ? 1 : 0) | (f.auto ? 2 : 0) | (f.held ? 4 : 0) | (f.guard ? 8 : 0) | (f.next ? 16 : 0)] : 0, g ? [c(g.x), c(g.z), (g.atk ? 1 : 0) | (g.done ? 2 : 0) | (g.post ? 4 : 0) | (g.next ? 8 : 0)] : 0, p ? [p.k, p.tg.k, p.tg.id] : 0]; }
  take(a) {
    const [f, g, p] = a; if (!f) { if (this.foe) this.skip(this.foe); this.foe = null; } else { if (!this.foe || this.foe.k !== f[0] || this.foe.id !== f[1]) { this.lost = 0; this.last = null; } this.foe = { k: f[0], id: f[1], stay: !!(f[2] & 1), auto: !!(f[2] & 2), held: !!(f[2] & 4), guard: !!(f[2] & 8), next: !!(f[2] & 16) }; }
    if (!g) this.goal = null; else { const x = g[0] / 100, z = g[1] / 100; if (!this.goal || Math.hypot(this.goal.x - x, this.goal.z - z) > .02) this.fresh(); this.goal = { x, z, atk: !!(g[2] & 1), done: !!(g[2] & 2), post: !!(g[2] & 4), next: !!(g[2] & 8) }; } this.spell = p ? { k: p[0], tg: { k: p[1], id: p[2] } } : null;
  }

  // ---------- carrying them out
  find(f = this.foe) { return this.S.find(f); }
  /** From a player's hands to what his hero does this tick.
   *  v: mx, mz steering by hand · ax, az where the pointer is · hit: fight whoever is near the pointer · q, e, r, item, use · tg: whom a skill is for · cmd: a new order */
  read(h, v, dt) {
    const S = this.S, steer = !!(v.mx || v.mz), u = { ax: v.ax, az: v.az, use: !!v.use, mx: v.mx || 0, mz: v.mz || 0 }; for (const k of ['uq', 'ue', 'ur']) if (v[k]) u[k] = true; this.veil(h); if (v.cmd) this.give(v.cmd); if (h.dead > 0) { this.clear(); return u; }
    if (v.cmd && v.cmd[0] === 'x' && v.cmd[1]) u.halt = true; let other = false; for (const k of ['q', 'e', 'r', 'item']) if (v[k]) { if (v.tg && S.unit(h, k) && (k === 'item' || h.cd[k] <= READY)) this.spell = { k, tg: v.tg }; else { u[k] = other = true; if (this.spell?.k === k) this.spell = null; } }
    if (this.foe?.held && !v.hit) this.foe = null; if (v.hit && !this.foe) { const f = this.pick(h, v); if (f) { this.attack(f, !v.near); this.foe.held = !!v.near; } } // held on the ground: only as long as the button is down
    const p = this.spell; if (p && !other) { // somebody further away than the skill reaches: walk up first. Another skill in between goes off on its own
      const o = S.find(p.tg), far = o && S.gap(h, o, p.tg.k) - S.unit(h, p.k); if (!o || steer && far > 0 || !S.may(h, o, p.tg.k) || p.tg.k === 'hero' && !S.sees(h, o) || p.k !== 'item' && h.cd[p.k] > .3 || p.k === 'item' && !h.item) this.spell = null;
      else if (far <= 0) { u[p.k] = true; u.tg = p.tg; const w = S.where(o); u.ax = w.x; u.az = w.z; this.spell = null; } else { const w = S.where(o); this.go(h, w.x, w.z, u); u.drop = true; return u; }
    }
    const o = this.step(h, dt, steer); if (o) { if (!steer) { u.mx = o.mx; u.mz = o.mz; u.look = o.look; } u.atk = o.atk; } if (!this.foe) u.drop = true; return u;
  }
  /** He has just become invisible: every attack from before is over, or his own orders would give him away while he runs. Only a new order attacks. */
  veil(h) { const on = h.invis > 0; if (on && !this.veiled) { this.foe = null; /* on guard he waits anyway until he can be seen again */ if (this.goal?.atk && !this.goal.done && !this.goal.post) this.goal = { x: this.goal.x, z: this.goal.z }; } this.veiled = on; }
  /** Whom does somebody mean who just holds the attack button? Close to the pointer if there is one, else close to the hero and roughly ahead. */
  pick(h, v) {
    const S = this.S, R = S.reach(h) + (h.b.atk.melee ? 2.2 : .8), dir = v.mx || v.mz ? Math.atan2(v.mx, v.mz) : h.yaw; let b = null, bs = 1e9; for (const f of S.foesOf(h)) { if (f.soft === false) continue; const d = Math.hypot(f.x - h.x, f.z - h.z) - f.r; if (d > R) continue; const turn = Math.abs(((Math.atan2(f.x - h.x, f.z - h.z) - dir + 9.4248) % 6.2832) - 3.1416), s = (v.near ? Math.hypot(f.x - v.ax, f.z - v.az) * 1.4 : d + turn * 1.2) + (f.w || 0); if (s < bs) { bs = s; b = f; } } return b;
  }
  /** On a charge or on guard: whom to fight next, or null. On guard it is whoever is inside the region or within reach. Only what he can walk up to in a straight line, so nobody lures him round a hedge. */
  scan(h, foes) {
    const G = this.goal, reach = this.S.reach(h), R = Math.max(reach + 1.5, 7.5); let b = null, bs = 1e9;
    for (const f of foes) { const w = KEEN[f.k]; if (w === undefined || this.gone && f.k !== 'hero' && f.k === this.gone.k && f.id === this.gone.id || f.k === 'tower' && (f.w > 9 || G.done && !this.cover(h, f))) continue; const d = Math.hypot(f.x - h.x, f.z - h.z) - (f.r || .5); if (d + w >= bs || (G.done ? d > this.S.reach(h, f, f.k) && Math.hypot(f.x - G.x, f.z - G.z) - (f.r || .5) > (G.next ? GUARD.next : GUARD.r) : d > (f.k === 'mob' ? 4.5 : R)) || !this.S.los(h.x, h.z, f.x, f.z)) continue; bs = d + w; b = f; b.d = d; }
    return b;
  }
  /** Nobody walks up to a tower by himself unless soldiers of his side stand in its ring, because it strikes them first. */
  cover(h, f) { const S = this.S, t = S.find(f); return !!t && (S.gap(h, t, 'tower') <= S.reach(h, t, 'tower') || S.troops.some(q => q.team === h.team && q.hp > 0 && S.ringed(t, q))); }
  /** What the hero does this moment. steer: the player is moving by hand. */
  step(h, dt, steer) {
    const S = this.S; h.ai.pt = (h.ai.pt || 0) - dt; if (this.gone && (this.gone.t -= dt) <= 0) this.gone = null; // lets the path be worked out again as we go
    if (h.dead > 0) { this.clear(); return null; } if (steer) { this.goal = null; if (this.foe?.auto) this.foe = null; }
    const G = this.goal, shy = h.invis > 0 && !!G && (G.next || G.done); if (shy && this.foe?.auto) this.foe = null; // an invisible hero starts nothing by himself: it would give him away
    if (G?.atk && !shy && (this.look -= dt) <= 0) { this.look = .15; const b = this.scan(h, S.foesOf(h)), F = this.foe, o = S.find(F), R = S.reach(h), far = o && S.gap(h, o, F.k) > S.reach(h, o, F.k); if (b && (!o || b.k === 'hero' && F.k !== 'hero' || far && b.d < R)) { this.foe = { k: b.k, id: b.id, auto: true }; this.lost = 0; this.last = null; } }
    if (this.foe) { const u = this.fight(h, dt, steer); if (u) { this.fresh(); return u; } }
    return this.goal ? this.head(h, dt) : null;
  }
  /** My own screen learns a moment late who has fallen: do not start on him again. */
  skip(f) { this.gone = { k: f.k, id: f.id, t: .5 }; }
  /** The target of an attack click is gone: guard the place where it was. dead: it fell there; else it slipped away, so go and look first.
   *  With auto attack the place moves along with every one that falls, so he works his way from one to the next. */
  after(h, dead) {
    const F = this.foe, G = this.goal, p = this.last || h; this.foe = null; if (dead) this.skip(F); if (F.guard || F.next) { this.goal = { x: p.x, z: p.z, atk: true, done: dead, post: true, next: !!F.next }; this.look = 0; this.fresh(); }
    else if (G?.next && dead) { G.x = p.x; G.z = p.z; this.look = 0; this.fresh(); } return null;
  }
  fight(h, dt, steer) {
    const S = this.S, G = this.goal, F = this.foe, o = S.find(F); if (!o) return this.after(h, true);
    const hero = F.k === 'hero', seen = S.may(h, o, F.k) && (!hero || S.sees(h, o)); if (seen) { this.lost = 0; const p = S.where(o); this.last = { x: p.x, z: p.z }; } else if ((this.lost += dt) > .7 || !this.last) return this.after(h, !S.may(h, o, F.k)); // somebody under the ground is still there, only out of reach
    const { x, z } = this.last, d = Math.hypot(x - h.x, z - h.z) - S.size(o, F.k), reach = S.reach(h, o, F.k), hold = h.b.atk.melee ? reach - .3 : reach * .94, clear = S.los(h.x, h.z, x, z);
    if ((steer || F.stay) && d > reach + (F.stay ? 3 : 7)) { this.foe = null; return null; } // walked away from it
    if (F.auto && (d > Math.max(reach, 7.5) + 4 || G?.done && d > reach && Math.hypot(x - G.x, z - G.z) > (G.next ? GUARD.next : GUARD.r) + GUARD.leash)) { this.foe = null; return null; } // not worth leaving my way for
    const u = { look: seen && clear && d < reach + 2.5 ? { x, z } : null, atk: seen ? { k: F.k, id: F.id } : null, mx: 0, mz: 0 }; // whether it is in range is for the rules to say
    if (!steer && !F.stay && !(clear && d <= hold)) this.go(h, x, z, u); return u;
  }
  head(h, dt) { // walk to the goal. A long way round is fine, as long as he gets on; a spot nobody can stand on is not
    const G = this.goal, { x, z } = G, d = Math.hypot(x - h.x, z - h.z), u = { mx: 0, mz: 0 }, near = G.post && d < this.S.reach(h) * .94 && this.S.los(h.x, h.z, x, z); // an archer covers the place from where he stands
    if (G.done) { if (d > 1.2 && !near) this.go(h, x, z, u); return u; } if (near) { G.done = true; return u; }
    if (d < this.near - .05) { this.near = d; this.stuck = 0; } else if (h.stun <= 0 && h.root <= 0 && !h.froz) this.stuck += dt; if (Math.hypot(h.x - this.at.x, h.z - this.at.z) > .8) { this.at.x = h.x; this.at.z = h.z; this.slow = 0; } else if (h.stun <= 0 && h.root <= 0 && !h.froz) this.slow += dt;
    if (d < .3 || d < 2.4 && this.stuck > .35 || this.slow > 1.5 || this.stuck > 25) { if (!G.atk) { this.goal = null; return null; } G.done = true; G.x = h.x; G.z = h.z; return u; } this.go(h, x, z, u); return u;
  }
  go(h, x, z, u) { const n = this.route(h, x, z), dx = n[0] - h.x, dz = n[1] - h.z, q = Math.hypot(dx, dz); if (q > .05) { const k = Math.min(1, q * 4); u.mx = dx / q * k; u.mz = dz / q * k; } }
}
