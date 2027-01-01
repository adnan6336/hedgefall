// A weapon that leaves the hand. It keeps the speed of the blow, tumbles, bounces and lies down flat. It is thought of as a stick
// with two ends that fall on their own but stay the same distance apart; its flat side then turns to the ground.
import { Vector3 as V3, Quaternion, Matrix4 } from 'three';
const FALL = 13, _a = new V3(), _b = new V3(), _u = new V3(), _w = new V3(), _m = new Matrix4(), _n = new Matrix4(), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** The three axes of a cloud of points, the longest first and the thinnest last. */
function axes(P) {
  const c = new V3(); for (const p of P) c.add(p); c.divideScalar(P.length); const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (const p of P) { const d = [p.x - c.x, p.y - c.y, p.z - c.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += d[i] * d[j]; }
  for (let n = 0; n < 24; n++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) { if (Math.abs(A[p][q]) < 1e-12) continue; const t = .5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), s = Math.sin(t), k = Math.cos(t); for (let i = 0; i < 3; i++) { const x = A[i][p], y = A[i][q]; A[i][p] = k * x - s * y; A[i][q] = s * x + k * y; } for (let i = 0; i < 3; i++) { const x = A[p][i], y = A[q][i]; A[p][i] = k * x - s * y; A[q][i] = s * x + k * y; } for (let i = 0; i < 3; i++) { const x = E[i][p], y = E[i][q]; E[i][p] = k * x - s * y; E[i][q] = s * x + k * y; } }
  const o = [0, 1, 2].sort((i, j) => A[j][j] - A[i][i]).map(i => new V3(E[0][i], E[1][i], E[2][i])); return { c, long: o[0], thin: o[2] };
}
/** What can come loose from this hero, measured once from his own shape. */
export function parts(spec) {
  if (spec.parts) return spec.parts; const B = spec.bones.map(b => b[0]), g = spec.geo, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight; return spec.parts = ['wpn', 'wpnL'].filter(n => B.includes(n)).map(n => {
    const at = new V3(...spec.bones[B.indexOf(n)][2]), under = i => { while (i >= 0) { if (B[i] === n) return true; const p = spec.bones[i][1]; i = p === null ? -1 : B.indexOf(p); } return false; }, mine = B.map((_, i) => under(i)), L = []; for (let i = 0; i < P.count; i++) if (W.getX(i) > .5 && mine[J.getX(i)]) L.push(new V3().fromBufferAttribute(P, i).sub(at)); if (!L.length) return null;
    const { c, long, thin } = axes(L), T = L.map(p => _a.copy(p).sub(c).dot(long)), lo = Math.min(...T), hi = Math.max(...T), len = hi - lo, high = (a, b) => L.reduce((m, p, i) => T[i] >= a && T[i] <= b ? Math.max(m, Math.abs(_a.copy(p).sub(c).dot(thin))) : m, .012);
    return { n, len, thin, long, a: c.clone().addScaledVector(long, lo), b: c.clone().addScaledVector(long, hi), ra: high(lo, lo + len * .4), rb: high(hi - len * .4, hi), back: _m.makeBasis(long, _w.crossVectors(thin, long).clone(), thin).clone().transpose() };
  }).filter(Boolean);
}
export class Loose {
  /** p, q: where the weapon is now; p0, q0: where it was dt ago; side: 1 left hand, -1 right hand. */
  constructor(part, p, q, p0, q0, dt, side) {
    this.part = part; this.p = p.clone(); this.q = q.clone(); this.still = 0; const go = (e, k) => { const now = _a.copy(e).applyQuaternion(q).add(p).clone(), v = dt > 0 ? _b.copy(e).applyQuaternion(q0).add(p0).sub(now).divideScalar(-dt).clampLength(0, 4).clone() : new V3(); v.y = clamp(v.y * .5, -1, 1.5) + 1.5 + k * .9; v.x += side * (.7 + Math.random() * .7); v.z += .35 + (Math.random() - .5) * .9; return { x: now, v }; };
    this.A = go(part.a, Math.random() - .5); this.B = go(part.b, Math.random() - .3); this.up = part.thin.clone().applyQuaternion(q);
  }
  step(dt) {
    const S = this.part; if (this.still < .25) for (let n = Math.ceil(dt / .009), h = dt / n; n > 0; n--) {
      let calm = true; for (const [e, r] of [[this.A, S.ra], [this.B, S.rb]]) { e.v.y -= FALL * h; e.x.addScaledVector(e.v, h); if (e.x.y < r) { e.x.y = r; e.v.y = e.v.y < -.9 ? e.v.y * -.30 : 0; const k = Math.exp(-11 * h); e.v.x *= k; e.v.z *= k; } if (e.x.y > r + .004 || Math.hypot(e.v.x, e.v.z) > .07) calm = false; }
      const d = _a.copy(this.B.x).sub(this.A.x), l = d.length() || 1, k = (l - S.len) / l / 2; d.multiplyScalar(k); this.A.x.add(d); this.B.x.sub(d); this.A.v.addScaledVector(d, .9 / h); this.B.v.addScaledVector(d, -.9 / h); this.A.v.clampLength(0, 9); this.B.v.clampLength(0, 9); this.still = calm ? this.still + h : 0;
      const dir = _a.copy(this.B.x).sub(this.A.x).normalize(), low = Math.min(this.A.x.y - S.ra, this.B.x.y - S.rb) < .25; _u.set(0, this.up.y >= 0 ? 1 : -1, 0); this.up.lerp(_u, 1 - Math.exp(-(low ? 13 : 2.5) * h)); this.up.addScaledVector(dir, -this.up.dot(dir)); if (this.up.lengthSq() < 1e-6) this.up.set(dir.y, dir.z, dir.x).addScaledVector(dir, -(dir.y * dir.x + dir.z * dir.y + dir.x * dir.z)); this.up.normalize();
      _n.makeBasis(dir, _w.crossVectors(this.up, dir), this.up).multiply(S.back); this.q.setFromRotationMatrix(_n); this.p.copy(this.A.x).sub(_b.copy(S.a).applyQuaternion(this.q));
    }
  }
}
