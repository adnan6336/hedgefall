// Computer players. They read the same world a person sees and answer with the same inputs.
import { SIEGE } from './rules.js';
const TAU = Math.PI * 2, wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const Q = new Int16Array(4096), D = new Int16Array(4096);

export class Bots {
  constructor(sim) { this.s = sim; }
  // breadth-first distances from a goal, then walk to the furthest cell in plain sight
  route(h, tx, tz) {
    const s = this.s, M = s.M, N = M.W, a = h.ai, r1 = M.row(tz), c1 = M.col(tx), key = r1 * N + c1;
    if (h.phase > .4) return [tx, tz]; // walking through walls: straight there
    if (a.key !== key || a.pt <= 0) {
      a.key = key; a.pt = .35; D.fill(-1, 0, N * M.H); let qh = 0, qt = 0; D[key] = 0; Q[qt++] = key; const start = M.row(h.z) * N + M.col(h.x);
      while (qh < qt) { const i = Q[qh++]; if (i === start) break; const r = i / N | 0, c = i % N; for (let k = 0; k < 4; k++) { const rr = r + (k === 0) - (k === 1), cc = c + (k === 2) - (k === 3), j = rr * N + cc; if (rr < 0 || cc < 0 || rr >= M.H || cc >= N || D[j] >= 0 || s.blockedCell(rr, cc)) continue; D[j] = D[i] + 1; Q[qt++] = j; } }
      const P = []; let i = start; if (D[i] >= 0) while (D[i] > 0 && P.length < 110) { const r = i / N | 0, c = i % N; let b = -1; for (let k = 0; k < 4; k++) { const rr = r + (k === 0) - (k === 1), cc = c + (k === 2) - (k === 3), j = rr * N + cc; if (rr >= 0 && cc >= 0 && rr < M.H && cc < N && D[j] >= 0 && D[j] === D[i] - 1) { b = j; if (h.id + a.key & 1 << (k & 1)) break; } } if (b < 0) break; P.push([M.cx(b % N), M.cz(b / N | 0)]); i = b; } a.path = P;
    }
    if (Math.hypot(tx - h.x, tz - h.z) < 16 && s.walk(h.x, h.z, tx, tz, h.r + .04)) return [tx, tz]; const P = a.path || []; for (let k = Math.min(P.length - 1, 7); k > 0; k--) if (s.walk(h.x, h.z, P[k][0], P[k][1], h.r + .04)) return P[k]; return P[0] || [tx, tz];
  }
  think(h, dt) {
    const s = this.s, a = h.ai, u = {}; a.pt = (a.pt || 0) - dt; a.nt = (a.nt || 0) - dt; a.wt = (a.wt || 0) - dt; if (h.dead > 0) { a.goal = null; a.foe = null; a.back = false; return u; }
    const sk = h.skill, melee = !!h.b.atk.melee, range = s.reach(h) + .5, hpk = h.hp / h.max;
    if (a.nt <= 0) { a.nt = .16 + .2 * (1 - sk); this.plan(h, hpk, melee, range); }
    const f = a.foe !== null && a.foe !== undefined ? a.foe.decoy ? a.foe : s.heroes[a.foe.id] : null, valid = f && (f.decoy ? !f.src.gone : f.dead <= 0 && f.untouch <= 0);
    let go = a.goal;
    if (h.run) { // rolling or digging: only steering
      const t = a.mode === 'flee' && go ? go : valid ? f.decoy ? f.src : f : go; if (t) { u.ax = t.x + (a.mode === 'flee' ? 0 : (t.vx || 0) * .15); u.az = t.z + (a.mode === 'flee' ? 0 : (t.vz || 0) * .15); } return u;
    }
    if (valid) {
      const X = f.decoy ? f.src.x : f.x, Z = f.decoy ? f.src.z : f.z, d = Math.hypot(X - h.x, Z - h.z), clear = s.los(h.x, h.z, X, Z), ref = f.decoy ? { k: 'decoy', id: f.src.id } : { k: 'hero', id: f.id };
      a.err = a.err ?? 0; a.et = (a.et || 0) - dt; if (a.et <= 0) { a.et = .3 + s._r() * .4; a.err = (s._r() - .5) * (1 - sk) * .75; }
      const v = h.b.atk.v || 60, lead = f.decoy ? 0 : d / v * sk, ang = Math.atan2(X + (f.vx || 0) * lead - h.x, Z + (f.vz || 0) * lead - h.z) + a.err; u.ax = h.x + Math.sin(ang) * d; u.az = h.z + Math.cos(ang) * d; u.look = d < range + 3 && clear ? { x: X, z: Z } : null; u.tg = ref;
      a.rest = (a.rest || 0) - dt; if (h.act && h.act.k === 'atk') a.rest = h.b.atk.cd + (1 - sk) * (.25 + s._r() * .5); /* beginners take a breath between two blows */ const asleep = f.sleep > .5 && this.near(h, f, 5, true) < 2 && hpk < .5; if (!asleep && a.rest <= 0 && !(h.invis > 0 && d > 2.2)) u.atk = ref;
      if (a.mode === 'fight') { // spacing: brawlers close in, shooters keep their range and sidestep
        if (a.wt <= 0) { a.wt = .5 + s._r() * .9; a.side = s._r() < .5 ? -1 : 1; } const want = melee ? range * .62 : range * (hpk < .4 ? .85 : .68), base = Math.atan2(X - h.x, Z - h.z);
        if (clear && d < range + 1.5) { const k = d > want + .5 ? 0 : d < want - .5 ? Math.PI : Math.PI / 2 * a.side, m = base + (melee ? (d > want ? .35 * a.side : 0) : k + (k === 0 ? .6 * a.side : 0)); let mx = Math.sin(m), mz = Math.cos(m); if (!s.free(h.x + mx * 1.1, h.z + mz * 1.1, h.r)) { a.side *= -1; const q = base + Math.PI / 2 * a.side; mx = Math.sin(q); mz = Math.cos(q); } if (!(melee && d < want)) { u.mx = mx; u.mz = mz; } go = null; } else go = { x: X, z: Z };
      }
      this.skills(h, u, f, X, Z, d, clear, hpk, sk, range);
    }
    // dodge things that fly at you, if you are quick enough
    if (sk > .5) for (const p of s.shots) if (s.heroes[p.owner].team !== h.team && !p.back && (p.kind === 'anchor' || p.kind === 'tongue' || p.kind === 'cart')) { const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz), V = Math.hypot(p.vx, p.vz), dot = (dx * p.vx + dz * p.vz) / (d * V || 1); if (d < 8 && dot > .93 && (p.id * 7 + h.id * 3) % 10 < sk * 7) { const sd = dx * p.vz - dz * p.vx > 0 ? 1 : -1; u.mx = p.vz / V * sd; u.mz = -p.vx / V * sd; go = null; } }
    for (const z of s.zones) { if (!(z.kind === 'hornets' || z.kind === 'comet' || z.kind === 'whirl' || z.kind === 'flare' || z.kind === 'ring' || z.kind === 'wave') || (z.kind === 'comet' ? z.owner !== h.id /* nobody else is warned */ : s.heroes[z.owner].team === h.team)) continue; const dx = h.x - z.x, dz = h.z - z.z, d = Math.hypot(dx, dz) || 1; if (sk <= .35) continue; if (z.kind === 'wave') { const V = Math.hypot(z.vx, z.vz), fw = (dx * z.vx + dz * z.vz) / V, sd = (dx * z.vz - dz * z.vx) / V; if (fw > -1 && fw < 7 && Math.abs(sd) < z.r + .6 && (z.id * 7 + h.id * 3) % 10 < sk * 8) { const q = sd >= 0 ? 1 : -1; u.mx = z.vz / V * q; u.mz = -z.vx / V * q; go = null; } } else if (d < z.r + .4 && (z.kind !== 'flare' || (z.id * 7 + h.id * 3) % 10 < sk * 7)) { u.mx = dx / d; u.mz = dz / d; go = null; } }
    if (go) {
      const [x, z] = this.route(h, go.x, go.z), dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d > .12) { const k = Math.min(1, d * 3); u.mx = dx / d * k; u.mz = dz / d * k; } if (go.stay && Math.hypot(go.x - h.x, go.z - h.z) < go.stay) { u.mx = u.mz = 0; }
      if (go.hit && !u.atk) { const o = s.find(go.hit); if (o && s.within(h, o, go.hit.k)) { const q = Math.hypot(o.x - h.x, o.z - h.z); u.ax = o.x; u.az = o.z; u.look = o; u.atk = go.hit; if (s.gap(h, o, go.hit.k) < s.reach(h, o, go.hit.k) * .8) u.mx = u.mz = 0; if (go.wave) this.wave(h, u, o, q); } }
      // stuck? step aside for a moment
      a.px ??= h.x; a.pz ??= h.z; a.st = (a.st || 0) + dt; if (a.st > .6) { const m = Math.hypot(h.x - a.px, h.z - a.pz); if (m < .25 && (u.mx || u.mz) && !u.atk) { a.jog = .45; a.ja = s._r() * TAU; } a.st = 0; a.px = h.x; a.pz = h.z; } if (a.jog > 0) { a.jog -= dt; u.mx = Math.sin(a.ja); u.mz = Math.cos(a.ja); }
    }
    this.items(h, u, f, valid, hpk, sk); return u;
  }
  /** How many living heroes of my side (or the other side) stand near a point. */
  near(h, p, r, mine) { let n = 0; for (const o of this.s.heroes) if (o.dead <= 0 && o.team === h.team === mine && far(o, p) < r) n++; return n; }
  plan(h, hpk, melee, range) {
    const s = this.s, a = h.ai, siege = s.mode === 'siege', mates = s.team ? s.heroes.filter(o => o !== h && o.team === h.team && o.dead <= 0) : []; let foe = null, fs = -1e9;
    for (const o of s.heroes) {
      if (o.team === h.team || o.dead > 0 || o.untouch > 0) continue; const d = far(o, h); if (!s.sees(h, o) || d > (mates.length && !siege ? 20 : 15)) continue; const c = s.los(h.x, h.z, o.x, o.z), busy = mates.some(m => far(m, o) < 7); if (!c && d > (busy ? 16 : 9) && a.foe?.id !== o.id) continue;
      let v = 9 - d * .75 + (1 - o.hp / o.max) * 7 + (h.lvl - o.lvl) * .6 + (a.foe?.id === o.id ? 2 : 0) - (o.guard > 0 ? 9 : 0) + (h.by === o.id ? 2 : 0) - (o.giant > 0 ? 6 : 0) - (o.fury > 0 ? 3 : 0) - (o.shell > 0 ? 4 : 0) + Math.min(6, o.streak) * .4 - (o.bot ? 0 : .6); if (busy) v += 3; for (const m of mates) if (m.ai.foe?.id === o.id) v += .8;
      if (siege) { const T = s.towers.find(t => t.alive && t.team !== h.team && far(t, o) < SIEGE.range + 1); if (T && !(o.hp / o.max < .25 && hpk > .55)) v -= 7; if (d > 11) v -= 4; } if (v > fs) { fs = v; foe = { id: o.id }; }
    }
    for (const d of s.decoys) if (s.heroes[d.owner].team !== h.team) { const q = far(d, h); if (q < 9 && 7 - q * .6 > fs) { fs = 7 - q * .6; foe = { decoy: true, src: d }; } }
    const f = foe && !foe.decoy ? s.heroes[foe.id] : null; a.foe = foe; const us = 1 + (mates.length ? this.near(h, h, 10, true) - 1 : 0), them = f ? this.near(h, h, 10, false) : 0, odds = us - them;
    const cure = s.zones.find(z => (z.kind === 'ring' || z.kind === 'bloom') && s.heroes[z.owner].team === h.team && Math.hypot(z.x - h.x, z.z - h.z) < 8);
    const danger = f && h.giant <= 0 && (hpk < .3 && f.hp / f.max > hpk * .9 && odds < 2 || s.team && odds <= -2 && hpk < .75 || s.team && hpk < .22);
    if (danger) {
      a.mode = 'flee'; const away = Math.atan2(h.x - f.x, h.z - f.z); let b = null, bs = -1e9; const opt = [...s.pears.filter(p => p.alive).map(p => ({ x: p.x, z: p.z, w: 7 })), ...s.wells.map(w => ({ x: w.x, z: w.z, w: 2 })), ...(siege ? [{ ...s.home[h.team], w: 14 }] : s.starts.map(p => ({ x: p.x, z: p.z, w: 0 }))), ...mates.map(m => ({ x: m.x, z: m.z, w: 4 + 3 * m.hp / m.max }))];
      if (cure) opt.push({ x: cure.x, z: cure.z, w: 12 }); for (const o of opt) { const d = far(o, h), v = o.w - d * .25 + Math.min(12, far(o, f)) * .7 - Math.abs(wrap(Math.atan2(o.x - h.x, o.z - h.z) - away)) * 2.2; if (v > bs) { bs = v; b = o; } } a.goal = b; return;
    }
    if (siege && this.base(h, hpk, melee, range, f, fs)) return;
    if (f && fs > (hpk < .5 ? 5 : 2.5) - Math.max(0, odds) * .7) { a.mode = 'fight'; a.goal = { x: f.x, z: f.z }; return; } if (foe && foe.decoy) { a.mode = 'fight'; a.goal = { x: foe.src.x, z: foe.src.z }; return; }
    if (siege) { this.front(h, hpk); return; } if (cure && hpk < .8) { a.mode = 'farm'; a.goal = { x: cure.x, z: cure.z }; return; }
    this.farm(h, hpk, mates, 1e9);
  }
  // nobody worth fighting: farm, loot, hunt
  farm(h, hpk, mates, max, more) {
    const s = this.s, a = h.ai; a.mode = 'farm'; let b = more || null, bs = more ? more.w : -1e9; const cx = mates.length ? mates.reduce((q, m) => q + m.x, 0) / mates.length : 0, cz = mates.length ? mates.reduce((q, m) => q + m.z, 0) / mates.length : 0;
    const add = (x, z, v, e) => { const d = Math.hypot(x - h.x, z - h.z); if (d > max) return; let w = v - d * .55 + (a.goal && a.goal.x === x && a.goal.z === z ? 1.5 : 0); if (mates.length && max > 99) w -= Math.max(0, Math.hypot(x - cx, z - cz) - 9) * .4; if (w > bs) { bs = w; b = { x, z, ...e }; } };
    for (const c of s.chests) if (!c.open) add(c.x, c.z, h.item ? 5 : 11, { stay: 1.3 }); for (const d of s.drops) if (d.t > .3) add(d.x, d.z, h.item ? -9 : 12); for (const m of s.mobs) if (m.alive) add(m.x, m.z, 7, { hit: { k: 'mob', id: m.id } }); for (const p of s.pots) if (p.alive) add(p.x, p.z, 4, { hit: { k: 'pot', id: p.id } }); if (s.gold) add(s.gold.x, s.gold.z, 15, { hit: { k: 'gold', id: 0 } }); for (const p of s.pears) if (p.alive) add(p.x, p.z, (1 - hpk) * 20 - 3);
    if (max > 99 && (h.lvl >= 3 || s.t > 45)) for (const o of s.heroes) if (o.team !== h.team && o.dead <= 0 && s.sees(h, o)) add(o.x, o.z, 7 + (1 - o.hp / o.max) * 6 + o.streak + (s.last ? 25 : s.team && s.t > 60 ? 4 : 0)); a.goal = b || { x: 0, z: 3 };
  }

  // ---------- base mode
  /** Things that come before any fight: go home when hurt, get out from under a tower. */
  base(h, hpk, melee, range, f, fs) {
    const s = this.s, a = h.ai, me = h.team, home = s.home[me], atHome = far(h, home) < 5; if (a.back && hpk > .9 || h.item === 'flask') a.back = false; if (hpk < (f ? .3 : .38) && !(h.item === 'flask')) a.back = true;
    if (a.back) { const p = s.pears.find(p => p.alive && far(p, h) < 9); a.mode = f && far(f, h) < 9 ? 'flee' : 'farm'; a.goal = p && !atHome ? { x: p.x, z: p.z } : { ...home, stay: 2 }; return true; }
    const T = s.towers.find(t => t.alive && t.team !== me && far(t, h) < SIEGE.range + .7); if (T && T.on?.o === h && !(f && f.hp / f.max < .25 && hpk > .5) && (hpk < .75 || !s.troops.some(t => t.team === me && far(t, T) < SIEGE.range))) { const q = Math.atan2(h.x - T.x, h.z - T.z), d = SIEGE.range + 2.5; a.mode = 'farm'; const x = T.x + Math.sin(q) * d, z = T.z + Math.cos(q) * d; a.goal = s.free(x, z, h.r) ? { x, z } : { ...home }; return true; }
    return false;
  }
  /** Which lane, and what to do at its front. */
  front(h, hpk) {
    const s = this.s, a = h.ai, me = h.team, dir = me === 0 ? 1 : -1; a.lane ??= s.heroes.filter(o => o.team === me && o.id < h.id).length % 2; let lane = a.lane; const T = (t, l) => s.towers.filter(q => q.alive && q.team === t && (q.lane === l || q.tier === 2)).sort((x, y) => x.tier - y.tier)[0];
    // the Heart is being hit: everybody home. Late in the match the whole team takes one lane.
    const heart = s.towers.find(t => t.team === me && t.tier === 2), alarm = [0, 1].find(l => { const t = T(me, l); return t && t.sore > s.t - 3 && s.heroes.some(o => o.team !== me && o.dead <= 0 && far(o, t) < 11); });
    if (heart.sore > s.t - 4) { this.farmAt(h, heart, 12) || (a.mode = 'farm', a.goal = { x: heart.x + dir * 3, z: heart.z + 2.5, stay: 1 }); return; }
    if (s.t > 260 || s.towers.some(t => !t.alive && t.tier === 1)) { const v = l => s.towers.filter(t => t.team !== me && t.lane === l && t.alive).reduce((q, t) => q + t.hp, 0); lane = v(0) < v(1) ? 0 : v(1) < v(0) ? 1 : (s.waves >> 2) & 1; } if (alarm !== undefined && (s.t < 260 ? alarm === a.lane : h.id % 2 === 0)) lane = alarm;
    const mine = s.troops.filter(t => t.team === me && t.lane === lane), lead = mine.sort((x, y) => this.along(y) - this.along(x))[0], next = T(1 - me, lane), own = T(me, lane), post = lead && this.along(lead) > -6 ? lead : { x: own.x + dir * (own.tier === 2 ? 4 : 2), z: own.z + (own.z > 0 ? -1 : 1) * 1.6 };
    if (this.farmAt(h, h, 9.5)) return; // soldiers in front of me
    if (next && s.open(next) && far(next, h) < 16 && (next.tier === 2 && !s.heroes.some(o => o.team !== me && o.dead <= 0) || s.troops.some(t => t.team === me && far(t, next) < SIEGE.range))) { a.mode = 'farm'; a.goal = { x: next.x, z: next.z, hit: { k: 'tower', id: next.id }, wave: 1 }; return; }
    const back = { x: post.x - (lead ? dir * 1.2 : 0), z: post.z, w: 3.5 - Math.hypot(post.x - h.x, post.z - h.z) * .2, stay: 1.2 }; this.farm(h, hpk, [], far(h, post) < 18 ? 11 : 6, back);
  }
  along(t) { const R = this.s.M.roads[t.team][t.lane]; return t.wp * 100 - Math.hypot(R[Math.min(t.wp, R.length - 1)][0] - t.x, R[Math.min(t.wp, R.length - 1)][1] - t.z); }
  farmAt(h, p, r) { // the weakest soldier close by, but not under their tower alone
    const s = this.s, a = h.ai; let b = null, bs = 1e9; for (const t of s.troops) if (t.team !== h.team && far(t, p) < r) { const T = s.towers.find(q => q.alive && q.team !== h.team && far(q, t) < SIEGE.range - (h.b.atk.range || 0) * .7); if (T && !s.troops.some(q => q.team === h.team && far(q, T) < SIEGE.range)) continue; const v = t.hp / 60 + far(t, h) * .8; if (v < bs) { bs = v; b = t; } } if (!b) return false; a.mode = 'farm'; a.goal = { x: b.x, z: b.z, hit: { k: 'troop', id: b.id }, wave: 1 }; return true;
  }
  wave(h, u, o, d) { // spend a cheap skill on a group of soldiers
    const s = this.s; if (h.act || h.cd.q > 0 && h.cd.e > 0 || s._r() > .03 || s.heroes.some(q => q.team !== h.team && q.dead <= 0 && far(q, h) < 9)) return; const n = o.tier !== undefined ? 0 : s.troops.filter(t => t.team !== h.team && far(t, o) < 2.6).length; if (h.key === 'digby' && h.cd.q <= 0 && (n > 1 || o.tier !== undefined)) { u.q = true; return; } if (n < 3) return;
    const k = { gnomon: 'e', fathom: 'e', neva: 'q', tatters: 'q', wick: 'q', morel: 'q', saffi: d < 3 ? 'e' : 'q', rollo: 'q' }[h.key]; if (k && s.can(h, k) && h.cd[k] <= 0 && (k === 'q' || d < 3.2)) u[k] = true;
  }

  // ---------- skills and things from chests
  skills(h, u, f, X, Z, d, clear, hpk, sk, range) {
    const s = this.s, a = h.ai, cd = h.cd, ok = k => cd[k] <= 0 && s.can(h, k) && s._r() < .04 + sk * .1; if (h.act && h.act.k !== 'atk' || h.froz || h.stun > 0 || h.sleep > 0) return; const crowd = r => s.heroes.filter(o => o.team !== h.team && s.target(o) && far(o, h) < r).length, flee = a.mode === 'flee', low = f.hp !== undefined && f.max ? f.hp / f.max : 1, real = !f.decoy;
    const at = (x, z) => { u.ax = x; u.az = z; }, ahead = t => at(X + (f.vx || 0) * t * sk, Z + (f.vz || 0) * t * sk), away = () => { const q = 9 / Math.max(.1, d); at(h.x + (h.x - X) * q, h.z + (h.z - Z) * q); };
    switch (h.key) {
      case 'gnomon': if (ok('q') && (flee || d > 3.2 && d < 7 && a.mode === 'fight')) { if (flee) away(); u.q = true; } else if (ok('e') && d < 3.8) u.e = true; else if (ok('r') && real && d < 7.5 && (low < .7 || hpk < .45 || s.heroes.filter(o => o.team !== h.team && s.target(o) && Math.hypot(o.x - X, o.z - Z) < 4).length > 1)) { ahead(.15); u.r = true; } break;
      case 'fathom': if (ok('q') && d > 3 && d < 10.5) u.q = true; else if (ok('e') && d < 3) u.e = true; else if (ok('r') && d < 4.2 && (crowd(5) > 1 || low < .6)) u.r = true; break;
      case 'flick': if (ok('q') && (flee || d > 4 && d < 12)) u.q = true; else if (ok('e') && real && !flee && d > 2.5 && d < 8) u.e = true; else if (ok('r') && d < 4.5 && (low < .65 || crowd(5) > 1 || hpk < .35)) u.r = true; break;
      case 'neva': if (ok('q') && clear && d < 7) u.q = true; else if (ok('e') && (flee && d < 7 || d < 3.2 || clear && d > 4.5 && d < 11 && f.b && f.b.atk.range)) { at(h.x + (X - h.x) * .5, h.z + (Z - h.z) * .5); u.e = true; } // against another shooter the wall stops their shots, not mine
        else if (ok('r') && clear && d < 8 && !flee) u.r = true; break;
      case 'tatters': if (ok('q') && d < 9 && !flee) u.q = true; else if (ok('e') && d < 3.6) u.e = true; else if (ok('r') && real && d > 5 && d < 16.5 && (low < .6 || crowd(16) > 1)) u.r = true; break;
      case 'rollo': if (ok('q') && clear && !flee && d > 1.6 && d < 10) u.q = true; else if (ok('e') && d < 4 && (h.quiet < 1 || flee)) u.e = true; else if (ok('r') && real && d < 8 && (crowd(9) > 1 || low < .65 || hpk < .4)) { ahead(.5); u.r = true; } break;
      case 'wick': if (ok('q') && clear && d < 9.8) { ahead(d / 17 + .2); u.q = true; } else if (ok('e') && real && d < 8.8) { ahead(flee ? .5 : .75); u.e = true; } else if (ok('r') && real && d < 12 && !flee && (low < .7 || crowd(12) > 1)) { ahead(d / 14 + .4); u.r = true; } break;
      case 'morel': { const pal = s.team ? s.heroes.filter(o => o.team === h.team && o.dead <= 0 && far(o, h) < 9 && o.hp / o.max < .75).sort((p, q) => p.hp / p.max - q.hp / q.max)[0] : null, sore = s.team ? s.heroes.filter(o => o.team === h.team && o.dead <= 0 && far(o, h) < 6 && o.hp / o.max < .65).length : hpk < .55 ? 2 : 0;
        if (ok('r') && d < 11 && (sore > 1 || hpk < .35)) u.r = true; else if (ok('e') && real && d < 8.8 && (flee || low > .3)) { ahead(.6); u.e = true; } else if (ok('q') && d < 9.5) { if (pal && pal !== h) at(pal.x + (X - pal.x) * .25, pal.z + (Z - pal.z) * .25); else if (hpk < .7 || d < 3.5) at(h.x + (X - h.x) * Math.min(.5, 1.8 / d), h.z + (Z - h.z) * Math.min(.5, 1.8 / d)); else ahead(.4); u.q = true; } break; }
      case 'digby': if (ok('q') && d < 8 && real) u.q = true; else if (ok('e') && real && (flee || d > 2.6 && d < 10)) { if (flee) away(); u.e = true; } else if (ok('r') && clear && d < 13 && (low < .75 || crowd(12) > 1)) { ahead(d / 10 + .3); u.r = true; } break;
      case 'saffi': if (ok('q') && clear && d < 7.6) { ahead(d / 17 + .15); u.q = true; } else if (ok('e') && (d < 2.8 || sk > .6 && d < 8 && s.shots.some(p => s.heroes[p.owner].team !== h.team && Math.hypot(p.x - h.x, p.z - h.z) < 3.5 && !p.back))) u.e = true; else if (ok('r') && d < 5.5 && (crowd(7) > 1 || low < .7)) u.r = true; break;
    }
  }
  items(h, u, f, valid, hpk, sk) {
    if (!h.item || h.act || this.s._r() > .02 + sk * .05) return; const d = valid && !f.decoy ? far(f, h) : 99, flee = h.ai.mode === 'flee', fk = d < 99 ? f.hp / f.max : 1, away = () => { u.ax = h.x * 2 - f.x; u.az = h.z * 2 - f.z; };
    switch (h.item) {
      case 'bomb': if (d < 8.5) u.item = true; break; case 'snare': if (flee || d < 4) u.item = true; break; case 'boots': if (flee || d > 5 && d < 11 && fk < .5) u.item = true; break; case 'bark': if (d < 6 && hpk < .75) u.item = true; break; case 'bell': if (d < 11 && (flee || d > 5)) u.item = true; break; case 'giant': if (d < 7) u.item = true; break; case 'comet': if (d < 11) u.item = true; break;
      case 'flask': if (hpk < .38) u.item = true; break; case 'cloak': if (flee || d > 5 && d < 12 && fk < .6) u.item = true; break; case 'fury': if (d < (h.b.atk.range || 4) && !flee) u.item = true; break; case 'ghost': if (flee && d < 8 || d > 5 && d < 10 && fk < .35) u.item = true; break;
      case 'shove': if (d < 99 && flee && d < 6) { away(); u.item = true; } else if (d > 5.5 && d < 11 && fk < .4 && !flee) u.item = true; break;
    }
  }
}
