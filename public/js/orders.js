// Standing orders. Click somebody once and the hero goes after them and keeps attacking;
// click the ground and he lets go and walks there. No drawing and no DOM in here.
export class Orders {
  constructor(sim, me, route) { this.S = sim; this.me = me; this.route = route; this.foe = null; this.goal = null; this.lost = 0; this.stuck = 0; this.last = null; }
  /** t: { k: 'hero' | 'mob' | 'gold' | 'pot' | 'gourd' | 'decoy' | 'troop' | 'tower', id }. stay: fight from where I stand, do not chase. */
  attack(t, stay = false) { if (!this.foe || this.foe.k !== t.k || this.foe.id !== t.id) { this.lost = 0; this.last = null; } this.foe = { k: t.k, id: t.id, stay }; this.goal = null; }
  walk(x, z) { this.foe = null; this.goal = { x, z }; this.stuck = 0; this.near = 1e9; }
  clear() { this.foe = this.goal = null; }

  /** The thing an order points at, or null once it is gone for good. */
  find(f = this.foe) {
    const S = this.S; if (!f) return null;
    if (f.k === 'hero') { const o = S.heroes[f.id]; return o.dead > 0 ? null : o; }
    if (f.k === 'gold') return S.gold; if (f.k === 'troop') return S.troops.find(t => t.id === f.id && t.hp > 0) || null; if (f.k === 'tower') { const t = S.towers[f.id]; return t && t.alive ? t : null; } if (f.k === 'decoy') return S.decoys.find(d => d.id === f.id && !d.gone) || null;
    const o = f.k === 'mob' ? S.mobs[f.id] : f.k === 'pot' ? S.pots[f.id] : S.gourds[f.id]; return o && o.alive && !(o.fuse > 0) ? o : null;
  }
  /** What the hero does this moment. steer: the player is moving by hand. lag: how late I see others, in seconds. */
  step(h, dt, steer, lag = 0) {
    const S = this.S; h.ai.pt = (h.ai.pt || 0) - dt; // lets the path be worked out again as we go
    if (h.dead > 0) { this.clear(); return null; } if (steer) this.goal = null;
    if (this.foe) {
      const o = this.find(); if (!o) { this.foe = null; return null; }
      const A = h.b.atk, hero = this.foe.k === 'hero', r = o.r || .5, seen = !hero || S.target(o) && S.sees(h, o);
      if (seen) { this.lost = 0; const q = lag * .85; this.last = { x: o.x + (o.vx || 0) * q, z: o.z + (o.vz || 0) * q }; } else if ((this.lost += dt) > .7 || !this.last) { this.foe = null; return null; }
      const { x, z } = this.last, d = Math.hypot(x - h.x, z - h.z), reach = A.melee ? A.melee * (h.giant > 0 && hero ? 1.3 : 1) - (hero ? .35 : .4) + r - .12 : A.range * .96, hold = A.melee ? reach - .3 : A.range * .9, clear = S.los(h.x, h.z, x, z);
      if ((steer || this.foe.stay) && d > reach + (this.foe.stay ? 3 : 7)) { this.foe = null; return null; } // walked away from it
      const t = A.v ? Math.max(0, d - .7) / A.v * .9 : 0, u = { ax: x + (o.vx || 0) * t, az: z + (o.vz || 0) * t, face: seen && clear && d < reach + 2.5, atk: seen && clear && d <= reach, mx: 0, mz: 0 };
      if (!steer && !this.foe.stay && !(clear && d <= hold)) this.go(h, x, z, u); return u;
    }
    if (this.goal) {
      const { x, z } = this.goal, d = Math.hypot(x - h.x, z - h.z); if (d < this.near - .05) { this.near = d; this.stuck = 0; } else if (h.stun <= 0 && h.root <= 0 && !h.froz) this.stuck += dt;
      if (d < .3 || this.stuck > (d < 2.4 ? .35 : 6)) { this.goal = null; return null; } const u = { mx: 0, mz: 0 }; this.go(h, x, z, u); return u;
    }
    return null;
  }
  go(h, x, z, u) { const n = this.route(h, x, z), dx = n[0] - h.x, dz = n[1] - h.z, q = Math.hypot(dx, dz); if (q > .05) { const k = Math.min(1, q * 4); u.mx = dx / q * k; u.mz = dz / q * k; } }
}
