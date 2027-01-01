// Skeleton solver and animator: walk cycle with planted feet (leg IK), hand targets (arm IK),
// keyframed action clips layered on top, and spring chains for tails, braids, coats and scarves.
import * as THREE from 'three'; import { addSpark } from './spark.js'; import { Loose, parts } from './loose.js';

const { Vector3: V3, Quaternion: Q4, Euler, Matrix4 } = THREE;
export const CH = ['hp', 'hr', 'sr', 'cr', 'nr', 'dr', 'rp', 'rr', 'lp', 'lr', 'fl', 'fr', 'tl', 'tr', 'a', 'b'];
const CI = {}; CH.forEach((c, i) => CI[c] = i * 3);
const ADD = new Set(['hp', 'hr', 'sr', 'cr', 'nr', 'dr', 'fl', 'fr', 'tl', 'tr']); // layered on the walk; the rest override
const N = CH.length * 3, D = Math.PI / 180;
export const CX = CI;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const EASE = { s: smooth, l: t => t, i: t => t * t * t, o: t => 1 - (1 - t) ** 3, b: t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }, h: t => t < 1 ? 0 : 1 };

export function clip(d, keys, o = {}) { // keys: [time, {channel:[x,y,z]}, ease]
  const tr = {};
  for (const [t, ch, e] of keys) for (const c in ch) { if (CI[c] === undefined) throw Error('channel ' + c); (tr[c] ||= []).push({ t, v: ch[c], e: EASE[e || 's'] }); }
  return { d, tr, in: o.in ?? .07, out: o.out ?? .16, loop: !!o.loop, hold: !!o.hold, legs: o.legs };
}
function sample(k, t, out) {
  if (t <= k[0].t) { out[0] = k[0].v[0]; out[1] = k[0].v[1]; out[2] = k[0].v[2]; return; }
  for (let i = 1; i < k.length; i++) if (t < k[i].t) { const a = k[i - 1], b = k[i], u = b.e((t - a.t) / (b.t - a.t)); for (let j = 0; j < 3; j++) out[j] = a.v[j] + (b.v[j] - a.v[j]) * u; return; }
  const l = k[k.length - 1].v; out[0] = l[0]; out[1] = l[1]; out[2] = l[2];
}

