// Lightning that never stops: thin jagged ribbons that jump over a weapon, with a soft glow behind them. One small mesh for each
// weapon. It hangs on the weapon's own bone, so it follows every blow. Its clock is the hero's own: slow motion slows it, and
// whoever is caught in a stopped clock has frozen lightning.
import * as THREE from 'three';
const SEG = 8, TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const VS = `attribute vec3 aT; attribute vec4 aS; uniform float uW; varying vec2 vS; varying vec2 vB;
void main(){ vec4 w=modelMatrix*vec4(position,1.); float k=length(modelMatrix[0].xyz); vec3 v=normalize(cameraPosition-w.xyz); vS=aS.xy; vB=aS.zw;
  if(aS.w>.5){ vec3 x=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); w.xyz+=(x*aS.x+y*aS.y)*aT.x*k; }
  else { vec3 s=cross(normalize(mat3(modelMatrix)*aT),v); w.xyz+=normalize(s+1e-5)*aS.x*uW*k*(1.-.72*pow(aS.y,1.6))*(.45+.55*smoothstep(0.,.14,aS.y))+v*.03*k; }
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = `precision mediump float; varying vec2 vS; varying vec2 vB; uniform float uA; uniform vec3 uC;
void main(){ if(vB.y>.5){ float r=length(vS); if(r>1.) discard; gl_FragColor=vec4(uC,(1.-r)*(1.-r)*vB.x*uA); return; }
  float d=abs(vS.x),core=1.-smoothstep(.12,.24,d),glow=pow(1.-d,1.7); gl_FragColor=vec4(mix(uC,vec3(.90,.99,1.),max(core,glow*glow*.5)),max(core,glow*.80)*vB.x*uA); }`;

/** o: bone, at (the weapon's middle on that bone), head (how far along Z its head is), r and len (the head's radius and half length along Y), from and to (the shaft along Z). */
export function addSpark(anim, mat, o) {
  const KINDS = ['face', 'face', 'face', 'face', 'face', 'horn', 'horn', 'horn', 'horn', 'horn', 'horn', 'shaft', 'shaft'], strips = KINDS.length * 2, V = strips * (SEG + 1) * 2 + 8, pos = new Float32Array(V * 3), tan = new Float32Array(V * 3), inf = new Float32Array(V * 4), idx = [];
  for (let s = 0; s < strips; s++) for (let i = 0; i < SEG; i++) { const a = (s * (SEG + 1) + i) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } const H = strips * (SEG + 1) * 2; for (const h of [H, H + 4]) idx.push(h, h + 1, h + 2, h, h + 2, h + 3);
  const g = new THREE.BufferGeometry(), A = (n, a, k) => { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }, P = A('position', pos, 3), T = A('aT', tan, 3), S = A('aS', inf, 4); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 1 }, uW: { value: .105 }, uC: { value: new THREE.Color(o.color || '#3aa8ff') } } })); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.position.set(...(o.at || [0, 0, 0]));
  const glow = (h, z, r, b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], i) => { const v = h + i; pos.set([0, 0, z], v * 3); tan.set([r, 0, 0], v * 3); inf.set([x, y, b, 1], v * 4); }); glow(H, o.head, o.len * 2.1, .62); glow(H + 4, (o.from + o.head) / 2, o.len * 1.5, .22);
  const on = (y, a, r) => [Math.cos(a) * r, y, o.head + Math.sin(a) * r]; // a point round the head
  const path = { // jagged ways from one point to another
    face() { const a = rnd(0, TAU), d = rnd(-1.5, 1.5), up = Math.random() < .5 ? 1 : -1, y0 = rnd(.7, 1.02) * o.len * up, y1 = -rnd(.1, 1.02) * o.len * up; return u => on(y0 + (y1 - y0) * u + rnd(-.05, .05), a + d * u + rnd(-.22, .22), o.r * rnd(1.03, 1.14)); },
    horn() { const a = rnd(0, TAU), up = Math.random() < .5 ? 1 : -1, far = rnd(.16, .36), d = rnd(-.9, .9), back = rnd(-.5, .35); return u => on(up * o.len * (.55 + .55 * Math.sin(u * 2.2) + back * u * u * .5) + rnd(-.026, .026), a + d * u + rnd(-.09, .09), o.r * .9 + far * Math.pow(u, .8) + rnd(-.022, .022)); },
    shaft() { const a = rnd(0, TAU), n = rnd(3, 6) * (Math.random() < .5 ? 1 : -1), z0 = rnd(o.from, o.from + .35), z1 = z0 + rnd(.45, .8); return u => { const r = .055 + .09 * Math.sin(u * 3.14) + rnd(0, .03), q = a + n * u; return [Math.cos(q) * r, Math.sin(q) * r, Math.min(o.head - o.r, z0 + (z1 - z0) * u)]; }; } };
  const put = (s, L, b) => { for (let i = 0; i <= SEG; i++) { const p = L[i], q = L[Math.min(SEG, i + 1)], r = L[Math.max(0, i - 1)]; for (let k = 0; k < 2; k++) { const v = (s * (SEG + 1) + i) * 2 + k; pos.set(p, v * 3); tan.set([q[0] - r[0], q[1] - r[1], q[2] - r[2]], v * 3); inf.set([k ? 1 : -1, i / SEG, b, 0], v * 4); } } };
  const dim = (s, b) => { for (let v = s * (SEG + 1) * 2, e = v + (SEG + 1) * 2; v < e; v++) inf[v * 4 + 2] = b; }, live = KINDS.map(() => ({ t: rnd(0, .1), d: .1, b: 1 }));
  const strike = (i) => { // a new way, and a short branch that leaves it
    const k = KINDS[i], f = path[k](), L = Array.from({ length: SEG + 1 }, (_, n) => f(n / SEG)), at = 2 + Math.random() * 4 | 0, p = L[at], c = k === 'shaft' ? [0, 0, p[2]] : [0, p[1] * .6, o.head], out = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], l = Math.hypot(...out) || 1, far = rnd(.12, .26), j = [rnd(-.6, .6), rnd(-.6, .6), rnd(-.6, .6)];
    put(i * 2, L, 1); put(i * 2 + 1, Array.from({ length: SEG + 1 }, (_, n) => { const u = n / SEG; return p.map((v, m) => v + (out[m] / l + j[m]) * far * u + (n ? rnd(-.011, .011) : 0)); }), .8); live[i] = { t: 0, d: k === 'face' ? rnd(.07, .2) : rnd(.05, .15), b: rnd(.8, 1) };
  };
  live.forEach((_, i) => strike(i)); let last = anim.time, acc = 0;
  mesh.onBeforeRender = () => { const dt = Math.min(.1, Math.max(0, anim.time - last)); last = anim.time; mesh.material.uniforms.uA.value = mat.uniforms.uAlpha.value; if (!dt || (acc += dt) < .03) return; const q = acc; acc = 0; const hot = anim.act && /^(atk|e$|r$|win)/.test(anim.act.name || '') ? 1 : .86; live.forEach((l, i) => { l.t += q; if (l.t >= l.d) strike(i); const b = hot * live[i].b * (1 - .55 * live[i].t / live[i].d); dim(i * 2, b); dim(i * 2 + 1, b * .85); }); const f = .5 + .16 * Math.random() + (hot === 1 ? .16 : 0); for (let v = H; v < H + 4; v++) inf[v * 4 + 2] = f; P.needsUpdate = T.needsUpdate = S.needsUpdate = true; };
  anim.three[anim.id[o.bone]].add(mesh); return mesh;
}
