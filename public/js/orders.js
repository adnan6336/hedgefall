// Standing orders. Click somebody once and the hero goes after them and keeps attacking;
// click the ground and he lets go and walks there. A charge walks to a place and fights whatever it meets on the way,
// then holds that place. No drawing and no DOM in here.
const KEEN = { hero: 0, decoy: 1, gold: 1, tower: 2.5, troop: 3, mob: 4 }; // who is picked first on a charge; pots and gourds never
export class Orders {
  constructor(sim, me, route) { this.S = sim; this.me = me; this.route = route; this.foe = null; this.goal = null; this.lost = 0; this.stuck = 0; this.last = null; this.look = 0; this.at = { x: 0, z: 0 }; this.slow = 0; }
  /** t: { k: 'hero' | 'mob' | 'gold' | 'pot' | 'gourd' | 'decoy' | 'troop' | 'tower', id }. stay: fight from where I stand, do not chase. */
  attack(t, stay = false) { if (!this.foe || this.foe.k !== t.k || this.foe.id !== t.id) { this.lost = 0; this.last = null; } this.foe = { k: t.k, id: t.id, stay }; this.goal = null; }
  walk(x, z) { this.foe = null; this.goal = { x, z }; this.fresh(); }
  charge(x, z) { this.foe = null; this.goal = { x, z, atk: true, done: false }; this.look = 0; this.fresh(); }
  fresh() { this.stuck = this.slow = 0; this.near = 1e9; }
  /** The nearest spot a hero can stand on: somebody pointing at the small map does not aim at the tile. */
  spot(x, z) { const S = this.S; for (let r = 0; r < 5; r += .5) for (let a = 0; a < 6.28; a += r ? .5 : 7) { const X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (S.free(X, Z, .55)) return { x: X, z: Z }; } return { x, z }; }
  clear() { this.foe = this.goal = null; }