const _e = new Euler(0, 0, 0, 'YXZ'), _q = new Q4(), _q2 = new Q4(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _m = new Matrix4(), _m2 = new Matrix4();
const eul = (o, x, y, z) => o.setFromEuler(_e.set(x * D, y * D, z * D, 'YXZ'));
const basis = (m, y, zHint, z = _c, x = _d) => { z.copy(zHint).addScaledVector(y, -zHint.dot(y)); if (z.lengthSq() < 1e-8) z.set(y.z, y.x, y.y).addScaledVector(y, -(y.z * y.x + y.x * y.y + y.y * y.z)); z.normalize(); x.crossVectors(y, z); return m.makeBasis(x, y, z); };

export class Animator {
  constructor(spec) {
    this.spec = spec; const B = spec.bones, n = B.length; this.n = n; this.id = {}; B.forEach((b, i) => this.id[b[0]] = i);
    this.par = B.map(b => b[1] === null ? -1 : this.id[b[1]]); this.bind = B.map(b => new V3(...b[2]));
    this.off = B.map((b, i) => this.par[i] < 0 ? this.bind[i].clone() : this.bind[i].clone().sub(this.bind[this.par[i]]));
    this.q = B.map(() => new Q4()); this.p = this.bind.map(v => v.clone()); this.lq = B.map(() => new Q4()); this.lp = this.off.map(v => v.clone()); this.sc = new Float32Array(n).fill(1); this.sy = new Float32Array(n).fill(1);
    this.three = B.map((b, i) => { const o = new THREE.Bone(); o.name = b[0]; o.position.copy(this.off[i]); return o; }); B.forEach((b, i) => this.par[i] >= 0 && this.three[this.par[i]].add(this.three[i]));
    this.base = new Float32Array(N); this.pose = new Float32Array(N); this.prev = new Float32Array(N); this.mix = 1; this.mixT = .1;
    this.act = null; this.phase = 0; this.run = 0; this.hipYaw = 0; this.time = Math.random() * 10; this.lean = [0, 0]; this.flinch = 0; this.fv = 0; this.lastYaw = 0; this.turn = 0; this.spd = 0; this.air = 0;
    const id = this.id; this.torso = ['root', 'hips', 'spine', 'chest', 'neck', 'head'].map(k => id[k]);
    const solved = new Set(this.torso); for (const s of 'LR') for (const b of ['ua', 'fa', 'hand', 'th', 'sh', 'foot']) solved.add(id[b + s]);
    this.ik = {}; for (const s of 'LR') {
      const sx = s === 'L' ? 1 : -1, el = spec.elbow || [.55, -.35, -.8];
      this.ik['a' + s] = this._chain(id['ua' + s], id['fa' + s], id['hand' + s], new V3(el[0] * sx, el[1], el[2]).normalize());
      this.ik['l' + s] = this._chain(id['th' + s], id['sh' + s], id['foot' + s], new V3((spec.kneeOut || 0) * sx, 0, 1).normalize());
    }
    this.weapon = id.wpn; if (this.weapon !== undefined) solved.add(this.weapon); this.arms = ['wpn', 'wpnL'].filter(k => id[k] !== undefined).map(k => ({ i: id[k], k, p: new V3(), q: new Q4(), dt: 0 })); this.loose = null;
    this.rest = []; for (let i = 0; i < n; i++) if (!solved.has(i)) this.rest.push(i);
    this.springOf = {}; this.springs = (spec.springs || []).map(s => ({ ...s, b: s.bones.map((nm, j) => { const i = id[nm], nx = s.bones[j + 1], tip = nx ? this.off[id[nx]].clone() : new V3(...(s.tip || this.off[i].toArray())); return this.springOf[i] = { i, s, tip, len: tip.length(), p: null, v: new V3() }; }) }));
    this._eu = new Euler(0, 0, 0, "YXZ"); this.wpos = new V3(); this.yaw = 0; this.scale = 1; this.handT = { L: new V3(), R: new V3() }; this.footPlant = [0, 0];
  }
  _chain(a, b, c, pole) {
    const d0 = this.bind[b].clone().sub(this.bind[a]), d1 = this.bind[c].clone().sub(this.bind[b]), A = d0.length(), B = d1.length(); d0.normalize(); d1.normalize();
    return { a, b, c, pole, A, B, i0: basis(new Matrix4(), d0, pole).clone().transpose(), i1: basis(new Matrix4(), d1, pole).clone().transpose() };
  }
  play(name, o = {}) {
    const c = typeof name === 'string' ? this.spec.clips[name] : name; if (!c) return;
    this._snap(); this.mixT = o.in ?? c.in;
    this.act = { c, name, t: o.t || 0, sp: o.d ? c.d / o.d : o.speed || 1 };
  }
  stop(name) { if (this.act && (!name || this.act.name === name)) { this._snap(); this.mixT = this.act.c.out; this.act = null; } }
  _snap() { this.prev.set(this.pose); this.prev[CI.b + 1] = wrap(this.prev[CI.b + 1] * D) / D; this.mix = 0; }
  hit(k = 1) { this.fv += 9 * k; }
  fk(i) {
    const p = this.par[i];
    if (p < 0) { this.p[i].copy(this.lp[i]); this.q[i].copy(this.lq[i]); }
    else { this.p[i].copy(this.lp[i]).applyQuaternion(this.q[p]).add(this.p[p]); this.q[i].copy(this.q[p]).multiply(this.lq[i]); }
  }
  setQ(i, q) { this.q[i].copy(q); const p = this.par[i]; if (p < 0) this.lq[i].copy(q); else this.lq[i].copy(this.q[p]).invert().multiply(q); }
  posOf(i) { const p = this.par[i]; this.p[i].copy(this.lp[i]).applyQuaternion(this.q[p]).add(this.p[p]); }
  solve2(k, target, pole, endQ) {
    this.posOf(k.a); const S = this.p[k.a], T = _a.copy(target).sub(S); let c = T.length(); const mx = (k.A + k.B) * .998, mn = Math.abs(k.A - k.B) + .02; if (c > mx) c = mx; if (c < mn) c = mn; if (T.lengthSq() < 1e-8) T.set(0, -1, 0); T.normalize();
    const z = _b.copy(pole).addScaledVector(T, -pole.dot(T)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1); z.normalize();
    const x = (k.A * k.A - k.B * k.B + c * c) / (2 * c), h = Math.sqrt(Math.max(0, k.A * k.A - x * x));
    const E = new V3().copy(S).addScaledVector(T, x).addScaledVector(z, h), P = new V3().copy(S).addScaledVector(T, c), zz = z.clone();
    const y0 = E.clone().sub(S).normalize(); _q.setFromRotationMatrix(_m2.copy(basis(_m, y0, zz)).multiply(k.i0)); this.setQ(k.a, _q);
    const y1 = P.sub(E).normalize(); this.posOf(k.b); _q.setFromRotationMatrix(_m2.copy(basis(_m, y1, zz)).multiply(k.i1)); this.setQ(k.b, _q);
    this.posOf(k.c); this.setQ(k.c, endQ);
  }
  add(ch, x, y, z) { const i = CI[ch]; this.base[i] += x; this.base[i + 1] += y; this.base[i + 2] += z; }
  set(ch, x, y, z) { const i = CI[ch]; this.base[i] = x; this.base[i + 1] = y; this.base[i + 2] = z; }

  // s: {dt, x, z, yaw, vx, vz, freeze}
  update(s) {
    const sp = this.spec, g = sp.gait, dt = s.freeze ? 0 : Math.min(s.dt, .05); this.time += dt;
    const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), lx = s.vx * cy - s.vz * sy, lz = s.vx * sy + s.vz * cy; // velocity in body space (+Z ahead, +X left)
    const speed = Math.hypot(lx, lz); this.spd = dt ? damp(this.spd, speed, 14, dt) : this.spd;
    const jump = Math.hypot(s.x - this.wpos.x, s.z - this.wpos.z); if (jump > 1.6) this._shift(s.x - this.wpos.x, s.z - this.wpos.z);
    if (dt) { const tr = wrap(s.yaw - this.lastYaw) / dt; this.turn = damp(this.turn, clamp(tr, -14, 14), 10, dt); } this.lastYaw = s.yaw;
    this.wpos.set(s.x, s.y || 0, s.z); this.yaw = s.yaw; this.scale = s.scale || 1;
    const full = g.speed || 5, wRun = smooth(this.spd / (full * .35)); this.run = dt ? damp(this.run, wRun, 18, dt) : this.run;
    const ma = speed > .2 ? Math.atan2(lx, lz) : this.ma || 0; this.ma = ma; const back = Math.abs(ma) > 1.75;
    const wantYaw = this.run > .05 ? clamp(back ? wrap(ma - Math.PI) : ma, -.95, .95) : 0; if (dt) this.hipYaw = damp(this.hipYaw, wantYaw, 12, dt);
    const shuffle = (1 - this.run) * smooth((Math.abs(this.turn) - 1.2) / 4);
    const frac = clamp(this.spd / full, 0, 1.35), L = lerp(g.stride * .55, g.stride, Math.min(1, frac)); // metres per full cycle
    this.phase = (this.phase + dt * (this.spd / L + shuffle * 1.7)) % 1;
    const W = this.run, ph = this.phase, T = Math.PI * 2, t = this.time, B = this.base; B.fill(0);
    // --- torso and carry pose
    const du = g.duty, c1 = Math.cos(T * ph), mid = Math.cos(T * (ph - du / 2)), bob = Math.cos(2 * T * (ph - du / 2)), st = Math.min(1.1, .45 + .65 * frac), dirS = back ? -1 : 1;
    const br = Math.sin(t * (g.breath || 1.9)), hipS = g.settle ?? .05;
    this.add('hp', W * mid * (g.shift ?? .05), -W * (hipS + bob * g.bob * st) - (1 - W) * (.015 + .012 * br) - shuffle * .02, 0);
    this.add('hr', W * g.lean * .45 * Math.min(1.1, frac) * dirS * Math.cos(this.hipYaw), -W * g.twist * c1 * st * dirS, W * g.roll * mid);
    this.add('sr', W * g.lean * .3 * frac * dirS + (1 - W) * br * .7, W * g.twist * .8 * c1 * st * dirS, -W * g.roll * .8 * mid);
    this.add('cr', W * g.lean * .25 * frac * dirS + (1 - W) * br * 1.1, W * g.twist * .9 * c1 * st * dirS, -W * g.roll * .5 * mid);
    this.add('dr', -W * g.lean * .55 * frac * dirS - (1 - W) * br * .9, -W * g.twist * .3 * c1 * dirS + clamp(this.turn * 2.2, -16, 16), W * g.roll * .5 * mid);
    this.add('hr', 0, 0, clamp(this.turn * .5, -5, 5) * W);
    const cI = sp.carry.idle, cR = sp.carry.run; for (const k in cI) { const a = cI[k], b = cR[k] || a; this.set(k, lerp(a[0], b[0], W), lerp(a[1], b[1], W), lerp(a[2], b[2], W)); }
    const sw = g.swing || [0, 0]; this.add('lp', 0, W * Math.abs(c1) * sw[0] * .25, -W * c1 * sw[0] * st * dirS); this.add('rp', 0, W * Math.abs(c1) * sw[1] * .25, W * c1 * sw[1] * st * dirS);
    this.add('lr', W * c1 * sw[0] * 70, 0, 0); this.add('rr', -W * c1 * sw[1] * 70 * (g.swingR ?? 1), 0, 0);
    if (sp.carry.breathe !== 0) { this.add('lp', 0, (1 - W) * br * .012, 0); this.add('rp', 0, (1 - W) * br * .012, 0); }
    if (sp.style) sp.style(this, { W, ph, t, frac, dt, st, mid, c1 });
    // --- action clip on top
    const P = this.pose, act = this.act; P.set(B); let legs = 1;
    if (act) {
      act.t += dt * act.sp; const c = act.c; let ct = act.t; if (c.loop) ct %= c.d; else if (ct >= c.d) { if (c.hold) ct = c.d; else { this.stop(); } }
      if (this.act) { const o = _tmp; for (const ch in c.tr) { sample(c.tr[ch], ct, o); const i = CI[ch], add = ADD.has(ch); for (let j = 0; j < 3; j++) P[i + j] = add ? P[i + j] + o[j] : o[j]; } if (c.legs !== undefined) legs = c.legs; }
    }
    if (this.mix < 1) { this.mix = Math.min(1, this.mix + dt / this.mixT); const u = smooth(this.mix); for (let i = 0; i < N; i++) P[i] = lerp(this.prev[i], P[i], u); }
    // hit flinch: a quick damped spring
    if (dt) { this.fv += (-160 * this.flinch - 15 * this.fv) * dt; this.flinch += this.fv * dt; } const fl = this.flinch * 22; P[CI.cr] -= fl; P[CI.dr] -= fl * .8; P[CI.sr] -= fl * .4;
    // --- solve torso
    const id = this.id, q = this.lq, hy = this.hipYaw / D;
    eul(q[id.root], 0, P[CI.b + 1], 0); // whole-body spin
    eul(q[id.hips], P[CI.hr], P[CI.hr + 1] + hy, P[CI.hr + 2]); this.lp[id.hips].copy(this.off[id.hips]).add(_a.set(P[0], P[1], P[2]));
    eul(q[id.spine], P[CI.sr], P[CI.sr + 1] - hy * .5, P[CI.sr + 2]); eul(q[id.chest], P[CI.cr], P[CI.cr + 1] - hy * .5, P[CI.cr + 2]);
    eul(q[id.neck], P[CI.nr], P[CI.nr + 1], P[CI.nr + 2]); eul(q[id.head], P[CI.dr], P[CI.dr + 1], P[CI.dr + 2]);
    for (const i of this.torso) this.fk(i);
    if (sp.torso) sp.torso(this, P);
    // --- arms
    const cq = this.q[id.chest], cp = this.p[id.chest], hand = (S, ch, rot) => {
      const k = this.ik['a' + S], tg = new V3(P[CI[ch]], P[CI[ch] + 1], P[CI[ch] + 2]).applyQuaternion(cq).add(cp), hq = eul(new Q4(), P[CI[rot]], P[CI[rot] + 1], P[CI[rot] + 2]).premultiply(cq);
      this.solve2(k, tg, _pl.copy(k.pole).applyQuaternion(cq), hq);
    };
    const wOnL = sp.weaponHand === 'L';
    if (wOnL) { hand('L', 'lp', 'lr'); hand('R', 'rp', 'rr'); } else hand('R', 'rp', 'rr');
    if (this.weapon !== undefined) { const w = this.weapon; if (sp.weaponRot) sp.weaponRot(this, P, q[w]); this.fk(w); }
    if (!wOnL) {
      const grip = sp.grip && !this.loose ? clamp(P[CI.a], 0, 1) : 0; // a.x = how firmly the left hand holds the weapon
      if (grip > .001) {
        const k = this.ik.aL, w = this.weapon, gp = new V3(...sp.grip.pos).addScaledVector(_c.set(...(sp.grip.axis || [0, 0, 1])), P[CI.a + 1]).applyQuaternion(this.q[w]).add(this.p[w]), gq = eul(new Q4(), ...sp.grip.rot).premultiply(this.q[w]);
        const tg = new V3(P[CI.lp], P[CI.lp + 1], P[CI.lp + 2]).applyQuaternion(cq).add(cp).lerp(gp, grip), hq = eul(new Q4(), P[CI.lr], P[CI.lr + 1], P[CI.lr + 2]).premultiply(cq).slerp(gq, grip);
        this.solve2(k, tg, _pl.copy(k.pole).applyQuaternion(cq), hq);
      } else hand('L', 'lp', 'lr');
    }
    // --- legs: feet travel backwards at exactly ground speed while planted
    const ex = L * du, dx = Math.sin(ma), dz = Math.cos(ma);
    for (let k = 0; k < 2; k++) {
      const S = 'LR'[k], sx = k ? -1 : 1, ch = this.ik['l' + S], b = this.bind[ch.c], u = (ph + k * .5) % 1; let along, y, pit;
      if (u < du) { const s = u / du; along = .5 - s; const r = smooth((s - .55) / .45); pit = lerp(-g.toe * .6 * (1 - smooth(s / .22)), g.push, r); y = 0; }
      else { const s = (u - du) / (1 - du); along = -.5 + smooth(s) * 1; y = Math.sin(Math.PI * Math.pow(s, .8)) * g.lift * st; pit = s < .45 ? lerp(g.push, g.kick || 35, smooth(s / .45)) : lerp(g.kick || 35, -g.toe * .6, smooth((s - .45) / .5)); }
      if (back) pit *= .5; const pv = b.y * .9, FL = sp.footLen || .22;
      const heel = pit > 0 ? Math.sin(pit * D) * FL : 0, pa = CI[k ? 'fr' : 'fl'], ta = CI[k ? 'tr' : 'tl'];
      const wd = b.x * lerp(sp.stance?.[0] ?? 1.1, g.width ?? .85, W), yaw = this.hipYaw * W * .9, shU = Math.max(0, Math.sin(T * (ph + k * .5))) * shuffle * .1;
      const ix = wd * Math.cos(yaw * .8), iz = -wd * Math.sin(yaw * .8) + (1 - W) * (sp.stance?.[1] ?? .06) * (k ? -1 : 1) + b.z;
      const tx = ix + W * legs * along * ex * dx + P[pa], tz = iz + W * legs * along * ex * dz + P[pa + 2], ty = b.y + W * legs * (y + heel) + shU + P[pa + 1];
      const fy = yaw / D + sx * lerp(sp.stance?.[2] ?? 14, g.toeOut ?? 4, W) + P[ta + 1];
      const fq = eul(new Q4(), W * legs * pit + P[ta], fy, P[ta + 2] * sx);
      const rq = this.q[0]; this.solve2(ch, _t.set(tx, ty, tz).applyQuaternion(rq), _pl.set(Math.sin(fy * D) + (sp.kneeOut || 0) * sx, 0, Math.cos(fy * D)).normalize().applyQuaternion(rq), fq.premultiply(rq)); this.footPlant[k] = u;
    }
    // --- everything else, with springs
    for (const i of this.rest) q[i].identity();
    if (id.eyes !== undefined) { const u = (this.time * .37 + (this.time * .11 | 0) * .31) % 1; this.sy[id.eyes] = act && act.name === 'stun' || act && act.name === 'death' ? .18 : u > .955 ? Math.max(.1, Math.abs(u - .9775) / .0225) : 1; }
    if (sp.extra) sp.extra(this, P, dt);
    // who falls lets go of his weapon; on his feet again he has it back
    if (act && act.name === 'death') { if (!this.loose && act.t > .09 && sp.geo) { this.loose = new Map(); for (const S of parts(sp)) { const a = this.arms.find(q => q.k === S.n), i = a.i; if (this.rest.includes(i)) this.fk(i); this.loose.set(i, new Loose(S, this.p[i], this.q[i], a.p, a.q, a.dt, S.n === 'wpnL' || sp.weaponHand === 'L' ? 1 : -1)); } } } else if (this.loose) { this.loose = null; for (const a of this.arms) { this.lp[a.i].copy(this.off[a.i]); this.lq[a.i].identity(); } if (this.weapon !== undefined) this.fk(this.weapon); }
    if (this.loose) for (const [i, L] of this.loose) { if (dt) L.step(dt); const b = this.par[i]; this.p[i].copy(L.p); this.q[i].copy(L.q); this.lq[i].copy(this.q[b]).invert(); this.lp[i].copy(L.p).sub(this.p[b]).applyQuaternion(this.lq[i]); this.lq[i].multiply(L.q); }
    const step = dt; for (const i of this.rest) { if (this.loose && this.loose.has(i)) continue; const sg = this.springOf[i]; this.fk(i); if (sg) this._spring(sg, step); }
    if (dt && !this.loose) for (const a of this.arms) { a.p.copy(this.p[a.i]); a.q.copy(this.q[a.i]); a.dt = dt; }
    for (let i = 0; i < this.n; i++) { const o = this.three[i]; o.quaternion.copy(this.lq[i]); o.position.copy(this.lp[i]); const k = this.sc[i], ky = k * this.sy[i]; if (o.scale.x !== k || o.scale.y !== ky) o.scale.set(k, ky, k); }
    this.steps = W > .5 ? this.steps : 0;
  }
  toWorld(v) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = this.scale, x = v.x * k, z = v.z * k; v.set(x * c + z * s + this.wpos.x, v.y * k + this.wpos.y, -x * s + z * c + this.wpos.z); return v; }
  dirIn(v) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = v.x, z = v.z; v.set(x * c - z * s, v.y, x * s + z * c); return v; }
  point(bone, off, out = new V3()) { const i = this.id[bone]; out.set(...(off || [0, 0, 0])).applyQuaternion(this.q[i]).add(this.p[i]); return this.toWorld(out); }
  _shift(dx, dz) { for (const s of this.springs) for (const b of s.b) if (b.p) { b.p.x += dx; b.p.z += dz; b.o.x += dx; b.o.z += dz; } }
  _spring(b, dt) {
    const i = b.i, s = b.s, base = this.toWorld(_s1.copy(this.p[i])), rest = this.toWorld(_s2.copy(b.tip).applyQuaternion(this.q[i]).add(this.p[i])), len = b.len * this.scale;
    if (!b.p) { b.p = rest.clone(); b.o = base.clone(); }
    if (dt > 0) {
      const h = dt / 2, dg = 1 - (s.drag ?? .4), ux = clamp((base.x - b.o.x) / dt, -20, 20) * dg, uy = clamp((base.y - b.o.y) / dt, -20, 20) * dg, uz = clamp((base.z - b.o.z) / dt, -20, 20) * dg; b.o.copy(base);
      for (let n = 0; n < 2; n++) {
        const ox = b.p.x, oy = b.p.y, oz = b.p.z, k = s.k || 90, c = s.c || 9; // damping is measured against the moving body; drag is what the air keeps
        b.v.x += ((rest.x - b.p.x) * k - (b.v.x - ux) * c) * h; b.v.y += ((rest.y - b.p.y) * k - (b.v.y - uy) * c - (s.g || 0)) * h; b.v.z += ((rest.z - b.p.z) * k - (b.v.z - uz) * c) * h;
        b.p.addScaledVector(b.v, h); _s3.copy(b.p).sub(base); const l = _s3.length() || 1; b.p.copy(base).addScaledVector(_s3, len / l); if (s.floor && b.p.y < s.floor) b.p.y = s.floor;
        b.v.set((b.p.x - ox) / h, (b.p.y - oy) / h, (b.p.z - oz) / h); const vl = b.v.length(); if (vl > 22) b.v.multiplyScalar(22 / vl);
      }
    }
    const r = this.dirIn(rest.sub(base)).normalize(), d = this.dirIn(_s3.copy(b.p).sub(base)).normalize(), dot = clamp(r.dot(d), -1, 1), ang = Math.acos(dot), mx = (s.max || 70) * D;
    _q.setFromUnitVectors(r, d); if (ang > mx) { _q2.identity(); _q.slerp(_q2, 1 - mx / ang); }
    if (s.lim) { /* one-sided cloth: never swing into the body */ const f = s.lim; _s3.copy(b.tip).normalize(); }
    this.setQ(i, _q.multiply(this.q[i]).clone());
  }
}
const _tmp = [0, 0, 0], _pl = new V3(), _t = new V3(), _s1 = new V3(), _s2 = new V3(), _s3 = new V3();

