// The maze as plain data: no drawing here, so the rules (and later a server) can use it alone.
// One quarter is drawn by hand and turned four times, so no corner has an advantage.
// # hedge  S stone pillar  ~ water (blocks feet, not shots)  g tall grass  D gate  L wall with a lever
// C chest spot  W well  P seed pot  B boom gourd  K sprout patch  s start  T topiary
const QUARTER = [
  '#############',
  '#s....g#.....',
  '#...P.g#.C..#',
  '#..##....~~~#',
  '#..#P..#.....',
  '#....K#T#.K..',
  '#gg...#~#..#.',
  '#P.#..#~##D#L',
  '#..#..B......',
  '#.C##S....g..',
  '#..#B...K.S..',
  '#W....g..#...',
];
export const CELL = 2, N = 25, HALF = N * CELL / 2;
export const HEDGE_H = 1.45;
export const grid = Array.from({ length: N }, () => Array(N).fill('.'));
QUARTER.forEach((row, r) => [...row].forEach((ch, c) => { let a = r, b = c; for (let k = 0; k < 4; k++) { grid[a][b] = ch; [a, b] = [b, N - 1 - a]; } }));
grid[12][12] = 'O';
export const cx = c => (c + .5) * CELL - HALF, cz = r => (r + .5) * CELL - HALF;
export const col = x => Math.floor((x + HALF) / CELL), row = z => Math.floor((z + HALF) / CELL);
export const at = (r, c) => r < 0 || c < 0 || r >= N || c >= N ? '#' : grid[r][c];
export const isWall = ch => ch === '#' || ch === 'L' || ch === 'T' || ch === 'S';
export const spots = {}; grid.forEach((R, r) => R.forEach((ch, c) => (spots[ch] ||= []).push({ r, c, x: cx(c), z: cz(r) })));
// feet: hedges, pillars, water, the fountain; gates are added by the game while shut
export const solid = new Uint8Array(N * N), opaque = new Uint8Array(N * N), grass = new Uint8Array(N * N);
grid.forEach((R, r) => R.forEach((ch, c) => { const i = r * N + c; solid[i] = isWall(ch) || ch === '~' || ch === 'O' ? 1 : 0; opaque[i] = isWall(ch) ? 1 : 0; grass[i] = ch === 'g' ? 1 : 0; }));
// shapes used for collision: hedges fill the cell, pillars and topiary are round
export const roundR = { S: .72, T: .8, O: 1.25 };
export const levers = spots.L.map(l => { // each lever belongs to the nearest gate
  const g = spots.D.reduce((a, b) => Math.hypot(b.x - l.x, b.z - l.z) < Math.hypot(a.x - l.x, a.z - l.z) ? b : a); return { ...l, gate: spots.D.indexOf(g) };
});
