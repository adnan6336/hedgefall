// Everything that never moves: hedges, paving, water, trees. Light and shadow are worked out once
// here and stored in the colours, so drawing the garden costs almost nothing per frame.
import * as THREE from 'three';
import { Model, hex, mixc, dim } from './mesh.js';
import { SUN } from './rig.js';
import * as M from './map.js';

const { N, CELL, HALF, HEDGE_H } = M;
export const PAL = { hedge: 0x4fb277, hedgeTop: 0x74cc7f, hedgeDark: 0x34906d, sand: 0xe7c58d, path: [0xf7e2b8, 0xf2d9a9, 0xfae9c8, 0xeed09c], plaza: [0xfdeed6, 0xf6dcc0, 0xffe6cf, 0xf3d3b4], lawn: [0x9bd97c, 0x8dd077, 0xa9e088], stone: 0xe4dbe0, stone2: 0xc9bfd0, wood: 0x9a6241, wood2: 0x7a4a35, gold: 0xf5bd45, water: 0x45cbdc, far: 0xa6e3cf, sky: 0xbfeef0 };
const rnd = (x, z = 0, k = 0) => { const v = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
const wallAt = (r, c) => { const ch = M.at(r, c); return ch === '#' || ch === 'L'; };
const edge = (r, c) => r <= 0 || c <= 0 || r >= N - 1 || c >= N - 1;
const topH = (r, c) => edge(r, c) ? 1.95 : HEDGE_H;

// how tall is the garden at this point? used for sun rays
let bare = false; // true while lighting the hero-select stage, where the front hedges are taken away
export function heightAt(x, z) {
  const r = M.row(z), c = M.col(x); if (r < 0 || c < 0 || r >= N || c >= N || bare && r > 14) return 0; const ch = M.grid[r][c], d = Math.hypot(x - M.cx(c), z - M.cz(r));
  if (ch === '#' || ch === 'L') return topH(r, c); if (ch === 'S') return d < .55 ? 2.1 : 0; if (ch === 'T') return d < .8 ? 2.3 - d * 1.1 : 0; if (ch === 'O') return d < .45 ? 2.7 : d < 1.2 ? .55 : 0; if (ch === 'W') return d < .85 ? (d < .7 ? 1.9 : .7) : 0; return 0;
}
const sx = SUN.x / SUN.y, sz = SUN.z / SUN.y;
const lit = (x, y, z) => { for (let h = .16; h < 2.6 - y; h += .16) if (heightAt(x + sx * h, z + sz * h) > y + h) return 0; return 1; };
const ss = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

// same light as the heroes get, baked into vertex colours
function bake(geo, o = {}) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), g = c.getW(i); if (g > .5) continue;
    const l = ss(-.18, .62, nx * SUN.x + ny * SUN.y + nz * SUN.z) * (o.noShadow ? 1 : lit(x + nx * .22, y + .04, z + nz * .22) ? 1 : .22), up = ny * .5 + .5, ao = o.ao === 0 ? 1 : .70 + .30 * ss(-.05, .75, y);
    const k = [(.50 + .12 * up + .60 * l), (.50 + .20 * up + .48 * l), (.70 + .16 * up + .30 * l)], w = [ao, ao * .5 + .5 * ao, Math.min(1, ao + .08)];
    c.setXYZ(i, Math.min(1, c.getX(i) * k[0] * w[0]), Math.min(1, c.getY(i) * k[1] * w[1]), Math.min(1, c.getZ(i) * k[2] * w[2]));
  }
  geo.deleteAttribute('normal'); return geo;
}
const FOG = 'uniform vec3 uFog; uniform vec4 uFogP; vec3 fog(vec3 c, vec3 p){ float d=length(p.xz-uFogP.xy); return mix(c,uFog,smoothstep(uFogP.z,uFogP.w,d)); }';
export const fogU = { uFog: { value: new THREE.Color(PAL.far) }, uFogP: { value: new THREE.Vector4(0, 0, 27, 52) } };
export const time = { value: 0 }, walkers = { value: Array.from({ length: 5 }, () => new THREE.Vector3(999, 999, 0)) };