// ---------- shared hero shader: soft two-tone light, rim, tint; no textures, no shadow maps
export const SUN = new V3(-.55, 1, .42).normalize();
const VS = `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN,vC,vP; varying float vG;
void main(){
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #ifdef USE_INSTANCING
  transformed=(instanceMatrix*vec4(transformed,1.)).xyz; objectNormal=mat3(instanceMatrix)*objectNormal;
  #endif
  vec4 w=modelMatrix*vec4(transformed,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*objectNormal); vC=color.rgb; vG=color.a;
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = `
precision mediump float; varying vec3 vN,vC,vP; varying float vG; uniform vec3 uSun,uTint,uRim; uniform float uFlash,uAlpha,uShade,uTintK,uGlow;
void main(){ if(uAlpha<.995){ vec2 q=floor(mod(gl_FragCoord.xy,4.)); float b=mod(q.x*2.+q.y*3.+floor(q.y*.5)*q.x*5.,16.)/16.; b=fract(q.x*.5+q.y*.25+fract(q.x*.5)*q.y*.375+.03125); if(b>=uAlpha) discard; } vec3 n=normalize(vN),v=normalize(cameraPosition-vP); float gl=vG<.02||vG>.06?vG:0.,mt=vG-gl>0.?1.:0.; /* a trace of glow means metal */ float d=dot(n,uSun); float l=smoothstep(-.18,.62,d)*uShade; float up=n.y*.5+.5;
  vec3 c=vC*(mix(vec3(.50,.50,.70),vec3(.62,.70,.86),up)+vec3(.60,.48,.30)*l); float r=pow(1.-max(dot(n,v),0.),3.);
  c+=uRim*r*(.35+.65*up)*.42; if(mt>.5){ vec3 q=reflect(-v,n); float e=smoothstep(-.35,.75,q.y),sp=pow(max(dot(q,uSun),0.),18.); c=mix(c,vC*(.70+.62*e)+vec3(.10,.07,.02)*e,.55)+vec3(1.,.90,.62)*sp*.62; } c=mix(c,vC*(1.12+uGlow),gl); c=mix(c,uTint*(.55+.55*l+.2*up),uTintK); c=mix(c,vec3(1.),uFlash); gl_FragColor=vec4(c,1.); }`;
export function heroMaterial() {
  return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, vertexColors: true, uniforms: { uSun: { value: SUN }, uTint: { value: new THREE.Color(.6, .85, 1) }, uRim: { value: new THREE.Color(1, .95, .85) }, uFlash: { value: 0 }, uAlpha: { value: 1 }, uShade: { value: 1 }, uTintK: { value: 0 }, uGlow: { value: 0 } } });
}
// flat shadow: the same skinned mesh squashed onto the ground along the sun, drawn once per pixel with the stencil
export function shadowMaterial() {
  const m = new THREE.ShaderMaterial({
    vertexShader: `
