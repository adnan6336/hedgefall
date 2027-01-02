// Names, colours, descriptions, icons and exact numbers for heroes, skills and items.
import { ORDER, HEROES, SKILLS, ITEM as IT, OPENS, GATE, GROW, AIM, skill } from './rules.js';
export { ORDER };
const I = (s) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`, F = 'fill="currentColor" stroke="none"';
export const INFO = {
  gnomon: { name: 'Gnomon', role: 'Brawler', line: 'A warrior of time. His hammer is never without lightning.', color: '#ff8a5c', ink: '#5a1f1a', stats: [4, 4, 2], skills: {
    q: ['Skip a Beat', 'Jump to a spot, even over a hedge, and win back most of the damage you just took.', I('<path d="M8 14l10 10L8 34M22 14l10 10-10 10"/><path d="M40 12v24"/>')],
    e: ['Second Hand', 'A clock hand sweeps full circle around you. Everyone it touches is hurt and slowed.', I('<circle cx="24" cy="24" r="17"/><path d="M24 24V11M24 24l8 5"/>')],
    r: ['Stopped Clock', 'Time stops in a bubble where you point. Only you and your team can move inside.', I('<path d="M6 38a18 18 0 0136 0z"/><path d="M19 24v8M29 24v8"/>')] } },
  fathom: { name: 'Fathom', role: 'Grappler', line: 'A deep-sea diver far from the sea. Throws his own anchor.', color: '#ffd24a', ink: '#5a3a00', stats: [5, 3, 1], skills: {
    q: ['Cast Anchor', 'Throw the anchor. It flies through hedges, rocks and everything else. The first hero it hits is dragged back to you.', I('<circle cx="24" cy="9" r="4"/><path d="M24 13v27M15 20h18M8 28c1 8 8 12 16 12s15-4 16-12M8 28l-3 5M8 28l5 3M40 28l3 5M40 28l-5 3"/>')],
    e: ['Bubble Brew', 'Bubbles burst around you, hurting and slowing. You also take less damage.', I('<circle cx="17" cy="29" r="10"/><circle cx="34" cy="17" r="7"/><circle cx="35" cy="36" r="4"/><path d="M12 26c1-2 3-3 5-3"/>')],
    r: ['Undertow', 'Spin with the anchor out and drag everyone nearby into the whirlpool.', I('<path d="M24 24c0-3 5-3 5 1s-8 6-11 1 1-13 9-12 13 10 8 17-17 9-23 3S7 14 14 9"/>')] } },
  flick: { name: 'Flick', role: 'Ambusher', line: 'A chameleon pickpocket. Hits hardest from behind.', color: '#ff6b95', ink: '#5a0f2c', stats: [2, 5, 5], skills: {
    q: ['Fade Out', 'Turn invisible and run faster. Your first stab from hiding hurts far more. Only towers see you.', I('<path d="M5 24s7-12 19-12 19 12 19 12-7 12-19 12S5 24 5 24z" stroke-dasharray="5 6"/><circle cx="24" cy="24" r="5"/>')],
    e: ['Tongue Zip', 'Your tongue catches the hero you point at, and you land behind them with a stab. Point at nobody and it sticks to a hedge and pulls you there.', I('<path d="M7 31c8 0 9-14 18-14 6 0 8 4 13 4"/><circle cx="39" cy="21" r="5" fill="currentColor"/><path d="M5 23c4 1 7 3 8 7M5 38c4 0 8-2 9-5"/>')],
    r: ['Quick Cuts', 'Vanish into a flurry, slashing between nearby heroes. Nobody can hit you meanwhile.', I('<path d="M8 40L38 8M40 40L10 8M14 24H4M44 24H34"/>')] } },
  neva: { name: 'Neva', role: 'Archer', line: 'A small archer in a very big parka. Everything she shoots slows down.', color: '#7ed3ff', ink: '#0d3457', stats: [2, 4, 3], skills: {
    q: ['Frost Fan', 'Loose five ice arrows in a fan. Everyone hit is slowed.', I('<path d="M24 42V8M24 8l-4 6M24 8l4 6M24 42L10 14M24 42L38 14M24 42L4 25M24 42l20-17"/>')],
    e: ['Ice Wall', 'Raise a wall of ice. It stops enemy shots, but your own side shoots right through.', I('<path d="M5 41V24l5-7 5 7v17zM19 41V14l5-8 5 8v27zM33 41V24l5-7 5 7v17z"/>')],
    r: ['Long Winter', 'Shoot far faster for a while, and your arrows pierce and slow.', I('<path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19M19 9l5 5 5-5M19 39l5-5 5 5M8 21l7-2-2-7M40 27l-7 2 2 7M40 21l-7-2 2-7M8 27l7 2-2 7"/>')] } },
  tatters: { name: 'Tatters', role: 'Marksman', line: 'A scarecrow who got tired of missing. Longest reach in the garden.', color: '#c79bff', ink: '#341457', stats: [3, 5, 2], skills: {
    q: ['Hornet Jar', 'Lob a jar of hornets. The swarm hurts and slows everyone inside.', I('<path d="M15 16h18v5c4 3 5 6 5 11 0 6-4 9-14 9s-14-3-14-9c0-5 1-8 5-11zM14 10h20v6H14z"/><path d="M19 31h4M27 27h4M26 35h3"/>')],
    e: ['Straw Man', 'Leap back and leave a scarecrow behind. It bursts when destroyed or when its time is up.', I('<path d="M24 19v24M8 26h32M12 14h24M17 14c1-7 13-7 14 0"/><path d="M8 26l-2 6M40 26l2 6M24 43l-6 0M24 43h6"/>')],
    r: ['Long Shot', 'Take aim at one hero, then fire an enormous shot that follows them over every hedge.', I('<circle cx="24" cy="24" r="13"/><path d="M24 4v12M24 32v12M4 24h12M32 24h12"/><circle cx="24" cy="24" r="1.500" fill="currentColor"/>')] } },
  rollo: { name: 'Rollo', role: 'Tank', line: 'An armadillo who solves problems by rolling over them.', color: '#2fd0b2', ink: '#0b3f3c', stats: [5, 3, 2], skills: {
    q: ['Bowl Over', 'Curl into a ball and roll, bouncing off hedges. Everyone in the way is hurt, stunned and knocked aside.', I('<circle cx="29" cy="24" r="14"/><path d="M29 10c-6 5-6 23 0 28M29 10c6 5 6 23 0 28M3 17h8M2 25h7M4 33h7"/>')],
    e: ['Shell Up', 'Tuck behind your bands and take far less damage. When you open up, part of what you soaked bursts out.', I('<path d="M7 38c0-17 7-28 17-28s17 11 17 28z"/><path d="M12 24c7-4 17-4 24 0M9 32c9-4 21-4 30 0M19 13c3 1 7 1 10 0"/>')],
    r: ['Cannonball', 'Leap high, over any hedge, and crash down. Everyone under you is hurt and stunned.', I('<path d="M8 25C12 8 30 6 36 22" stroke-dasharray="5 6"/><path d="M29 18l8 6 3-10M5 40h9l4-7 6 9 6-9 4 7h9"/>')] } },
  wick: { name: 'Wick', role: 'Fire mage', line: 'A lamplighter whose own head is the candle.', color: '#ff5a36', ink: '#5a1608', stats: [1, 5, 3], skills: {
    q: ['Lantern Toss', 'Throw a ball of fire. It bursts where you point, or on whatever it hits first.', I('<circle cx="30" cy="29" r="11"/><path d="M22 21L8 7M17 30L5 25M29 18L24 5"/><path d="M30 34c4-1 5-6 1-9-1 3-5 4-4 7 0 1 2 2 3 2z" fill="currentColor"/>')],
    e: ['Flare', 'Light a mark on the ground. A moment later it flashes, hurting and stunning everyone on it.', I('<path d="M24 6v9M24 33v9M6 24h9M33 24h9M11 11l6 6M37 11l-6 6M11 37l6-6M37 37l-6-6"/><circle cx="24" cy="24" r="4" fill="currentColor"/>')],
    r: ['Wildfire', 'Send a wall of fire straight ahead, over every hedge. It hurts once, then keeps burning.', I('<path d="M12 42c-6-5-5-13 0-18 1 4 3 5 4 5 0-9 3-16 10-22-1 8 9 12 10 22 0 7-3 11-6 13"/><path d="M20 42c-3-5 1-9 4-13 2 5 6 8 3 13"/>')] } },
  morel: { name: 'Morel', role: 'Healer', line: 'A mushroom grandmother with a very large cap. Best with friends around.', color: '#a5e34d', ink: '#27430a', stats: [3, 2, 3], skills: {
    q: ['Spore Ring', 'Grow a ring of mushrooms. It heals you and your team, and hurts everybody else inside.', I('<path d="M7 27c1-11 8-18 17-18s16 7 17 18z"/><path d="M20 27v9c0 5 8 5 8 0v-9M24 14v8M20 18h8"/>')],
    e: ['Sleepy Puff', 'Lob a puffball. Everyone in the cloud falls asleep until the time is up or something hits them.', I('<path d="M8 13h12L8 27h12M25 8h9l-9 10h9M27 27h13L27 41h13"/>')],
    r: ['Great Canopy', 'A huge mushroom circle: your team heals and takes less damage inside, everyone else is slowed.', I('<path d="M3 26C4 13 12 6 24 6s20 7 21 20z"/><path d="M19 26v16h10V26M9 32v7M39 32v7M24 11v9M19.500 15.500h9"/>')] } },
  digby: { name: 'Digby', role: 'Tinkerer', line: 'A mole who builds things, with a drill far too big for him.', color: '#6a93ff', ink: '#122a63', stats: [4, 3, 3], skills: {
    q: ['Little Helper', 'Set up a turret that shoots the nearest enemy. You can have two at once.', I('<path d="M12 15h16v12H12zM28 18h13M28 23h13M20 27v5M20 32L9 42M20 32l11 10M20 32v10"/>')],
    e: ['Burrow', 'Dive underground, steer under hedges where nobody can hit you, and burst out with a stun. Point at yourself to come up early.', I('<path d="M4 33h12M32 33h12M16 33c0-6 16-6 16 0M24 30V8M24 8l-7 8M24 8l7 8M12 41h4M22 41h4M32 41h4"/>')],
    r: ['Cart Bomb', 'Push a mine cart full of powder. It rolls until it hits something, then blows up.', I('<path d="M6 21h32l-5 14H12z"/><circle cx="15" cy="40" r="3.500"/><circle cx="30" cy="40" r="3.500"/><path d="M14 21a8 8 0 0116 0M28 12l5-5M37 5l4 2-3 3"/>')] } },
  saffi: { name: 'Saffi', role: 'Duelist', line: 'A desert fox who never misses a dance. Her blades always come home.', color: '#ffb0d8', ink: '#5a1040', stats: [2, 4, 4], skills: {
    q: ['Homing Ring', 'Throw a ring blade. It cuts everyone on the way out, and again on the way back.', I('<circle cx="30" cy="17" r="10"/><circle cx="30" cy="17" r="4.500"/><path d="M19 27C11 33 8 38 14 41c5 2 12-1 17-7M31 34l0 6M31 34l-6 1"/>')],
    e: ['Blade Dance', 'Spin with both blades out. You cut everyone close, and every shot aimed at you is knocked away.', I('<circle cx="24" cy="24" r="5"/><path d="M24 6a18 18 0 0116 10M42 24a18 18 0 01-10 16M24 42A18 18 0 018 32M6 24A18 18 0 0116 8"/><path d="M40 8v8h-8M8 40v-8h8"/>')],
    r: ['Wheel of Suns', 'Throw eight blades in a circle. They hang in the air for a moment, then race back through everyone.', I('<circle cx="24" cy="24" r="6"/><path d="M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5"/>')] } },
};
export const ITEM = {
  flask: ['Life Flask', 'Drink it and your health is full again.'], cloak: ['Shade Cloak', 'Only towers can see you for a while, and you run faster. Attacking ends it.'], fury: ['Double Damage', 'Everything you do hurts twice as much.'], ghost: ['Ghost Step', 'Walk straight through hedges, stones and people.'], shove: ['Shove Staff', 'A mighty push where you point, over any hedge. Get in, or get out.'],
  bomb: ['Boom Gourd', 'Throw it. Big blast, big shove.'], snare: ['Snare Vine', 'Lay a hidden trap that holds a hero in place.'], boots: ['Winged Boots', 'Run much faster. Shakes off slows and traps.'], bark: ['Bark Shield', 'Soaks up damage before your health does.'], bell: ['Swap Bell', 'Trade places with an enemy in sight and stun them.'],
  giant: ['Giant Seed', 'Grow huge: more health, more damage, tougher skin.'], comet: ['Pocket Comet', 'Call a comet down where you aim.'],
};

// ---------- exact numbers, always read from the rules, so the text can never be out of date
const n1 = v => String(+v.toFixed(2)), pc = v => Math.round(v * 100) + '%', sec = v => n1(v) + '\u00a0s', D = (v, l) => Math.round(v * (1 + GROW.dmg * (l - 1)));
const F2 = {
  'gnomon.q': k => [['Jump', n1(k.range)], ['Wins back', `${pc(k.back)} of the last ${sec(k.ago)}`]], 'gnomon.e': k => [['Damage', k.dmg], ['Slow', `${pc(k.slow)} for ${sec(k.slowT)}`], ['Radius', n1(k.r)]], 'gnomon.r': k => [['Time stops for', sec(k.t)], ['Radius', n1(k.r)], ['Range', n1(k.range)]],
  'fathom.q': k => [['Damage', k.dmg], ['Range', n1(k.range)]], 'fathom.e': k => [['Damage', `${k.tick * 4} a second`], ['Lasts', sec(k.t)], ['You take', `${pc(k.cut)} less`], ['Slow', pc(k.slow)], ['Radius', n1(k.r)]], 'fathom.r': k => [['Damage', `${k.tick * 4} a second`], ['Lasts', sec(k.t)], ['Slow', pc(k.slow)], ['Radius', n1(k.r)]],
  'flick.q': k => [['Hidden for', sec(k.t)], ['First stab', `+${k.dmg} damage`], ['Speed', `+${pc(k.fast)}`]], 'flick.e': k => [['Damage', k.dmg], ['Stun', sec(k.stun)], ['Range', n1(k.range)]], 'flick.r': k => [['Damage', `${k.dmg} a cut`], ['Cuts', k.n], ['Reach', n1(k.r)]],
  'neva.q': k => [['Damage', `${k.dmg}, more arrows add 35%`], ['Slow', `${pc(k.slow)} for ${sec(k.slowT)}`], ['Range', n1(k.range)]], 'neva.e': k => [['Wall stands', sec(k.t)], ['Range', n1(k.range)]], 'neva.r': k => [['Shoot', `${n1(k.rate)} times as fast`], ['Lasts', sec(k.t)], ['Slow', pc(k.slow)]],
  'tatters.q': k => [['Damage', `${k.tick * 4} a second`], ['Lasts', sec(k.t)], ['Slow', pc(k.slow)], ['Radius', n1(k.r)], ['Range', n1(k.range)]], 'tatters.e': k => [['Burst', k.dmg], ['Slow', `${pc(k.slow)} for ${sec(k.slowT)}`], ['Stands', `${sec(k.t)} or ${k.hp} damage`]], 'tatters.r': k => [['Damage', k.dmg], ['Takes aim for', sec(k.w)], ['Range', n1(k.range)]],
  'rollo.q': k => [['Damage', k.dmg], ['Stun', sec(k.stun)], ['Rolls for', sec(k.t)]], 'rollo.e': k => [['You take', `${pc(k.cut)} less`], ['Lasts', sec(k.t)], ['Burst', `${k.dmg} + ${pc(k.share)} of what you soaked`], ['Radius', n1(k.r)]], 'rollo.r': k => [['Damage', k.dmg], ['Stun', sec(k.stun)], ['Radius', n1(k.r)], ['Range', n1(k.range)]],
  'wick.q': k => [['Damage', k.dmg], ['Radius', n1(k.r)], ['Range', n1(k.range)]], 'wick.e': k => [['Damage', k.dmg], ['Stun', sec(k.stun)], ['After', sec(k.wait)], ['Radius', n1(k.r)], ['Range', n1(k.range)]], 'wick.r': k => [['Damage', k.dmg], ['Burns', `${k.burn} over ${sec(k.burnT)}`], ['Range', n1(k.range)]],
  'morel.q': k => [['Heals', `${k.heal} a second`], ['Hurts', `${k.dps} a second`], ['Lasts', sec(k.t)], ['Radius', n1(k.r)], ['Range', n1(k.range)]], 'morel.e': k => [['Damage', k.dmg], ['Sleep', sec(k.sleep)], ['Radius', n1(k.r)], ['Range', n1(k.range)]], 'morel.r': k => [['Heals', `${k.heal} a second`], ['Your team takes', `${pc(k.cut)} less`], ['Slow', pc(k.slow)], ['Lasts', sec(k.t)], ['Radius', n1(k.r)]],
  'digby.q': (k, l) => [['Damage', `${k.dmg} a shot`], ['One shot every', sec(k.every)], ['Stands', `${sec(k.t)} or ${Math.round(k.hp * (1 + GROW.hp * (l - 1)))} damage`], ['Range', n1(k.range)]], 'digby.e': k => [['Damage', k.dmg], ['Stun', sec(k.stun)], ['Digs for', sec(k.t)], ['Radius', n1(k.r)]], 'digby.r': k => [['Damage', k.dmg], ['Radius', n1(k.r)], ['Range', n1(k.range)]],
  'saffi.q': k => [['Damage', `${k.dmg} out, ${k.dmg} back`], ['Range', n1(k.range)]], 'saffi.e': k => [['Damage', `${k.tick * 5} a second`], ['Lasts', sec(k.t)], ['Radius', n1(k.r)]], 'saffi.r': k => [['Damage', `${k.dmg} out, ${k.dmg} back`], ['Blades', k.n], ['Range', n1(k.range)]],
};
/** How a skill is aimed, in the words Dota players know, and what that means. */
export const TYPE = { unit: ['One hero', 'Follows them and always arrives. Only a leap, a push, hiding or a shield gets out of it.'], line: ['Straight line', 'Hits what is in its way, so it can miss. Aim it.'], area: ['Area', 'Everybody in the circle.'], place: ['A spot', 'Goes where you point.'], dir: ['Direction', 'Only the direction counts.'], self: ['No aim', 'Works at once, on you or around you.'] };
/** Four texts that differ only in their numbers become one: "90 / 120 / 150 / 180 a second". The one that counts now is marked. */
const merge = (L, now) => { const P = L.map(t => String(t).split(/(\d+(?:\.\d+)?)/)); if (P.some(p => p.length !== P[0].length)) return L[Math.max(0, now - 1)]; return P[0].map((t, i) => P.every(p => p[i] === t) ? t : P.map((p, n) => n + 1 === now ? `<b>${p[i]}</b>` : p[i]).join(' / ')).join(''); };
/** Everything a hover box shows for a skill. lvl: the level of the hero · rank: the level of the skill, 0 while it is closed · next: the hero level it takes to raise it again. */
export function skillFacts(hero, s, lvl = 1, rank = 0) {
  const T = INFO[hero].skills[s], K = GATE[s].map((_, n) => skill(hero, s, n + 1)), F = K.map(k => F2[hero + '.' + s](k, lvl)); return { name: T[0], text: T[1], cool: merge(K.map(k => sec(k.c)), rank), opens: OPENS[s], open: rank > 0, rank, next: GATE[s][rank], at: GATE[s], type: TYPE[K[0].type], rows: F[0].map(([n], i) => [n, merge(F.map(f => f[i][1]), rank)]) };
}
const I2 = { bomb: k => [['Damage', k.dmg], ['Radius', n1(k.r)], ['Range', n1(k.range)]], snare: k => [['Damage', k.dmg], ['Holds for', sec(k.root)], ['Lies ready', sec(k.t)]], boots: k => [['Speed', `+${pc(k.fast)}`], ['Lasts', sec(k.t)]], bark: k => [['Soaks up', k.hp], ['Lasts', sec(k.t)]], bell: k => [['Range', n1(k.range)], ['Stun', sec(k.stun)]],
  shove: k => [['Push', n1(k.range)]], cloak: k => [['Hidden for', sec(k.t)], ['Speed', `+${pc(SKILLS.flick.q.fast)}`]], ghost: k => [['Lasts', sec(k.t)]], flask: () => [['Heals', 'Everything']], fury: k => [['Damage', `× ${k.times}`], ['Lasts', sec(k.t)]], giant: k => [['Health', `+${pc(k.hp)}`], ['Damage', `+${pc(k.dmg)}`], ['You take', `${pc(k.cut)} less`], ['Lasts', sec(k.t)]], comet: k => [['Damage', k.dmg], ['Radius', n1(k.r)], ['Lands after', sec(k.wait)], ['Range', n1(k.range)]] };
export const itemFacts = it => ({ name: ITEM[it][0], text: ITEM[it][1], type: TYPE[AIM[it] || 'self'], rows: I2[it](IT[it]) });
/** The plain attack and the body, for the hero card. */
export function bodyFacts(hero, lvl = 1) { const b = HEROES[hero], a = b.atk; return [['Health', Math.round(b.hp * (1 + GROW.hp * (lvl - 1)))], ['Attack', `${D(a.dmg, lvl)} every ${sec(a.cd)}`], ['Attack range', a.range ? n1(a.range) : `${n1(a.melee)}, close up`], ['Speed', n1(b.sp)]]; }
export const MODE = {
  ffa: ['Free for all', 'Everybody against everybody. First to 12 takedowns, or the most in five minutes.'],
  team: ['Team fight', 'Two teams in the maze. You come back after 10 seconds, but if your whole team is down at once, it is over.'],
  siege: ['Base attack', 'Two bases, two lanes, soldiers and towers. No time limit: it ends when a Heart breaks.'],
  // the practice arena is not on this list: only its code leads there
};