  /** The thing an order points at, or null once it is gone for good. */
  find(f = this.foe) {
    const S = this.S; if (!f) return null;
    if (f.k === 'hero') { const o = S.heroes[f.id]; return o.dead > 0 ? null : o; }
    if (f.k === 'gold') return S.gold; if (f.k === 'troop') return S.troops.find(t => t.id === f.id && t.hp > 0) || null; if (f.k === 'tower') { const t = S.towers[f.id]; return t && t.alive ? t : null; } if (f.k === 'drop') return S.drops.find(d => d.id === f.id && !d.gone) || null; if (f.k === 'chest') { const c = S.chests[f.id]; return c && !c.open ? c : null; } if (f.k === 'decoy') return S.decoys.find(d => d.id === f.id && !d.gone) || null;
    const o = f.k === 'mob' ? S.mobs[f.id] : f.k === 'pot' ? S.pots[f.id] : S.gourds[f.id]; return o && o.alive && !(o.fuse > 0) ? o : null;
  }
  /** On a charge: whom to fight next, or null. Only what he can walk up to in a straight line, so nobody lures him round a hedge. */
  scan(h, foes) {
    const G = this.goal, A = h.b.atk, reach = A.range || A.melee, R = Math.max(reach + 1.5, 7.5); let b = null, bs = 1e9;
    for (const f of foes) { const w = KEEN[f.k]; if (w === undefined || f.k === 'tower' && f.w > 9) continue; const d = Math.hypot(f.x - h.x, f.z - h.z) - (f.r || .5); if (d > (f.k === 'mob' ? 4.5 : R) || d + w >= bs || G.done && Math.hypot(f.x - G.x, f.z - G.z) > 10 || !this.S.los(h.x, h.z, f.x, f.z)) continue; bs = d + w; b = f; b.d = d; }
    return b;
  }
  /** What the hero does this moment. steer: the player is moving by hand. lag: how late I see others, in seconds. foes: what I can see and hit. */
  step(h, dt, steer, lag = 0, foes = []) {
    const S = this.S; h.ai.pt = (h.ai.pt || 0) - dt; // lets the path be worked out again as we go
    if (h.dead > 0) { this.clear(); return null; } if (steer) { this.goal = null; if (this.foe?.auto) this.foe = null; }
    const G = this.goal; if (G?.atk && (this.look -= dt) <= 0) { this.look = .15; const b = this.scan(h, foes), F = this.foe, o = this.find(), A = h.b.atk, far = o && Math.hypot(o.x - h.x, o.z - h.z) - (o.r || .5) > (A.range || A.melee); if (b && (!o || b.k === 'hero' && F.k !== 'hero' || far && b.d < (A.range || A.melee))) { this.foe = { k: b.k, id: b.id, auto: true }; this.lost = 0; this.last = null; } }
    if (this.foe) { const u = this.fight(h, dt, steer, lag); if (u) { this.fresh(); return u; } }
    return this.goal ? this.head(h, dt) : null;
  }
  fight(h, dt, steer, lag) {
    const S = this.S, G = this.goal; {
      const o = this.find(); if (!o) { this.foe = null; return null; }
      const A = h.b.atk, hero = this.foe.k === 'hero', r = this.foe.k === 'chest' ? .55 : o.r || .5, /* a chest keeps its row of the map in r */ seen = !hero || S.target(o) && S.sees(h, o);
      if (seen) { this.lost = 0; const q = lag * .85; this.last = { x: o.x + (o.vx || 0) * q, z: o.z + (o.vz || 0) * q }; } else if ((this.lost += dt) > .7 || !this.last) { this.foe = null; return null; }
      const { x, z } = this.last, d = Math.hypot(x - h.x, z - h.z), reach = A.melee ? A.melee * (h.giant > 0 && hero ? 1.3 : 1) - (hero ? .35 : .4) + r - .12 : A.range * .96, hold = A.melee ? reach - .3 : A.range * .9, clear = S.los(h.x, h.z, x, z);
      if ((steer || this.foe.stay) && d > reach + (this.foe.stay ? 3 : 7)) { this.foe = null; return null; } // walked away from it
      if (this.foe.auto && (d > Math.max(reach, 7.5) + 4 || G?.done && Math.hypot(x - G.x, z - G.z) > 12)) { this.foe = null; return null; } // not worth leaving my way for
      const t = A.v ? Math.max(0, d - .7) / A.v * .9 : 0, u = { ax: x + (o.vx || 0) * t, az: z + (o.vz || 0) * t, face: seen && clear && d < reach + 2.5, atk: seen && clear && d <= reach, mx: 0, mz: 0 };
      if (!steer && !this.foe.stay && !(clear && d <= hold)) this.go(h, x, z, u); return u;
    }
  }
  head(h, dt) { // walk to the goal. A long way round is fine, as long as he gets on; a spot nobody can stand on is not
    const G = this.goal, { x, z } = G, d = Math.hypot(x - h.x, z - h.z), u = { mx: 0, mz: 0 }; if (G.done) { if (d > 1.2) this.go(h, x, z, u); return u; }
    if (d < this.near - .05) { this.near = d; this.stuck = 0; } else if (h.stun <= 0 && h.root <= 0 && !h.froz) this.stuck += dt; if (Math.hypot(h.x - this.at.x, h.z - this.at.z) > .8) { this.at.x = h.x; this.at.z = h.z; this.slow = 0; } else if (h.stun <= 0 && h.root <= 0 && !h.froz) this.slow += dt;
    if (d < .3 || d < 2.4 && this.stuck > .35 || this.slow > 1.5 || this.stuck > 25) { if (!G.atk) { this.goal = null; return null; } G.done = true; G.x = h.x; G.z = h.z; return u; } this.go(h, x, z, u); return u;
  }
  go(h, x, z, u) { const n = this.route(h, x, z), dx = n[0] - h.x, dz = n[1] - h.z, q = Math.hypot(dx, dz); if (q > .05) { const k = Math.min(1, q * 4); u.mx = dx / q * k; u.mz = dz / q * k; } }
}