#include <common>
#include <skinning_pars_vertex>
uniform vec3 uSun; void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w=modelMatrix*vec4(transformed,1.); w.xz-=uSun.xz/uSun.y*max(w.y,0.); w.y=.03; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: 'precision mediump float; uniform float uA; void main(){ gl_FragColor=vec4(.10,.09,.26,uA); }', transparent: true, depthWrite: false,
    uniforms: { uSun: { value: SUN }, uA: { value: .36 } }, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp
  });
  return m;
}
export function buildSkinned(spec, anim) {
  const geo = spec.geo || (spec.geo = spec.model().geometry(spec.geoOpts || {}));
  const mesh = new THREE.SkinnedMesh(geo, heroMaterial()); const root = new THREE.Group(); root.add(mesh); mesh.add(anim.three[0]);
  const inv = anim.bind.map(b => new Matrix4().makeTranslation(-b.x, -b.y, -b.z)), sk = new THREE.Skeleton(anim.three, inv);
  mesh.bind(sk, new Matrix4()); mesh.frustumCulled = false;
  const sh = new THREE.SkinnedMesh(geo, shadowMaterial()); sh.bind(sk, new Matrix4()); sh.frustumCulled = false; sh.renderOrder = 2; root.add(sh); mesh.renderOrder = 5;
  return { root, mesh, shadow: sh, mat: mesh.material, spark: spec.spark ? addSpark(anim, mesh.material, spec.spark) : null };
}