export function worldMaterial() {
  return new THREE.ShaderMaterial({ vertexColors: true, uniforms: { ...fogU }, vertexShader: 'varying vec3 vC,vP; void main(){ vC=color.rgb; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'precision mediump float; varying vec3 vC,vP; ' + FOG + ' void main(){ gl_FragColor=vec4(fog(vC,vP),1.); }' });
}
function groundMaterial(lm) {
  return new THREE.ShaderMaterial({ vertexColors: true, uniforms: { ...fogU, uL: { value: lm } }, vertexShader: `varying vec3 vC,vP; varying vec2 vU; void main(){ vC=color.rgb; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vU=w.xz/${(HALF * 2 + 8).toFixed(1)}+.5; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: 'precision mediump float; varying vec3 vC,vP; varying vec2 vU; uniform sampler2D uL; ' + FOG + ' void main(){ vec4 l=texture2D(uL,vU); vec3 c=vC*mix(vec3(.56,.61,.82),vec3(1.03,1.01,.97),l.r)*mix(vec3(.74,.76,.86),vec3(1.),l.g); gl_FragColor=vec4(fog(c,vP),1.); }' });
}
export function lightmap(stage) {
  bare = !!stage;
  const S = 512, W = HALF * 2 + 8, a = new Float32Array(S * S), b = new Float32Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = ((i + .5) / S - .5) * W, z = ((j + .5) / S - .5) * W; const h = heightAt(x, z); a[j * S + i] = h > .4 ? 0 : lit(x, 0, z); b[j * S + i] = h > .4 ? 0 : 1; }
  // little things that stand on the ground get a small painted shadow as well
  const spot = (x, z, r, k) => { const X = (x / W + .5) * S, Z = (z / W + .5) * S, R = r / W * S; for (let j = Math.floor(Z - R); j <= Z + R; j++) for (let i = Math.floor(X - R); i <= X + R; i++) if (i >= 0 && j >= 0 && i < S && j < S && Math.hypot(i + .5 - X, j + .5 - Z) < R) a[j * S + i] = Math.min(a[j * S + i], k); };
  if (!stage) for (const c of M.spots.C) for (const q of [0, .2, .4]) spot(c.x - sx * q, c.z - sz * q, .6, .1); for (const c of M.spots.g) spot(c.x, c.z, 1.1, .55);
  const blur = (v, r, n) => { const t = new Float32Array(S * S); for (let q = 0; q < n; q++) { for (let j = 0; j < S; j++) { let s = 0; for (let i = -r; i <= r; i++) s += v[j * S + Math.max(0, Math.min(S - 1, i))]; for (let i = 0; i < S; i++) { t[j * S + i] = s / (2 * r + 1); s += v[j * S + Math.min(S - 1, i + r + 1)] - v[j * S + Math.max(0, i - r)]; } } for (let i = 0; i < S; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[Math.max(0, Math.min(S - 1, j)) * S + i]; for (let j = 0; j < S; j++) { v[j * S + i] = s / (2 * r + 1); s += t[Math.min(S - 1, j + r + 1) * S + i] - t[Math.max(0, j - r) * S + i]; } } } };
  blur(a, 1, 1); blur(b, 4, 2); const d = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = Math.min(1, b[i] * 1.25) * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; bare = false;
  t.shade = (x, z) => { const i = Math.floor((x / W + .5) * S), j = Math.floor((z / W + .5) * S); return i < 0 || j < 0 || i >= S || j >= S ? 1 : a[j * S + i]; }; return t;
}

function hedgeCell(m, r, c) {
  const X = M.cx(c), Z = M.cz(r), H = topH(r, c), W = (a, b) => wallAt(r + b, c + a) && topH(r + b, c + a) >= H, J = (x, y, z, k = .075) => [x + (rnd(x * 3.1, z * 2.7, y * 5.3) - .5) * k * 2, y + (rnd(x * 1.7, z * 4.1, y * 2.9 + 3) - .5) * k * 1.6, z + (rnd(x * 2.3, z * 3.7, y * 4.7 + 7) - .5) * k * 2];
  m.gid++; const top = [], IN = .2; // 3x3 lid, pulled in where a side is open
  for (let j = 0; j < 3; j++) { top.push([]); for (let i = 0; i < 3; i++) { let x = X + i - 1, z = Z + j - 1; const oxn = i === 0 && !W(-1, 0), oxp = i === 2 && !W(1, 0), ozn = j === 0 && !W(0, -1), ozp = j === 2 && !W(0, 1); if (oxn) x += IN; if (oxp) x -= IN; if (ozn) z += IN; if (ozp) z -= IN; const q = J(x, H + (i === 1 && j === 1 ? .10 : 0), z); top[j].push(m.vert(...q)); } }
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = rnd(X + i, Z + j, 9), col = mixc(PAL.hedgeTop, k > .5 ? 0x8ddb86 : PAL.hedge, k * .5); (i + j) % 2 ? (m.tri(top[j][i], top[j + 1][i], top[j][i + 1], { col }), m.tri(top[j][i + 1], top[j + 1][i], top[j + 1][i + 1], { col: mixc(col, PAL.hedge, .2) })) : (m.tri(top[j][i], top[j + 1][i], top[j + 1][i + 1], { col }), m.tri(top[j][i], top[j + 1][i + 1], top[j][i + 1], { col: mixc(col, PAL.hedge, .2) })); }
  for (const [dx, dz, T] of [[0, 1, [top[2][0], top[2][1], top[2][2]]], [1, 0, [top[2][2], top[1][2], top[0][2]]], [0, -1, [top[0][2], top[0][1], top[0][0]]], [-1, 0, [top[0][0], top[1][0], top[2][0]]]]) {
    if (W(dx, dz)) continue; const tx = dz, tz = -dx, rows = []; // walk the side left to right as seen from outside
    for (const [y, o] of [[0, .02], [.42 * H, .05], [.86 * H, -.02]]) rows.push([-1, 0, 1].map(k => { const x = X + dx * (1 + o) + tx * k, z = Z + dz * (1 + o) + tz * k; return m.vert(...(y ? J(x, y, z) : [x, 0, z])); })); rows.push(T);
    for (let q = 0; q < 3; q++) for (let k = 0; k < 2; k++) { const v = rnd(X + dx + k * 2, Z + dz * 3, q), col = q === 2 ? mixc(PAL.hedgeTop, PAL.hedge, .35 + v * .3) : mixc(q ? PAL.hedge : PAL.hedgeDark, q ? PAL.hedgeTop : PAL.hedge, v * .45); const a = rows[q][k], b = rows[q][k + 1], e = rows[q + 1][k + 1], f = rows[q + 1][k]; if ((q + k) % 2) { m.tri(a, b, e, { col }); m.tri(a, e, f, { col: mixc(col, PAL.hedgeDark, .12) }); } else { m.tri(a, b, f, { col }); m.tri(b, e, f, { col: mixc(col, PAL.hedgeDark, .12) }); } }
  }
  for (const [i, j] of [[0, 0], [2, 0], [0, 2], [2, 2]]) { const a = i - 1, b = j - 1; if (W(a, 0) && W(0, b) && !W(a, b)) { const cX = X + a, cZ = Z + b, t = top[j][i], p1 = m.vert(...J(cX - a * IN, H, cZ)), p2 = m.vert(...J(cX, H, cZ - b * IN)), lo = m.vert(cX - a * .02, .8 * H, cZ - b * .02), hi = m.vert(cX - a * .05, H - .02, cZ - b * .05); for (const q of [[p1, lo, t], [t, lo, p2], [p1, lo, hi], [hi, lo, p2], [top[1 + b][1], p1, t], [top[1][1 + a], p2, t]]) { m.tri(q[0], q[1], q[2], { col: PAL.hedge }); m.tri(q[0], q[2], q[1], { col: PAL.hedge }); } } }
  const S = m.soft; m.soft = .35; // leafy clumps and blossom
  for (let k = 0; k < 3; k++) { const a = rnd(X, Z, k + 20), b = rnd(X, Z, k + 40), s = .20 + rnd(X, Z, k + 60) * .20; m.paint(mixc(PAL.hedgeTop, PAL.hedge, rnd(X, Z, k + 70))); m.ico([X + (a - .5) * 1.5, H + .02, Z + (b - .5) * 1.5], [s * 1.25, s * .62, s * 1.1], 0, { jit: .3, seed: k }); }
  for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0]]) if (!W(dx, dz) && rnd(X + dx * 5, Z + dz * 7, 3) > .35) { const k = rnd(X * 2 + dx, Z + dz, 8) - .5, s = .2 + .14 * rnd(X, Z + dx, 5); m.paint(mixc(PAL.hedge, PAL.hedgeTop, .5)); m.ico([X + dx * .97 + dz * k * 1.3, .35 + rnd(X, Z, dx + 12) * .7, Z + dz * .97 + dx * k * 1.3], [s, s * .85, s], 0, { jit: .3, seed: k * 9 }); }
  const bl = rnd(Math.floor(X / 7), Math.floor(Z / 7), 5), n = rnd(X, Z, 90) > .45 ? 4 + (rnd(X, Z, 91) * 5 | 0) : 0; if (n) { const col = bl < .4 ? 0xff8fb0 : bl < .7 ? 0xfff4e6 : 0xffc95e; for (let k = 0; k < n; k++) { const s = rnd(X, Z, k + 100), a = rnd(X, Z, k + 120), side = !W(0, 1) && k % 2; flower(m, side ? [X + (s - .5) * 1.7, .5 + a * .85, Z + 1.03] : [X + (s - .5) * 1.6, H + .12, Z + (a - .5) * 1.6], side ? 80 : 10, col, .085 + s * .04); } }
  m.soft = S;
}
function flower(m, p, tilt, col, s) { m.at(p, [tilt, 0, 0], s / .1, () => m.at([0, 0, 0], [0, rnd(p[0], p[2]) * 360, 0], null, () => { m.paint(col, { soft: .1 }); const c = m.vert(0, .03, 0), V = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = i % 2 ? .055 : .125; V.push(m.vert(Math.cos(a) * r, i % 2 ? .015 : .035, Math.sin(a) * r)); } for (let i = 0; i < 10; i++) m.tri(c, V[(i + 1) % 10], V[i]); m.paint(col === 0xffc95e ? 0xf08a3c : 0xffd45c); m.ico([0, .035, 0], .035, 0); })); }

function ground(m, r, c) {
  const ch = M.at(r, c), X = M.cx(c), Z = M.cz(r); if (ch === '~') return; if (ch === '#' && (r < 14 || r > 20)) { m.soft = 0; const v = [[-1.02, -1.02], [-1.02, 1.02], [1.02, 1.02], [1.02, -1.02]].map(([a, b]) => m.vert(X + a, .004, Z + b)); m.quad(v[0], v[1], v[2], v[3], { col: 0x2f7d5e }); return; } const D = Math.hypot(X, Z), plaza = D < 9.2; m.soft = 0;
  const q = (x0, z0, x1, z1, y, col, k = 0) => { const v = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => m.vert(x + (rnd(x, z, 1) - .5) * k, y, z + (rnd(x, z, 2) - .5) * k)); m.quad(v[0], v[1], v[2], v[3], { col }); };
  q(X - 1, Z - 1, X + 1, Z + 1, 0, plaza ? 0xe3c3a0 : PAL.sand); if (ch === 'g') { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) q(X - 1 + i, Z - 1 + j, X + i, Z + j, .012, PAL.lawn[(i + j * 2 + r + c) % 3]); return; }
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => M.isWall(M.at(r + b, c + a)));
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = X - 1 + i, z = Z - 1 + j, k = rnd(x, z, 4), by = near.some(([a, b]) => (a > 0 && i === 1) || (a < 0 && i === 0) || (b > 0 && j === 1) || (b < 0 && j === 0));
    if (!plaza && k < (by ? .42 : .06)) { q(x + .02, z + .02, x + .98, z + .98, .008, PAL.lawn[k * 30 % 3 | 0], .12); if (k < .2) for (let f = 0; f < 3; f++) flower(m, [x + .2 + rnd(x, z, f + 5) * .6, .06, z + .2 + rnd(x, z, f + 9) * .6], 6, [0xfff4e6, 0xff8fb0, 0xffc95e][(r + c) % 3], .075); m.soft = 0; continue; }
    const C = (plaza ? PAL.plaza : PAL.path)[rnd(x, z, 6) * 4 | 0], g = .035; if (rnd(x, z, 7) > .78) { q(x + g, z + g, x + .5 - g / 2, z + 1 - g, .014, C, .07); q(x + .5 + g / 2, z + g, x + 1 - g, z + 1 - g, .014, dim(C, .97), .07); } else q(x + g, z + g, x + 1 - g, z + 1 - g, .014, C, .08);
  }
}

const props = {
  S(m, X, Z) { m.at([X, 0, Z], [0, rnd(X, Z) * 40, 0], null, () => { m.paint(PAL.stone2, { soft: .3 }); m.box([0, .13, 0], [1.25, .26, 1.25], { b: .06 }); m.paint(PAL.stone); m.box([0, .32, 0], [1.02, .14, 1.02], { b: .04 }); m.lathe([[.40, .38], [.41, .5], [.36, 1.0], [.35, 1.55], [.38, 1.7]], { n: 10, wob: (k) => k % 2 ? .93 : 1.03 }); m.paint(PAL.stone2); m.box([0, 1.78, 0], [.95, .17, .95], { b: .05 }); m.paint(PAL.stone); m.box([0, 1.9, 0], [.78, .1, .78], { b: .03 }); m.paint(PAL.gold, { soft: .5 }); m.ico([0, 2.12, 0], .2, 1); m.paint(PAL.hedge, { soft: .3 }); for (let i = 0; i < 9; i++) { const a = i * .75, y = .4 + i * .15; m.ico([Math.cos(a) * .4, y, Math.sin(a) * .4], [.12, .08, .12], 0, { jit: .3, seed: i }); } }); },
  T(m, X, Z) { m.at([X, 0, Z], null, null, () => { m.paint(0xd9805f, { soft: .5 }); m.lathe([[.0, .0], [.48, .0], [.66, .42], [.72, .44], [.72, .55], [.60, .55], [.58, .48], [0, .48]], { n: 10 }); m.paint(PAL.wood2); m.tube([[0, .4, 0], [0, 1.0, 0]], .08, { n: 5 }); let k = 0; for (const [y, s] of [[.98, .62], [1.55, .46], [1.98, .30]]) { m.paint(k++ % 2 ? PAL.hedgeTop : PAL.hedge, { soft: .3 }); m.ico([0, y, 0], [s * 1.12, s * .78, s * 1.12], 1, { jit: .14, seed: k }); } m.paint(0xff8fb0); for (let i = 0; i < 9; i++) flower(m, [Math.cos(i * 2.4) * .55, .95 + (i % 3) * .34, Math.sin(i * 2.4) * (.6 - (i % 3) * .1)], 60, 0xff8fb0, .1); }); },
  O(m, X, Z) { m.at([X, 0, Z], null, null, () => { m.paint(PAL.stone, { soft: .4 }); m.lathe([[1.42, 0, PAL.stone2], [1.42, .10, PAL.stone2], [1.25, .14, PAL.stone], [1.20, .42, PAL.stone], [1.30, .46, PAL.stone], [1.30, .56, PAL.stone], [1.08, .56, PAL.stone2], [1.05, .36]], { n: 12, ph: .5 }); m.paint(0x7fe3ec, { glow: .7, soft: 0 }); m.lathe([[1.06, .43], [0, .43]], { n: 12, ph: .5 }); m.paint(PAL.stone, { soft: .4 }); m.lathe([[.34, .3], [.26, .5], [.17, .75], [.2, 1.05], [.62, 1.22], [.64, 1.32], [.5, 1.32], [.46, 1.26]], { n: 12 }); m.paint(0x7fe3ec, { glow: .7 }); m.lathe([[.5, 1.28], [0, 1.30]], { n: 12 }); m.paint(PAL.stone); m.lathe([[.14, 1.2], [.10, 1.6], [.16, 1.68], [.05, 1.74]], { n: 8 }); m.paint(PAL.gold, { soft: .45, glow: 0 }); m.paint(0xffd060); m.at([0, 2.10, 0], [-42, 0, 11], null, () => m.extrude(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283, r = i % 2 ? .24 : .44; return [Math.cos(a) * r, Math.sin(a) * r]; }), .16, { inset: .05, rim: .3 })); }); },
  W(m, X, Z) { m.at([X, 0, Z], [0, Math.atan2(-X, -Z) * 180 / Math.PI, 0], null, () => { m.paint(PAL.stone, { soft: .3 }); m.lathe([[.98, 0, PAL.stone2], [.96, .3, PAL.stone], [.94, .56, PAL.stone2], [1.02, .6, PAL.stone], [1.02, .74, PAL.stone], [.74, .74, PAL.stone2], [.72, .3]], { n: 10, wob: k => 1 + (k % 2) * .03 }); m.paint(0x5ff0dc, { glow: .9, soft: 0 }); m.lathe([[.74, .5], [.4, .52], [0, .52]], { n: 10 }); m.paint(PAL.wood, { soft: .3 }); for (const s of [-1, 1]) m.box([s * .84, 1.15, 0], [.13, 1.5, .16], { b: .03 }); m.box([0, 1.72, 0], [1.75, .1, .12], { b: .03 }); m.paint(0xe0604f, { soft: .2 }); for (const s of [-1, 1]) m.at([0, 2.02, s * .38], [s * 38, 0, 0], null, () => { m.box([0, 0, 0], [2.15, .09, 1.05], { b: .03 }); m.paint(0xc94b45); m.box([0, .05, .18 * s], [2.17, .03, .06], { b: .01 }); m.paint(0xe0604f); }); m.paint(PAL.wood2); m.box([0, 2.3, 0], [2.2, .1, .14], { b: .03 }); m.tube([[.2, 1.7, 0], [.2, 1.25, 0]], .02, { n: 4 }); m.paint(PAL.wood); m.lathe([[.0, 1.0], [.11, 1.0], [.15, 1.22], [.12, 1.22]], { n: 7 }); }); },
  L(m, X, Z) { m.at([X, topH(0, 1) * 0 + 1.45, Z], null, null, () => { m.paint(PAL.stone, { soft: .3 }); m.box([0, .12, 0], [.8, .34, .8], { b: .07 }); m.paint(PAL.gold, { soft: .4 }); m.at([0, .30, 0], null, null, () => m.lathe([[.28, 0], [.26, .07], [.0, .09]], { n: 10 })); }); },
  D(m, X, Z, r, c) { const h = M.isWall(M.at(r, c - 1)); m.at([X, 0, Z], [0, h ? 0 : 90, 0], null, () => { m.paint(PAL.stone, { soft: .3 }); for (const s of [-1, 1]) { m.box([s * .98, .85, 0], [.34, 1.7, .62], { b: .06 }); m.paint(PAL.gold, { soft: .5 }); m.ico([s * .98, 1.86, 0], .17, 1); m.paint(PAL.stone, { soft: .3 }); } m.paint(PAL.stone2); m.box([0, .02, 0], [1.7, .06, .5], { b: .02 }); }); },
};
function tree(m, x, z, k) {
  const h = 1.5 + k * 1.1, t = k * 7 % 1, cols = t < .28 ? [0xffa9c0, 0xff8fb0, 0xffc3d2] : t < .42 ? [0xffd071, 0xffbd55, 0xffe19a] : [0x5fbf80, 0x78cf85, 0x4aa877]; m.paint(PAL.wood, { soft: .4 }); m.tube([[x, -.1, z], [x + (k - .5) * .2, h * .6, z], [x + (k - .5) * .5, h * 1.1, z]], [.22, .15, .1], { n: 5 });
  if (t > .75) { for (let i = 0; i < 3; i++) { m.paint(cols[i], { soft: .25 }); m.at([x, h * .55 + i * .85, z], [0, i * 40, 0], null, () => m.lathe([[.0, 0], [1.25 - i * .3, .05], [.62 - i * .16, .8], [0, 1.35]], { n: 7 })); } return; }
  for (const [a, b, c, s, q] of [[0, 1.45, 0, 1.0, 0], [.72, 1.15, .2, .68, 1], [-.65, 1.2, -.25, .72, 2], [.1, 1.05, .7, .62, 1]]) { m.paint(cols[q], { soft: .25 }); m.ico([x + a, h * .55 + b, z + c], [s * 1.1, s * .88, s * 1.1], 1, { jit: .22, seed: k * 9 + q }); }
}

export async function buildWorld(tick) {
  const g = new THREE.Group(), lm = lightmap(), wm = worldMaterial(), gm = groundMaterial(lm); g.lm = lm; g.stageLm = lightmap(true); g.light = v => gm.uniforms.uL.value = v ? g.stageLm : lm; const step = tick || (async () => {}); await step();
  const K = 5, B = N / K; const put = (m, mat, o) => { if (!m.f.length) return; const geo = m.geometry({ ao: 0, crease: 50 }); if (mat === wm) bake(geo, o); else geo.deleteAttribute('normal'); const e = new THREE.Mesh(geo, mat); e.matrixAutoUpdate = false; e.renderOrder = mat === gm ? 0 : 1; if (o && o.row !== undefined) (g.front ||= []).push(e); g.add(e); };
  for (let a = 0; a < K; a++) { for (let b = 0; b < K; b++) { const m = new Model(), f = new Model(); m.soft = .3; for (let r = a * B; r < (a + 1) * B; r++) for (let c = b * B; c < (b + 1) * B; c++) { const ch = M.grid[r][c]; if (ch === '#' || ch === 'L') hedgeCell(m, r, c); if (props[ch]) { props[ch](m, M.cx(c), M.cz(r), r, c); m.soft = .3; } ground(f, r, c); } put(m, wm, a === 3 || a === 4 ? { row: a } : {}); put(f, gm); } await step(); }
  { // plaza inlay round the fountain
    const m = new Model(); m.soft = 0; const ring = (r0, r1, n, c0, c1, y) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + .02, b = (i + 1) / n * 6.2832 - .02, v = [[r0, a], [r0, b], [r1, b], [r1, a]].map(([r, t]) => m.vert(Math.cos(t) * r, y, Math.sin(t) * r)); m.quad(v[0], v[1], v[2], v[3], { col: i % 2 ? c0 : c1 }); } };
    ring(1.3, 2.5, 16, 0xf0a98a, 0xffdcae, .022); ring(2.6, 2.95, 32, 0x6cc7bd, 0x8fdccc, .022); ring(5.6, 5.95, 48, 0xf0a98a, 0xffd3a4, .022); put(m, gm);
  }
  { // canals: stone kerbs and lily pads
    const m = new Model(), w = []; for (const s of M.spots['~']) { w.push(s); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (M.at(s.r + b, s.c + a) !== '~') { m.paint(PAL.stone, { soft: .2 }); for (const k of [-.5, .5]) { const px = s.x + a * .95 + b * k, pz = s.z + b * .95 + a * k; m.at([px, .02, pz], [0, (rnd(px, pz) - .5) * 5, 0], null, () => m.box([0, 0, 0], a ? [.26, .22, .97] : [.97, .22, .26], { b: .05 })); } } if (rnd(s.x, s.z, 4) > .3) { const x = s.x + (rnd(s.x, s.z, 1) - .5) * .9, z = s.z + (rnd(s.x, s.z, 2) - .5) * .9; m.paint(0x6fce7a, { soft: .1 }); m.at([x, -.06, z], [0, rnd(x, z) * 360, 0], null, () => { const c = m.vert(0, 0, 0), V = []; for (let i = 0; i <= 9; i++) { const t = .3 + i / 9 * 5.7; V.push(m.vert(Math.cos(t) * .32, .01, Math.sin(t) * .32)); } for (let i = 0; i < 9; i++) m.tri(c, V[i + 1], V[i]); }); if (rnd(x, z, 3) > .5) flower(m, [x, 0, z], 5, 0xffa9c8, .16); } }
    put(m, wm, { ao: 0 }); const wg = new THREE.BufferGeometry(), P = [], E = []; for (const s of w) { P.push(s.x - 1, -.1, s.z - 1, s.x - 1, -.1, s.z + 1, s.x + 1, -.1, s.z + 1, s.x - 1, -.1, s.z - 1, s.x + 1, -.1, s.z + 1, s.x + 1, -.1, s.z - 1); } wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    const mat = new THREE.ShaderMaterial({ uniforms: { ...fogU, uT: time, uL: { value: lm } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `precision mediump float; varying vec3 vP; uniform float uT; uniform sampler2D uL; ${FOG} void main(){ float l=texture2D(uL,vP.xz/${(HALF * 2 + 8).toFixed(1)}+.5).r; vec3 c=mix(vec3(.16,.62,.78),vec3(.30,.83,.89),l); float a=sin(vP.x*2.1+sin(vP.z*1.7+uT*.9)*.9+uT*.6)*sin(vP.z*2.6-uT*.5+sin(vP.x*1.3)*.7); c=mix(c,vec3(.80,.97,.98),smoothstep(.80,.86,a)*.75); c=mix(c,vec3(.22,.72,.84),smoothstep(-.6,-.75,a)*.35); gl_FragColor=vec4(fog(c,vP),1.); }` });
    const e = new THREE.Mesh(wg, mat); g.add(e);
  }
  await step();
  { // outside: rolling lawn, trees, far hills
    const m = new Model(); m.soft = 0; const R = [HALF - 1.2, 30, 36, 46, 70], n = 48, V = R.map((r, j) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832, sq = j === 0 ? r / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) : j === 1 ? r / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** .7 : r * 1.1; return m.vert(Math.cos(a) * sq, j < 1 ? -.02 : (rnd(i, j) - .4) * .5 * j - .1, Math.sin(a) * sq); }));
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, col = mixc(PAL.lawn[(i * 3 + j) % 3], 0x7cc97b, .35 + .2 * (i % 2)); m.tri(V[j][i], V[j][k], V[j + 1][i], { col }); m.tri(V[j][k], V[j + 1][k], V[j + 1][i], { col: dim(col, .97) }); } put(m, wm, { ao: 0, noShadow: true });
    for (let q = 0; q < 6; q++) { const t = new Model(); for (let i = q * 17; i < (q + 1) * 17; i++) { const a = (i + rnd(i, 1) * .7) / 102 * 6.2832, e = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), d = (HALF + 1.6 + (i % 3) * 2.3 + rnd(i, 2) * 1.6) / e ** .92; tree(t, Math.cos(a) * d, Math.sin(a) * d, rnd(i, 3)); } put(t, wm, { noShadow: true }); }
  }
  await step(); g.add(tallGrass(lm, s => s.z <= 4)); const gf = tallGrass(lm, s => s.z > 4); g.add(gf); g.front.push(gf); return g;
}
function tallGrass(lm, pick) {
  const P = [], C = [], push = (x, y, z, c, s) => { P.push(x, y, z); C.push(c[0], c[1], c[2], s); }; const cols = [0x5fbf6e, 0x86d873, 0xa8e67f].map(hex), F = [0xff8fb0, 0xfff4e6, 0xffc95e].map(hex);
  for (const s of M.spots.g.filter(pick)) for (let i = 0; i < 64; i++) { const x = s.x + (rnd(s.x, s.z, i) - .5) * 2.05, z = s.z + (rnd(s.x, s.z, i + 99) - .5) * 2.05, h = .62 + rnd(x, z) * .5, a0 = rnd(x, z, 3) * 6.28, l = .55 + .45 * lm.shade(x, z); for (let k = 0; k < 3; k++) { const a = a0 + k * 2.1, w = .075, dx = Math.cos(a), dz = Math.sin(a), lean = .16 + .12 * k, c0 = dim(cols[0], .72 * l), c1 = dim(cols[1 + (i + k) % 2], .7 + .3 * l), hh = h * (1 - k * .13); push(x - dz * w, 0, z + dx * w, c0, 0); push(x + dz * w, 0, z - dx * w, c0, 0); push(x + dx * lean, hh, z + dz * lean, c1, 1); } if (i % 8 === 0) { const c = F[(s.r + s.c + (i >> 3)) % 3], y = h + .06; for (let k = 0; k < 4; k++) { const a = k * 1.571 + a0, b = a + 1.1; push(x, y, z, dim(c, .92), 1); push(x + Math.cos(b) * .13, y + .03, z + Math.sin(b) * .13, c, 1); push(x + Math.cos(a) * .13, y + .03, z + Math.sin(a) * .13, c, 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); const c8 = new Uint8Array(C.map(v => Math.min(255, v * 255))); g.setAttribute('color', new THREE.BufferAttribute(c8, 4, true));
  const mat = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, uniforms: { ...fogU, uT: time, uW: walkers }, vertexShader: 'uniform float uT; uniform vec3 uW[5]; varying vec3 vC,vP; void main(){ vec3 p=position; float s=color.a; p.x+=s*sin(uT*1.7+p.x*.8+p.z*.6)*.09; p.z+=s*cos(uT*1.3+p.z*.9)*.05; for(int i=0;i<5;i++){ vec2 d=p.xz-uW[i].xy; float l=length(d)+.001,k=max(0.,1.-l/1.05)*s; p.xz+=d/l*k*.5; p.y-=k*.42; } vC=color.rgb; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'precision mediump float; varying vec3 vC,vP; ' + FOG + ' void main(){ gl_FragColor=vec4(fog(vC,vP),1.); }' });
  const e = new THREE.Mesh(g, mat); e.frustumCulled = false; e.renderOrder = 6; return e;
}
