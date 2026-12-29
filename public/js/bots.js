// Computer players. They read the same world a person sees and answer with the same inputs.
import * as M from './map.js';
const { N } = M, TAU = Math.PI * 2, wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const Q = new Int16Array(N * N), D = new Int16Array(N * N);

export class Bots {
  constructor(sim) { this.s = sim; }
  // breadth-first distances from a goal, then walk to the furthest cell in plain sight
  route(h, tx, tz) {
    const s = this.s, a = h.ai, r1 = M.row(tz), c1 = M.col(tx), key = r1 * N + c1;
    if (a.key !== key || a.pt <= 0) {
      a.key = key; a.pt = .35; D.fill(-1); let qh = 0, qt = 0; D[key] = 0; Q[qt++] = key; const start = M.row(h.z) * N + M.col(h.x);
      while (qh < qt) { const i = Q[qh++]; if (i === start) break; const r = i / N | 0, c = i % N; for (let k = 0; k < 4; k++) { const rr = r + (k === 0) - (k === 1), cc = c + (k === 2) - (k === 3), j = rr * N + cc; if (rr < 0 || cc < 0 || rr >= N || cc >= N || D[j] >= 0 || s.blockedCell(rr, cc)) continue; D[j] = D[i] + 1; Q[qt++] = j; } }
      const P = []; let i = start; if (D[i] >= 0) while (D[i] > 0 && P.length < 60) { const r = i / N | 0, c = i % N; let b = -1; for (let k = 0; k < 4; k++) { const j = (r + (k === 0) - (k === 1)) * N + c + (k === 2) - (k === 3); if (D[j] >= 0 && D[j] === D[i] - 1) { b = j; if (h.id + a.key & 1 << (k & 1)) break; } } if (b < 0) break; P.push([M.cx(b % N), M.cz(b / N | 0)]); i = b; } a.path = P;
    }
    if (s.walk(h.x, h.z, tx, tz, h.r + .04)) return [tx, tz]; const P = a.path || []; for (let k = Math.min(P.length - 1, 7); k > 0; k--) if (s.walk(h.x, h.z, P[k][0], P[k][1], h.r + .04)) return P[k]; return P[0] || [tx, tz];
  }
  think(h, dt) {
    const s = this.s, a = h.ai, u = {}; a.pt = (a.pt || 0) - dt; a.nt = (a.nt || 0) - dt; a.wt = (a.wt || 0) - dt; if (h.dead > 0) { a.goal = null; a.foe = null; return u; }
    const sk = h.skill, melee = !!h.b.atk.melee, range = h.b.atk.melee || h.b.atk.range, hpk = h.hp / h.max;
    if (a.nt <= 0) { a.nt = .16 + .2 * (1 - sk); this.plan(h, hpk, melee, range); }
    const f = a.foe !== null && a.foe !== undefined ? a.foe.decoy ? a.foe : s.heroes[a.foe.id] : null, valid = f && (f.decoy ? !f.src.gone : f.dead <= 0 && f.untouch <= 0);
    let go = a.goal;
    if (valid) {
      const X = f.decoy ? f.src.x : f.x, Z = f.decoy ? f.src.z : f.z, d = Math.hypot(X - h.x, Z - h.z), clear = s.los(h.x, h.z, X, Z);
      a.err = a.err ?? 0; a.et = (a.et || 0) - dt; if (a.et <= 0) { a.et = .3 + s._r() * .4; a.err = (s._r() - .5) * (1 - sk) * .75; }
      const v = h.b.atk.v || 60, lead = f.decoy ? 0 : d / v * sk, ang = Math.atan2(X + (f.vx || 0) * lead - h.x, Z + (f.vz || 0) * lead - h.z) + a.err; u.ax = h.x + Math.sin(ang) * d; u.az = h.z + Math.cos(ang) * d; u.face = d < range + 3 && clear;
      const reach = melee ? range + .25 : range * .94; if (d < reach && clear && !(h.invis > 0 && d > 1.8)) u.atk = true;
      if (a.mode === 'fight') { // spacing: brawlers close in, shooters keep their range and sidestep
        if (a.wt <= 0) { a.wt = .5 + s._r() * .9; a.side = s._r() < .5 ? -1 : 1; } const want = melee ? range * .55 : range * (hpk < .4 ? .85 : .68), base = Math.atan2(X - h.x, Z - h.z);
        if (clear && d < range + 1.5) { const k = d > want + .5 ? 0 : d < want - .5 ? Math.PI : Math.PI / 2 * a.side, m = base + (melee ? (d > want ? .35 * a.side : 0) : k + (k === 0 ? .6 * a.side : 0)); let mx = Math.sin(m), mz = Math.cos(m); if (!s.free(h.x + mx * 1.1, h.z + mz * 1.1, h.r)) { a.side *= -1; const q = base + Math.PI / 2 * a.side; mx = Math.sin(q); mz = Math.cos(q); } if (!(melee && d < want)) { u.mx = mx; u.mz = mz; } go = null; } else go = { x: X, z: Z };
      }
      this.skills(h, u, f, X, Z, d, clear, hpk, sk, range);
    }
    // dodge things that fly at you, if you are quick enough
    if (sk > .5) for (const p of s.shots) if (p.owner !== h.id && !p.back && (p.kind === 'anchor' || p.kind === 'tongue')) { const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz), V = Math.hypot(p.vx, p.vz), dot = (dx * p.vx + dz * p.vz) / (d * V || 1); if (d < 8 && dot > .93 && (p.id * 7 + h.id * 3) % 10 < sk * 7) { const sd = dx * p.vz - dz * p.vx > 0 ? 1 : -1; u.mx = p.vz / V * sd; u.mz = -p.vx / V * sd; go = null; } }
    for (const z of s.zones) if (z.owner !== h.id && (z.kind === 'hornets' || z.kind === 'comet' || z.kind === 'whirl')) { const dx = h.x - z.x, dz = h.z - z.z, d = Math.hypot(dx, dz); if (d < z.r + .4 && sk > .35) { u.mx = dx / (d || 1); u.mz = dz / (d || 1); go = null; } }
    if (go) {
      const [x, z] = this.route(h, go.x, go.z), dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d > .12) { const k = Math.min(1, d * 3); u.mx = dx / d * k; u.mz = dz / d * k; } if (go.stay && Math.hypot(go.x - h.x, go.z - h.z) < go.stay) { u.mx = u.mz = 0; }
      if (go.hit) { const q = Math.hypot(go.x - h.x, go.z - h.z); if (q < (melee ? range * .85 : range * .8) && s.los(h.x, h.z, go.x, go.z)) { u.ax = go.x; u.az = go.z; u.face = true; u.atk = true; if (q < 2.2 || !melee) u.mx = u.mz = 0; } }
      // stuck? step aside for a moment
      a.px ??= h.x; a.pz ??= h.z; a.st = (a.st || 0) + dt; if (a.st > .6) { const m = Math.hypot(h.x - a.px, h.z - a.pz); if (m < .25 && (u.mx || u.mz) && !u.atk) { a.jog = .45; a.ja = s._r() * TAU; } a.st = 0; a.px = h.x; a.pz = h.z; } if (a.jog > 0) { a.jog -= dt; u.mx = Math.sin(a.ja); u.mz = Math.cos(a.ja); }
    }
    this.items(h, u, f, valid, hpk, sk); return u;
  }
  plan(h, hpk, melee, range) {
    const s = this.s, a = h.ai; let foe = null, fs = -1e9;
    for (const o of s.heroes) { if (o === h || o.dead > 0 || o.untouch > 0) continue; const d = Math.hypot(o.x - h.x, o.z - h.z); if (!s.sees(h, o) || d > 15) continue; const c = s.los(h.x, h.z, o.x, o.z); if (!c && d > 9 && a.foe?.id !== o.id) continue; const v = 9 - d * .75 + (1 - o.hp / o.max) * 7 + (h.lvl - o.lvl) * .6 + (a.foe?.id === o.id ? 2 : 0) - (o.guard > 0 ? 9 : 0) + (h.by === o.id ? 2 : 0) - (o.giant > 0 ? 6 : 0) + o.streak * .4 - (o.bot ? 0 : .6); if (v > fs) { fs = v; foe = { id: o.id }; } }
    for (const d of s.decoys) if (d.owner !== h.id) { const q = Math.hypot(d.x - h.x, d.z - h.z); if (q < 9 && 7 - q * .6 > fs) { fs = 7 - q * .6; foe = { decoy: true, src: d }; } }
    const f = foe && !foe.decoy ? s.heroes[foe.id] : null; a.foe = foe; const danger = f && hpk < .3 && f.hp / f.max > hpk * .9 && h.giant <= 0;
    if (danger) { a.mode = 'flee'; const away = Math.atan2(h.x - f.x, h.z - f.z); let b = null, bs = -1e9; const opt = [...s.pears.filter(p => p.alive).map(p => ({ x: p.x, z: p.z, w: 7 })), ...s.wells.map(w => ({ x: w.x, z: w.z, w: 2 })), ...s.starts.map(p => ({ x: p.x, z: p.z, w: 0 }))]; for (const o of opt) { const d = Math.hypot(o.x - h.x, o.z - h.z), v = o.w - d * .25 + Math.min(12, Math.hypot(o.x - f.x, o.z - f.z)) * .7 - Math.abs(wrap(Math.atan2(o.x - h.x, o.z - h.z) - away)) * 2.2; if (v > bs) { bs = v; b = o; } } a.goal = b; return; }
    if (f && fs > (hpk < .5 ? 5 : 2.5)) { a.mode = 'fight'; a.goal = { x: f.x, z: f.z }; return; } if (foe && foe.decoy) { a.mode = 'fight'; a.goal = { x: foe.src.x, z: foe.src.z }; return; }
    // nobody worth fighting: farm, loot, hunt
    a.mode = 'farm'; let b = null, bs = -1e9; const add = (x, z, v, e) => { const d = Math.hypot(x - h.x, z - h.z), w = v - d * .55 + (a.goal && a.goal.x === x && a.goal.z === z ? 1.5 : 0); if (w > bs) { bs = w; b = { x, z, ...e }; } };
    for (const c of s.chests) if (!c.open) add(c.x, c.z, h.item ? 5 : 11, { stay: 1.3 }); for (const d of s.drops) if (d.t > .3) add(d.x, d.z, d.kind === 'seed' ? 6.5 : h.item ? -9 : 12); for (const m of s.mobs) if (m.alive) add(m.x, m.z, 7, { hit: 1 }); for (const p of s.pots) if (p.alive) add(p.x, p.z, 4, { hit: 1 }); if (s.gold) add(s.gold.x, s.gold.z, 15, { hit: 1 }); for (const p of s.pears) if (p.alive) add(p.x, p.z, (1 - hpk) * 20 - 3);
    if (h.lvl >= 3 || s.t > 60) for (const o of s.heroes) if (o !== h && o.dead <= 0 && s.sees(h, o)) add(o.x, o.z, 7 + (1 - o.hp / o.max) * 6 + o.streak); a.goal = b || { x: 0, z: 3 };
  }
  skills(h, u, f, X, Z, d, clear, hpk, sk, range) {
    const s = this.s, a = h.ai, cd = h.cd, ok = k => cd[k] <= 0 && s._r() < .04 + sk * .1; if (h.act && h.act.k !== 'atk' || h.froz || h.stun > 0) return; const crowd = r => s.heroes.filter(o => o !== h && s.target(o) && Math.hypot(o.x - h.x, o.z - h.z) < r).length, flee = a.mode === 'flee', low = f.hp !== undefined && f.max ? f.hp / f.max : 1;
    switch (h.key) {
      case 'gnomon': if (ok('q') && (flee || d > 3.2 && d < 7 && a.mode === 'fight')) { if (flee) { u.ax = h.x * 2 - X; u.az = h.z * 2 - Z; } u.q = true; } else if (ok('e') && d < 3.8) u.e = true; else if (ok('r') && d < 3.6 && (crowd(4.2) > 1 || low < .7 || hpk < .45)) u.r = true; break;
      case 'fathom': if (ok('q') && clear && d > 3 && d < 10.5) u.q = true; else if (ok('e') && d < 3) u.e = true; else if (ok('r') && d < 4.2 && (crowd(5) > 1 || low < .6)) u.r = true; break;
      case 'flick': if (ok('q') && (flee || d > 4 && d < 12)) u.q = true; else if (ok('e') && clear && !flee && d > 2.5 && d < 7.6) u.e = true; else if (ok('r') && d < 4.5 && (low < .65 || crowd(5) > 1 || hpk < .35)) u.r = true; break;
      case 'neva': if (ok('q') && clear && d < 7) u.q = true; else if (ok('e') && (flee && d < 7 || d < 3.2 || clear && d > 4.5 && d < 11 && f.b && f.b.atk.range)) { // against another shooter the wall stops their shots, not mine
          u.ax = h.x + (X - h.x) * .5; u.az = h.z + (Z - h.z) * .5; u.e = true; } else if (ok('r') && clear && d < 8 && !flee) u.r = true; break;
      case 'tatters': if (ok('q') && d < 9 && !flee) u.q = true; else if (ok('e') && d < 3.6) u.e = true; else if (ok('r') && d > 5 && d < 16 && (low < .6 || crowd(16) > 1)) u.r = true; break;
    }
  }
  items(h, u, f, valid, hpk, sk) {
    if (!h.item || h.act || this.s._r() > .02 + sk * .05) return; const s = this.s, d = valid && !f.decoy ? Math.hypot(f.x - h.x, f.z - h.z) : 99, flee = h.ai.mode === 'flee';
    switch (h.item) { case 'bomb': if (d < 8.5) u.item = true; break; case 'snare': if (flee || d < 4) u.item = true; break; case 'boots': if (flee || d > 5 && d < 11 && f.hp / f.max < .5) u.item = true; break; case 'bark': if (d < 6 && hpk < .75) u.item = true; break; case 'bell': if (d < 11 && (flee || d > 5)) u.item = true; break; case 'giant': if (d < 7) u.item = true; break; case 'comet': if (d < 11) u.item = true; break; }
  }
}
