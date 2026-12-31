// Low-poly modelling kit: lofts, lathes, chamfered boxes, extrusions.
// Every vertex carries its bone weights, every face its colour and softness.
import * as THREE from 'three';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
export const hex = h => typeof h === 'number' ? [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255] : h;
export const mixc = (a, b, t) => { a = hex(a); b = hex(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const dim = (c, k) => { c = hex(c); return [c[0] * k, c[1] * k, c[2] * k]; };

export class Model {
  // bones: [name, parentName|null, [x,y,z]] in bind pose (model space, facing +Z, left is +X)
  constructor(bones = [['root', null, [0, 0, 0]]]) {
    this.bones = bones; this.bi = {}; bones.forEach((b, i) => this.bi[b[0]] = i);
    this.p = []; this.w = []; this.f = [];
    this.M = [new THREE.Matrix4()]; this.col = [1, 1, 1]; this.glow = 0; this.soft = .55; this.skin = bones[0][0]; this.gid = 0; this.S = 'L';
  }
  get m() { return this.M[this.M.length - 1]; }
  // place children with position / rotation (degrees, YXZ) / scale
  at(pos, rot, scl, fn) {
    const e = rot || [0, 0, 0], r = Math.PI / 180, s = scl === undefined || scl === null ? [1, 1, 1] : typeof scl === 'number' ? [scl, scl, scl] : scl;
    const t = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0] * r, e[1] * r, e[2] * r, 'YXZ')), new THREE.Vector3(...s));
    this.M.push(this.m.clone().multiply(t)); fn(this); this.M.pop(); return this;
  }
  mirror(fn) {
    this.S = 'L'; this.sx = 1; fn(1, 'L');
    this.M.push(this.m.clone().multiply(new THREE.Matrix4().makeScale(-1, 1, 1))); this.S = 'R'; this.sx = -1; fn(-1, 'R'); this.M.pop(); this.S = 'L'; return this;
  }
  paint(c, o = {}) { this.col = hex(c); this.glow = o.glow || 0; if (o.soft !== undefined) this.soft = o.soft; return this; }
  on(bone) { this.skin = bone; return this; }
  _wt(w) {
    if (typeof w === 'string') w = { [w]: 1 };
    const o = []; let s = 0;
    for (const k in w) { const n = k.endsWith('_') ? k.slice(0, -1) + this.S : k; if (this.bi[n] === undefined) throw Error('no bone ' + n); if (w[k] > 0) { o.push([this.bi[n], w[k]]); s += w[k]; } }
    o.sort((a, b) => b[1] - a[1]); return o.slice(0, 4).map(x => [x[0], x[1] / s]);
  }
  vert(x, y, z, w) { _v.set(x, y, z).applyMatrix4(this.m); this.p.push([_v.x, _v.y, _v.z]); this.w.push(this._wt(typeof w === 'function' ? w([_v.x, _v.y, _v.z]) : w || this.skin)); return this.p.length - 1; }
  tri(a, b, c, o = {}) {
    if (this.m.determinant() < 0) { const t = b; b = c; c = t; }
    const P = this.p, A = P[a], B = P[b], C = P[c];
    _u.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); _w.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]); _u.cross(_w);
    if (_u.lengthSq() < 1e-14) return;
    this.f.push({ a, b, c, n: _u.clone().normalize(), col: o.col ? hex(o.col) : this.col, glow: o.glow ?? this.glow, soft: o.soft ?? this.soft, g: this.gid });
  }
  quad(a, b, c, d, o) { this.tri(a, b, c, o); this.tri(a, c, d, o); }

  // rings: [{p, r|[rx,rz], w, col, sq, rot(deg)}], cross-section n-gon; colf(ring,seg)->colour
  loft(rings, o = {}) {
    this.gid++;
    const n = o.n || 8, ph = o.ph ?? 0, ids = [], R = rings.length, shape = o.shape;
    const P = rings.map(r => new THREE.Vector3(...r.p));
    let ref = o.ref ? new THREE.Vector3(...o.ref) : null, prevF = null;
    for (let i = 0; i < R; i++) {
      const r = rings[i];
      let t = r.dir ? new THREE.Vector3(...r.dir) : new THREE.Vector3().subVectors(P[Math.min(R - 1, i + 1)], P[Math.max(0, i - 1)]);
      if (t.lengthSq() < 1e-10) t.set(0, 1, 0); t.normalize();
      let f = prevF && !ref ? prevF.clone() : ref ? ref.clone() : Math.abs(t.z) > .85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
      f.addScaledVector(t, -f.dot(t)).normalize(); prevF = f;
      const x = new THREE.Vector3().crossVectors(t, f);
      if (r.rot) { const q = new THREE.Quaternion().setFromAxisAngle(t, r.rot * Math.PI / 180); x.applyQuaternion(q); f = f.clone().applyQuaternion(q); }
      const rr = r.r === undefined ? [1, 1] : typeof r.r === 'number' ? [r.r, r.r] : r.r, sq = r.sq ?? o.sq ?? 2, row = [];
      const cnt = shape ? shape.length : n;
      for (let k = 0; k < cnt; k++) {
        let cx, cz;
        if (shape) { cx = shape[k][0]; cz = shape[k][1]; }
        else {
          const a = (k + ph) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / sq;
          cx = Math.sign(c) * Math.pow(Math.abs(c), e); cz = Math.sign(s) * Math.pow(Math.abs(s), e);
          if (r.back !== undefined && cz < 0) cz *= r.back;
          if (r.front !== undefined && cz > 0) cz *= r.front;
        }
        row.push(this.vert(P[i].x + x.x * cx * rr[0] + f.x * cz * rr[1], P[i].y + x.y * cx * rr[0] + f.y * cz * rr[1], P[i].z + x.z * cx * rr[0] + f.z * cz * rr[1], r.w || o.w));
      }
      ids.push(row);
    }
    const cnt = ids[0].length;
    for (let i = 0; i < R - 1; i++) for (let k = 0; k < cnt; k++) {
      const k2 = (k + 1) % cnt, v0 = ids[i][k], v1 = ids[i][k2], v2 = ids[i + 1][k2], v3 = ids[i + 1][k];
      const col = o.colf ? o.colf(i, k, cnt) : rings[i].col, fo = { col: col || undefined, glow: rings[i].glow, soft: rings[i].soft };
      if ((i + k) % 2 && !o.straight) { this.tri(v0, v3, v1, fo); this.tri(v1, v3, v2, fo); } else { this.tri(v0, v3, v2, fo); this.tri(v0, v2, v1, fo); }
    }
    const cap = (end) => {
      const c = o.cap ?? [0, 0], h = Array.isArray(c) ? c[end] : c; if (h === null || h === false) return;
      const i = end ? R - 1 : 0, row = ids[i]; if (rings[i].r === 0) return;
      const j = end ? R - 2 : 1, t = P[i].clone().sub(P[j]).normalize().multiplyScalar(h);
      const ce = this.vert(P[i].x + t.x, P[i].y + t.y, P[i].z + t.z, rings[i].w || o.w), fo = { col: rings[i].cap || (end ? rings[Math.max(0, i - 1)].col : rings[i].col) };
      for (let k = 0; k < cnt; k++) { const k2 = (k + 1) % cnt; end ? this.tri(ce, row[k2], row[k], fo) : this.tri(ce, row[k], row[k2], fo); }
    };
    cap(0); cap(1); return ids;
  }
  // [[r,y,col?],...] revolved about local Y
  lathe(prof, o = {}) {
    this.gid++; const n = o.n || 12, ids = [], ph = o.ph ?? 0;
    for (const q of prof) { const row = []; for (let k = 0; k < n; k++) { const a = (k + ph) / n * Math.PI * 2, wob = o.wob ? o.wob(k, q) : 1; row.push(this.vert(Math.cos(a) * q[0] * wob, q[1] + (o.dy ? o.dy(k, q) : 0), Math.sin(a) * q[0] * wob, o.w)); } ids.push(row); }
    for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n, fo = { col: o.colf ? o.colf(i, k) : prof[i][2], glow: prof[i][3] };
      this.tri(ids[i][k], ids[i + 1][k], ids[i + 1][k2], fo); this.tri(ids[i][k], ids[i + 1][k2], ids[i][k2], fo);
    }
    return ids;
  }
  // chamfered box centred at c, optional top taper
  box(c, s, o = {}) {
    this.gid++; const b = Math.min(o.b ?? Math.min(...s) * .18, Math.min(...s) * .49), h = s.map(v => v / 2), tp = o.taper || [1, 1], ids = {};
    for (const X of [-1, 1]) for (const Y of [-1, 1]) for (const Z of [-1, 1]) for (let ax = 0; ax < 3; ax++) {
      const q = [X * h[0], Y * h[1], Z * h[2]]; for (let k = 0; k < 3; k++) if (k !== ax) q[k] -= Math.sign(q[k]) * b;
      if (Y > 0) { q[0] *= tp[0]; q[2] *= tp[1]; }
      ids[X + ',' + Y + ',' + Z + ',' + ax] = this.vert(c[0] + q[0], c[1] + q[1], c[2] + q[2], o.w);
    }
    const I = (x, y, z, a) => ids[x + ',' + y + ',' + z + ',' + a];
    const face = (list, nx, ny, nz, col) => { // orient outward
      const A = this.p[list[0]], B = this.p[list[1]], C = this.p[list[2]];
      _u.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]).cross(_w.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]));
      _v.set(nx, ny, nz).transformDirection(this.m); let l = list; const flip = this.m.determinant() < 0;
      if ((_u.dot(_v) < 0) !== flip) l = [...list].reverse();
      for (let i = 1; i < l.length - 1; i++) this.tri(l[0], l[i], l[i + 1], { col });
    };
    for (const s1 of [-1, 1]) {
      face([I(s1, -1, -1, 0), I(s1, 1, -1, 0), I(s1, 1, 1, 0), I(s1, -1, 1, 0)], s1, 0, 0);
      face([I(-1, s1, -1, 1), I(1, s1, -1, 1), I(1, s1, 1, 1), I(-1, s1, 1, 1)], 0, s1, 0, s1 > 0 ? o.top : undefined);
      face([I(-1, -1, s1, 2), I(1, -1, s1, 2), I(1, 1, s1, 2), I(-1, 1, s1, 2)], 0, 0, s1);
      for (const s2 of [-1, 1]) {
        face([I(s1, s2, -1, 0), I(s1, s2, 1, 0), I(s1, s2, 1, 1), I(s1, s2, -1, 1)], s1, s2, 0, o.edge);
        face([I(s1, -1, s2, 0), I(s1, 1, s2, 0), I(s1, 1, s2, 2), I(s1, -1, s2, 2)], s1, 0, s2, o.edge);
        face([I(-1, s1, s2, 1), I(1, s1, s2, 1), I(1, s1, s2, 2), I(-1, s1, s2, 2)], 0, s1, s2, o.edge);
        for (const s3 of [-1, 1]) face([I(s1, s2, s3, 0), I(s1, s2, s3, 1), I(s1, s2, s3, 2)], s1, s2, s3, o.edge);
      }
    }
  }
  // polygon (CCW in XY) with depth along Z; ridge>0 thins the rim for blades
  extrude(pts, d, o = {}) {
    this.gid++; const h = d / 2, k = o.rim ?? 1, F = [], B = [], pt = pts.map(p => new THREE.Vector2(p[0], p[1]));
    if (THREE.ShapeUtils.isClockWise(pt)) pt.reverse();
    const f = THREE.ShapeUtils.triangulateShape(pt, []), rimCol = o.rimCol;
    const inset = o.inset || 0, N = pt.length;
    const ins = pt.map((p, i) => { if (!inset) return p; const a = pt[(i + N - 1) % N], b = pt[(i + 1) % N], e1 = p.clone().sub(a).normalize(), e2 = b.clone().sub(p).normalize(), nn = new THREE.Vector2(-(e1.y + e2.y), e1.x + e2.x).normalize(); return p.clone().addScaledVector(nn, inset); });
    for (let i = 0; i < N; i++) { F.push(this.vert(ins[i].x, ins[i].y, h, o.w)); B.push(this.vert(ins[i].x, ins[i].y, -h, o.w)); }
    for (const t of f) { this.tri(F[t[0]], F[t[1]], F[t[2]]); this.tri(B[t[0]], B[t[2]], B[t[1]]); }
    if (inset) {
      const E = pt.map(p => [this.vert(p.x, p.y, h * k, o.w), this.vert(p.x, p.y, -h * k, o.w)]);
      for (let i = 0; i < N; i++) { const j = (i + 1) % N, fo = { col: rimCol }; this.quad(F[i], E[i][0], E[j][0], F[j], fo); this.quad(E[i][0], E[i][1], E[j][1], E[j][0], fo); this.quad(E[i][1], B[i], B[j], E[j][1], fo); }
    } else for (let i = 0; i < N; i++) { const j = (i + 1) % N; this.quad(F[i], B[i], B[j], F[j], { col: rimCol }); }
  }
  ico(c, r, detail = 1, o = {}) {
    this.gid++; const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position, map = {}, R = typeof r === 'number' ? [r, r, r] : r, id = [];
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = x.toFixed(3) + y.toFixed(3) + z.toFixed(3);
      if (map[k] === undefined) { const j = o.jit ? 1 + (Math.sin(x * 91.7 + y * 47.3 + z * 23.1 + (o.seed || 0)) * .5) * o.jit : 1; map[k] = this.vert(c[0] + x * R[0] * j, c[1] + y * R[1] * j, c[2] + z * R[2] * j, o.w); }
      id.push(map[k]);
    }
    for (let i = 0; i < id.length; i += 3) this.tri(id[i], id[i + 1], id[i + 2], o.colf ? { col: o.colf(a.getX(i) + a.getX(i + 1) + a.getX(i + 2), a.getY(i) + a.getY(i + 1) + a.getY(i + 2), a.getZ(i) + a.getZ(i + 1) + a.getZ(i + 2)) } : undefined);
  }
  // simple round tube through points
  tube(pts, r, o = {}) { return this.loft(pts.map((p, i) => ({ p, r: Array.isArray(r) ? r[i] : r, w: o.ws ? o.ws[i] : o.w, col: o.cols && o.cols[i] })), { n: 6, ...o }); }

  // voxel ambient occlusion -> soft dark creases, computed once at load
  _ao(P, N, size) {
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of this.p) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const cs = size, D = lo.map((l, k) => Math.ceil((hi[k] - l) / cs) + 3), vox = new Uint8Array(D[0] * D[1] * D[2]);
    const ix = (x, y, z) => { const a = Math.floor((x - lo[0]) / cs) + 1, b = Math.floor((y - lo[1]) / cs) + 1, c = Math.floor((z - lo[2]) / cs) + 1; return a < 0 || b < 0 || c < 0 || a >= D[0] || b >= D[1] || c >= D[2] ? -1 : a + D[0] * (b + D[1] * c); };
    for (const f of this.f) {
      const A = this.p[f.a], B = this.p[f.b], C = this.p[f.c], l = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2])), s = Math.min(40, Math.ceil(l / cs * 1.6));
      for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const u = i / s, v = j / s, q = ix(A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v, A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v); if (q >= 0) vox[q] = 1; }
    }
    const dirs = []; for (let i = 0; i < 26; i++) { const y = 1 - (i + .5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    const out = new Float32Array(P.length / 3);
    for (let i = 0; i < out.length; i++) {
      const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], px = P[i * 3] + nx * cs * 1.3, py = P[i * 3 + 1] + ny * cs * 1.3, pz = P[i * 3 + 2] + nz * cs * 1.3; let occ = 0, tot = 0;
      for (const d of dirs) { const dn = d[0] * nx + d[1] * ny + d[2] * nz; if (dn < .12) continue; tot += dn; for (let s = 1; s <= 5; s++) { const q = ix(px + d[0] * cs * s * 1.1, py + d[1] * cs * s * 1.1, pz + d[2] * cs * s * 1.1); if (q >= 0 && vox[q]) { occ += dn * (1 - (s - 1) / 6); break; } } }
      out[i] = 1 - occ / (tot || 1);
    }
    return out;
  }
  geometry(o = {}) {
    const key = (i, g) => g + '|' + this.p[i].map(v => Math.round(v * 2000)).join(','), acc = new Map();
    for (const f of this.f) for (const i of [f.a, f.b, f.c]) { const k = key(i, f.g); let l = acc.get(k); if (!l) acc.set(k, l = []); l.push(f.n); }
    const cr = Math.cos((o.crease ?? 62) * Math.PI / 180), n = this.f.length * 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 4), J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
    let q = 0;
    for (const f of this.f) for (const i of [f.a, f.b, f.c]) {
      _v.set(0, 0, 0); for (const m of acc.get(key(i, f.g))) if (m.dot(f.n) > cr) _v.add(m); _v.normalize().lerp(f.n, 1 - f.soft).normalize();
      P.set(this.p[i], q * 3); N.set([_v.x, _v.y, _v.z], q * 3); C.set([...f.col, f.glow], q * 4);
      this.w[i].forEach((x, k) => { J[q * 4 + k] = x[0]; W[q * 4 + k] = x[1]; }); q++;
    }
    if (o.ao !== 0) { const ao = this._ao(P, N, o.voxel || .055), k = o.ao ?? .75, t = o.aoTint || [.42, .32, .5]; for (let i = 0; i < n; i++) if (C[i * 4 + 3] < .3) { const a = Math.max(0, Math.min(1, 1 - (1 - ao[i]) * k * 1.25)); for (let j = 0; j < 3; j++) C[i * 4 + j] *= t[j] + (1 - t[j]) * a; } }
    if (o.grad) { const [y0, y1, a, b] = o.grad; for (let i = 0; i < n; i++) if (C[i * 4 + 3] < .3) { const u = Math.max(0, Math.min(1, (P[i * 3 + 1] - y0) / (y1 - y0))); for (let j = 0; j < 3; j++) C[i * 4 + j] = Math.min(1, C[i * 4 + j] * (a[j] + (b[j] - a[j]) * u)); } } // painted light: darker and cooler at the feet, lighter at the top
    // merge identical corners so the GPU does less work
    const map = new Map(), idx = [], keep = [];
    for (let i = 0; i < n; i++) { const k = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]].map(v => Math.round(v * 5000)).join() + '/' + [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]].map(v => Math.round(v * 200)).join() + '/' + [0, 1, 2, 3].map(j => Math.round(C[i * 4 + j] * 255)).join() + '/' + J[i * 4]; let j = map.get(k); if (j === undefined) { j = keep.length; map.set(k, j); keep.push(i); } idx.push(j); }
    const pick = (A, s, T) => { const r = new T(keep.length * s); keep.forEach((i, j) => { for (let k = 0; k < s; k++) r[j * s + k] = A[i * s + k]; }); return r; };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pick(P, 3, Float32Array), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(pick(N, 3, Float32Array), 3));
    const c8 = new Uint8Array(keep.length * 4); const cc = pick(C, 4, Float32Array); for (let i = 0; i < c8.length; i++) c8[i] = Math.max(0, Math.min(255, Math.round(cc[i] * 255)));
    g.setAttribute('color', new THREE.BufferAttribute(c8, 4, true));
    if (this.bones.length > 1) { g.setAttribute('skinIndex', new THREE.BufferAttribute(pick(J, 4, Uint16Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(pick(W, 4, Float32Array), 4)); }
    g.setIndex(idx); g.computeBoundingSphere(); return g;
  }
}
