// Names, colours, descriptions and icons for heroes, skills and items.
const I = (s) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`, F = 'fill="currentColor" stroke="none"';
export const INFO = {
  gnomon: { name: 'Gnomon', role: 'Brawler', line: 'A walking sundial. Slow, heavy, and never late.', color: '#ff8a5c', ink: '#5a1f1a', stats: [4, 4, 2], skills: {
    q: ['Skip a Beat', 'Jump ahead, even over a hedge, and win back most of the damage from the last 2.5 seconds.', I('<path d="M8 14l10 10L8 34M22 14l10 10-10 10"/><path d="M40 12v24"/>')],
    e: ['Second Hand', 'A clock hand sweeps full circle around you. Everyone it touches is hurt and slowed.', I('<circle cx="24" cy="24" r="17"/><path d="M24 24V11M24 24l8 5"/>')],
    r: ['Stopped Clock', 'Time stops in a bubble around you for 2.7 seconds. Only you can move inside.', I('<path d="M6 38a18 18 0 0136 0z"/><path d="M19 24v8M29 24v8"/>')] } },
  fathom: { name: 'Fathom', role: 'Grappler', line: 'A deep-sea diver far from the sea. Throws his own anchor.', color: '#ffd24a', ink: '#5a3a00', stats: [5, 3, 1], skills: {
    q: ['Cast Anchor', 'Throw the anchor. The first hero it hits is dragged back to you. Hedges stop it.', I('<circle cx="24" cy="9" r="4"/><path d="M24 13v27M15 20h18M8 28c1 8 8 12 16 12s15-4 16-12M8 28l-3 5M8 28l5 3M40 28l3 5M40 28l-5 3"/>')],
    e: ['Bubble Brew', 'Bubbles burst around you for 4.6 seconds, hurting and slowing. You also take 20% less damage.', I('<circle cx="17" cy="29" r="10"/><circle cx="34" cy="17" r="7"/><circle cx="35" cy="36" r="4"/><path d="M12 26c1-2 3-3 5-3"/>')],
    r: ['Undertow', 'Spin with the anchor out and drag everyone nearby into the whirlpool.', I('<path d="M24 24c0-3 5-3 5 1s-8 6-11 1 1-13 9-12 13 10 8 17-17 9-23 3S7 14 14 9"/>')] } },
  flick: { name: 'Flick', role: 'Ambusher', line: 'A chameleon pickpocket. Hits hardest from behind.', color: '#ff6b95', ink: '#5a0f2c', stats: [2, 5, 5], skills: {
    q: ['Fade Out', 'Turn invisible for 4 seconds and run faster. Your first stab from hiding does more than double damage.', I('<path d="M5 24s7-12 19-12 19 12 19 12-7 12-19 12S5 24 5 24z" stroke-dasharray="5 6"/><circle cx="24" cy="24" r="5"/>')],
    e: ['Tongue Zip', 'Shoot your tongue. Hit a hero to land behind them with a stab; hit a hedge to zip across the map.', I('<path d="M7 31c8 0 9-14 18-14 6 0 8 4 13 4"/><circle cx="39" cy="21" r="5" fill="currentColor"/><path d="M5 23c4 1 7 3 8 7M5 38c4 0 8-2 9-5"/>')],
    r: ['Quick Cuts', 'Vanish into a flurry, slashing up to six times between nearby heroes. Nobody can hit you meanwhile.', I('<path d="M8 40L38 8M40 40L10 8M14 24H4M44 24H34"/>')] } },
  neva: { name: 'Neva', role: 'Archer', line: 'A small archer in a very big parka. Everything she shoots slows down.', color: '#7ed3ff', ink: '#0d3457', stats: [2, 4, 3], skills: {
    q: ['Frost Fan', 'Loose five ice arrows in a fan. Everyone hit is slowed by a third.', I('<path d="M24 42V8M24 8l-4 6M24 8l4 6M24 42L10 14M24 42L38 14M24 42L4 25M24 42l20-17"/>')],
    e: ['Ice Wall', 'Raise a wall of ice for 3.6 seconds. It stops other shots, but yours pass through.', I('<path d="M5 41V24l5-7 5 7v17zM19 41V14l5-8 5 8v27zM33 41V24l5-7 5 7v17z"/>')],
    r: ['Long Winter', 'For 5 seconds you shoot more than twice as fast, and your arrows pierce and slow.', I('<path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19M19 9l5 5 5-5M19 39l5-5 5 5M8 21l7-2-2-7M40 27l-7 2 2 7M40 21l-7-2 2-7M8 27l7 2-2 7"/>')] } },
  tatters: { name: 'Tatters', role: 'Marksman', line: 'A scarecrow who got tired of missing. Longest reach in the garden.', color: '#c79bff', ink: '#341457', stats: [3, 5, 2], skills: {
    q: ['Hornet Jar', 'Lob a jar of hornets. The swarm hurts and slows everyone inside for 3.6 seconds.', I('<path d="M15 16h18v5c4 3 5 6 5 11 0 6-4 9-14 9s-14-3-14-9c0-5 1-8 5-11zM14 10h20v6H14z"/><path d="M19 31h4M27 27h4M26 35h3"/>')],
    e: ['Straw Man', 'Leap back and leave a scarecrow behind. It bursts when destroyed or after 5 seconds.', I('<path d="M24 19v24M8 26h32M12 14h24M17 14c1-7 13-7 14 0"/><path d="M8 26l-2 6M40 26l2 6M24 43l-6 0M24 43h6"/>')],
    r: ['Long Shot', 'Take aim for a second, then fire one enormous shot across the whole map, through every hedge.', I('<circle cx="24" cy="24" r="13"/><path d="M24 4v12M24 32v12M4 24h12M32 24h12"/><circle cx="24" cy="24" r="1.500" fill="currentColor"/>')] } },
};
export const ORDER = ['gnomon', 'fathom', 'flick', 'neva', 'tatters'];
export const ITEM = {
  bomb: ['Boom Gourd', 'Throw it. Big blast, big shove.'], snare: ['Snare Vine', 'Lay a hidden trap that roots a hero.'], boots: ['Winged Boots', 'Run much faster for 5 seconds.'], bark: ['Bark Shield', 'Soaks up 260 damage.'], bell: ['Swap Bell', 'Trade places with a hero in sight and stun them.'],
  giant: ['Giant Seed', 'Grow huge for 10 seconds: more health, more damage.'], comet: ['Pocket Comet', 'Call a comet down where you aim.'],
};
