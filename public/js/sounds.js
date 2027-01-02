// Which sound belongs to what happens. Every hero sounds like what he carries, and a sound comes from where it happens: left or
// right on the screen, near or far. Volumes are here, so the mix can be changed without touching the recordings.
import { play } from './audio.js';
const AIR = { gnomon: 'swing.heavy', fathom: 'swing.heavy', flick: 'swing.dagger', rollo: 'swing.fist', digby: 'swing.drill', saffi: 'swing.blade' }; // the weapon through the air
const HIT = { gnomon: 'hit.heavy', fathom: 'hit.heavy', flick: 'hit.blade', neva: 'hit.arrow', tatters: 'hit.bullet', rollo: 'hit.fist', wick: 'hit.fire', morel: 'hit.spore', digby: 'hit.heavy', saffi: 'hit.blade' };
const DRIP = { wick: 'ember', fathom: 'hit.spore', tatters: 'hit.spore', morel: 'hit.spore', saffi: 'hit.blade', flick: 'hit.blade' }; // damage that comes in small pieces
const SHOT = { arrow: 'bow', shot: 'gun', anchor: 'chain', tongue: 'tongue', ember: 'ember', spore: 'spore', fire: 'fire', disc: 'ring', cart: 'cart' };
const BLAST = { fire: 'boom', flare: 'fwoosh', quake: 'quake', shell: 'shell', dig: 'digout', puff: 'sleep', cart: 'boom' };
const HEAVY = new Set(['gnomon', 'fathom', 'rollo']), REACH = 21;
export class Sounds {
  constructor(app) { this.app = app; this.air = {}; }
  /** Play k as heard from the middle of the screen. own: it is about my hero, so I always hear it well. */
  at(k, x, z, v = 1, own = false, o = {}) {
    if (!k) return null; if (x === undefined) return play(k, v, o); const f = this.app.view.focus, dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz), far = Math.min(1, d / REACH); if (far >= 1 && !own) return null;
    const g = (1 - far) ** 1.4; return play(k, v * (own ? Math.max(.75, g) : g), { pan: dx / 13, far: own ? Math.min(.2, far) : far, ...o });
  }
  /** A foot comes down (view.js says when). Nobody hears somebody he cannot see. */
  step(i) {
    const S = this.app.sim, h = S.heroes[i], V = this.app.view.heroes[i], me = i === this.app.me; if (!h || !me && !V.vis || h.dead > 0 || h.under) return; const green = S.inGrass?.(h);
    this.at(green ? 'step.grass' : HEAVY.has(h.key) ? 'step.heavy' : 'step.stone', V.x, V.z, me ? .8 : .55, false, { gap: .06 }); if (green && Math.random() < .35) this.at('rustle', V.x, V.z, me ? .7 : .5);
  }
  on(e) {
    const S = this.app.sim, my = this.app.me, me = S.heroes[my], H = e.id !== undefined ? S.heroes[e.id] : null; let x = e.x, z = e.z; if (x === undefined) { const o = e.t.startsWith('tw') ? S.towers[e.i] : e.t === 'trhit' ? S.troops.find(t => t.id === e.i) : e.t === 'fuse' ? S.gourds[e.i] : e.t === 'gate' ? null : H; if (o) { x = o.x; z = o.z; } }
    const mine = e.id === my, by = e.src === my, P = (k, v = 1, o) => this.at(k, x, z, v, mine || by, o), from = e.src >= 0 ? S.heroes[e.src]?.key : '';
    switch (e.t) {
      // blows and shots
      case 'act': if (e.k === 'atk') { if (AIR[H.key]) this.air[e.id] = P(AIR[H.key], mine ? .85 : .6, { at: Math.max(0, (e.wind || 0) - .08) }); } else if (H.key === 'tatters' && e.k === 'r') P('aim', 1); else if (H.key === 'gnomon' && e.k === 'e') P('sweep', .9, { at: .16 }); else if (H.key === 'rollo' && e.k === 'r') P('lob', 1, { r: .7 }); break;
      case 'cancel': if (e.k === 'atk') { this.air[e.id]?.stop(); this.air[e.id] = null; } break;
      case 'hurt': { if (!e.amt) break; if (e.dot) { if (mine || by) P(DRIP[from] || 'hit.spore', .28, { gap: .16 }); break; } const v = mine || by ? 1 : .55; P(e.crit ? 'crit' : HIT[from] || 'hit.arrow', v); if (mine) P('hurt.me', .8, { gap: .12 }); break; }
      case 'shoot': P(SHOT[e.kind], mine ? 1 : .75); break; case 'longshot': this.at('big', x, z, 1, true); break; case 'fan': P('fan', .9); break; case 'cut': P('hit.blade', .8, { r: 1.12 }); break; case 'lob': break; case 'pew': P('pew', .6); break;
      case 'clank': P('clank'); break; case 'hooked': P('hooked'); break; case 'deflect': P('deflect', .9); break; case 'block': P('block', .8); break; case 'bonk': P('bonk'); break; case 'discturn': P('ring', .45, { r: 1.2 }); break;
      // skills
      case 'skip': case 'zip': case 'shove': P('dash'); break; case 'clock': P('tick'); break; case 'dome': P('dome'); break; case 'bubbles': P('bubble'); break; case 'whirl': P('whirl'); break; case 'vanish': P('vanish', e.on ? 1 : .6); break; case 'ghost': P('vanish', 1, { r: .8 }); break;
      case 'icewall': P('ice'); break; case 'winter': if (e.on !== false) P('winter'); break; case 'icebreak': P('crack', .9); break; case 'froz': if (e.on) P('frozen', .7, { gap: .1 }); break; case 'jar': P('jar'); break; case 'straw': P('straw'); break; case 'flare': P('flare'); break; case 'firewave': P('fwoosh', 1); break;
      case 'ring': case 'bloom': P('grow'); break; case 'sleep': P('sleep', .5, { gap: .2 }); break; case 'roll': P('roll'); break; case 'shell': if (e.on) P('shell'); break; case 'dig': P('dig'); break; case 'spin': P('ring', 1, { r: .85 }); break; case 'suns': P('ring', 1); P('sweep', .7); break; case 'decoy': if (e.kind === 'turret') P('build'); break; case 'stun': P('stun', mine || by ? .8 : .4, { gap: .15 }); break;
      case 'blast': P(BLAST[e.kind], e.kind === 'puff' ? .8 : 1); break; case 'boom': P('boom', 1, { gap: .07 }); break; case 'comet': if (this.app.view.ours(e.id)) P('comet', .9); /* nobody else is warned */ break; case 'fury': if (e.on) P('fury'); break; case 'giant': if (e.on) P('giant'); break;
      // the garden
      case 'pot': P('pot', .9); break; case 'fuse': P('fuse', .7); break; case 'crack': P('chestcrack'); break; case 'wreck': P('wreck'); break; case 'mobhurt': P('squeak', .8); break; case 'mobdie': P('mobdie', .8); break; case 'bite': P('bite', .7); break; case 'xp': if (mine) play('seed', .75, { gap: .05 }); break;
      case 'chest': P('chest'); break; case 'got': if (mine) P('item'); break; case 'pear': P('heal'); P('bite', .6); break; case 'flask': P('flask'); break; case 'well': P('well'); break; case 'gate': play('gate', .5); break; case 'swap': P('swap', 1); break; case 'gold': play('gold', .8); break; case 'snare': P('snare', .8); break; case 'snap': P('snap'); break; case 'barkon': P('bark'); break; case 'barkoff': P('bark', .7, { r: .8 }); break;
      // soldiers and towers
      case 'trhit': P(e.bow ? 'bow' : 'soldiers', .3, { gap: .09 }); break; case 'trhurt': if (by) P(HIT[from], .7); break; case 'trdie': P('wood', .6); break; case 'twshoot': P('orb', .75); break; case 'twhurt': if (by) { P(HIT[from], .7); P('stone', .7); } break; case 'twdown': this.at('fall', x, z, 1, true); break; case 'wave': if (e.n % 5 === 1) play('horn', e.n === 1 ? .7 : .3); break;
      // the match
      case 'level': if (mine) play('level', .9); break; case 'learn': if (mine) play('item', .7); break; case 'ko': if (e.by === my) play('ko'); else if (mine) play('dead'); else P('down', .9); break; case 'spawn': if (mine) play('spawn', .9); break; case 'last': play('horn', .8); break; case 'wipe': play(e.win === me.team ? 'level' : 'dead', 1); break; case 'shut': case 'nope': if (mine) play('no', .9); break;
    }
  }
}
