// The gardens as plain data: no drawing here, so the rules (and the room server) can use it alone.
// # hedge  S stone pillar  ~ water (blocks feet, not shots)  g tall grass  D gate  L wall with a lever
// C chest spot  W well  P seed pot  B boom gourd  K sprout patch  p golden pear  s start  T topiary  O fountain
// lanes only: 1 outer tower  2 inner tower  H the Heart (a team's base)  h home pool
export const CELL = 2, HEDGE_H = 1.45, roundR = { S: .72, T: .8, O: 1.25, 1: 1.0, 2: 1.0, H: 1.75 };
export const isWall = ch => ch === '#' || ch === 'L' || ch === 'T' || ch === 'S';

// The maze: one quarter is drawn by hand and turned four times, so no corner has an advantage.
const QUARTER = [
  '################',
  '#s....g#........',
  '#...P.g#..C..##.',
  '#..##.....~~~#..',
  '#..#P..#.......s',
  '#....K#T#..K.#..',
  '#gg...#~#....#..',
  '#P.#..#~~.##D#L.',
  '#..#..B....g....',
  '#.C##S...#.g.S..',
  '#..#B..K.#....P.',
  '#..#....P##..#..',
  '##....g......#..',
  '#W..#.g.S..Kp...',
  '#..##......S....',
];
// The lanes: the top left piece, mirrored down and then turned round for the other team. The last row is the middle.
const PIECE = [
  '###########################',
  '#####....g.................',
  '####.......2........1...g..',
  '###........................',
  '##.........................',
  '##....#####..#####..####...',
  '#.....######.#gg....#......',
  '#.....###K...#gP..#...C.#..',
  '#......##....##...#....###.',
  '##......#..S......##..B....',
  '##......#....P#........~~~.',
  '#.......##.#..#..K..#..~~~.',
  '#........#.#.....g..#.....S',
  '#........#.##L##.g......K..',
  '#s.........#..S......#....g',
  '#.h...H....D...W..p..#C...g',
];
// The practice arena: small enough to see almost all of it, with one of everything that matters to an attack.
const YARD = [
  '#####################',
  '#...................#',
  '#..gg....P.....##...#',
  '#..gg..........##...#',
  '#.s...............s.#',
  '#...................#',
  '#.....S.............#',
  '#...................#',
  '#.............S.....#',
  '#...................#',
  '#.s...............s.#',
  '#...##..........~~..#',
  '#...##....B..K..~~..#',
  '#...................#',
  '#####################',
];
function build(name, G) {
  const H = G.length, W = G[0].length, hw = W * CELL / 2, hh = H * CELL / 2, M = { name, W, H, hw, hh, grid: G }; if (G.some(r => r.length !== W)) throw new Error('uneven map ' + name);
  M.cx = c => (c + .5) * CELL - hw; M.cz = r => (r + .5) * CELL - hh; M.col = x => Math.floor((x + hw) / CELL); M.row = z => Math.floor((z + hh) / CELL);
  M.in = (r, c) => r >= 0 && c >= 0 && r < H && c < W; M.at = (r, c) => M.in(r, c) ? G[r][c] : '#';
  const spots = M.spots = {}; for (const k of 'CWPBKpsDLSTO12Hhg~') spots[k] = []; G.forEach((R, r) => R.forEach((ch, c) => spots[ch]?.push({ r, c, x: M.cx(c), z: M.cz(r) })));
  // feet: hedges, pillars, water, the fountain. Gates and towers (dyn) can open or fall, so the game itself is asked about them.
  M.solid = new Uint8Array(W * H); M.opaque = new Uint8Array(W * H); M.grass = new Uint8Array(W * H); M.dyn = new Uint8Array(W * H);
  G.forEach((R, r) => R.forEach((ch, c) => { const i = r * W + c; M.solid[i] = isWall(ch) || ch === '~' || ch === 'O' ? 1 : 0; M.opaque[i] = isWall(ch) ? 1 : 0; M.grass[i] = ch === 'g' ? 1 : 0; M.dyn[i] = 'D12H'.includes(ch) ? 1 : 0; }));
  M.levers = spots.L.map(l => { const g = spots.D.reduce((a, b) => Math.hypot(b.x - l.x, b.z - l.z) < Math.hypot(a.x - l.x, a.z - l.z) ? b : a); return { ...l, gate: spots.D.indexOf(g) }; }); // each lever belongs to the nearest gate
  return M;
}
function maze() {
  const N = QUARTER.length * 2 + 1, G = Array.from({ length: N }, () => Array(N).fill('.')); QUARTER.forEach((row, r) => [...row].forEach((ch, c) => { let a = r, b = c; for (let k = 0; k < 4; k++) { G[a][b] = ch; [a, b] = [b, N - 1 - a]; } })); G[N >> 1][N >> 1] = 'O'; return build('maze', G);
}
function lanes() {
  const L = [...PIECE, ...PIECE.slice(0, -1).reverse()].map(r => [...r]), H = L.length, w = L[0].length, G = L.map((r, i) => [...r, ...[...L[H - 1 - i]].reverse()]), M = build('lanes', G), side = c => c < w ? 0 : 1;
  M.towers = [...M.spots[1].map(s => ({ ...s, tier: 0 })), ...M.spots[2].map(s => ({ ...s, tier: 1 })), ...M.spots.H.map(s => ({ ...s, tier: 2 }))].map(s => ({ ...s, team: side(s.c), lane: s.tier === 2 ? -1 : s.r < H / 2 ? 0 : 1 }));
  M.home = [0, 1].map(t => { const h = M.spots.h.find(s => side(s.c) === t); return { x: h.x, z: h.z }; });
  // the road a soldier takes, first team on the top road; the other three are the same road turned
  const road = [[8, 4], [5, 4], [3.2, 6], [3.2, 26.5], [3.2, 47], [5, 49], [8, 49], [14, 47.6]].map(([r, c]) => [M.cx(c), M.cz(r)]), down = R => R.map(([x, z]) => [x, -z]), over = R => R.map(([x, z]) => [-x, z]); M.roads = [[road, down(road)], [over(road), down(over(road))]]; return M;
}
function yard() { const M = build('yard', YARD.map(r => [...r])); M.home = [{ x: -2, z: 1.7 }, { x: 2, z: -1.7 }]; M.towers = []; return M; }
/** The model room: nothing but open ground, wide enough to walk round somebody. */
function stage() { const N = 31, M = build('stage', Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => !r || !c || r === N - 1 || c === N - 1 ? '#' : '.'))); M.home = [{ x: 0, z: 0 }, { x: -5, z: 0 }]; M.towers = []; return M; }
const made = {}; export const getMap = name => made[name] ||= { lanes, yard, stage, maze }[name]();
