// What the heroes say, and when. A hero who comments on everything is a nuisance, so it goes as in Dota 2: each occasion has a chance and
// a rest, the more important line wins, and a hero never talks over himself. My own hero is heard clearly; the others only when I can
// see them, from where they stand. While mine speaks, sounds and music step back a little. The recordings: tools/voice.
import { LINES, VOICES } from './voices.js';
import { fetchVoice, speak, voicesOn } from './audio.js';
const NO = Object.fromEntries(LINES.map((k, i) => [k, i])), REACH = 19, now = () => performance.now() / 1000;
/** p: how important · c: chance · rest: seconds since his last words · again: seconds until he may say the same words once more · wait: seconds before he begins */
const RULE = {
  shout: { p: 1, c: .22, rest: 6, again: 6 }, hurt: { p: 1, c: .3, rest: 3, again: 9 },
  q: { p: 2, c: .4, rest: 7, again: 24 }, e: { p: 2, c: .45, rest: 7, again: 24 }, find: { p: 3, c: .7, rest: 4, again: 30, wait: .35 },
  r: { p: 4, c: 1, rest: 0, again: 8 }, back: { p: 4, c: 1, rest: 0, again: 8, wait: .25 }, kill: { p: 5, c: 1, rest: 0, again: 0, wait: .8 }, fall: { p: 7, c: 1, rest: 0, again: 0, wait: .05 }, pick: { p: 6, c: 1, rest: 0, again: 0 }, win: { p: 8, c: 1, rest: 0, again: 0, wait: 1.2 } };
export class Talk {
  constructor(app) { this.app = app; this.reset(); this.log = null; }
  reset() { for (const q of this.on_ || []) q.h?.stop(); this.on_ = []; this.last = {}; this.said = {}; this.turn = {}; this.busy = 0; }
  /** Everybody quiet. */
  hush() { this.reset(); clearTimeout(this.soon); }
  words(key, k) { return VOICES[key][NO[k]][3]; }
  /** A hero has been chosen. While somebody leafs through them, only the one he stays at speaks. */
  pick(key, at = .12) { this.hush(); this.chosen = key; fetchVoice(key); this.soon = setTimeout(() => { if (this.chosen === key) this.say({ who: 'menu', key, k: 'pick', own: true }); }, at * 1000); this.hello = [key, now()]; }
  /** A match begins: fetch who takes part, mine first. */
  begin(S, me) { this.hush(); const mine = S.heroes[me].key, H = this.hello; fetchVoice(mine); setTimeout(() => { if (this.app.sim === S) for (const h of S.heroes) fetchVoice(h.key); }, 1500); if (this.app.sim?.mode !== 'drill' && !(H && H[0] === mine && now() - H[1] < 25)) this.soon = setTimeout(() => this.say({ who: me, key: mine, k: 'pick', own: true }), 900); this.hello = null; }
  /** The match is over: the winner has the last word. */
  end(S, me) { const team = S.team, won = team ? S.win === S.heroes[me].team : S.win === me, L = S.heroes.filter(h => team ? h.team === S.win : h.id === S.win), h = won ? S.heroes[me] : L.sort((a, b) => b.kills - a.kills)[0]; this.hush(); if (h) this.say({ who: h.id, key: h.key, k: 'win', own: true }); }
  /** One of his twelve lines, whatever else is going on (model room, settings). */
  show(key, k) { this.hush(); this.say({ who: 'show', key, k, own: true, wait: 0 }); }
  /** What happened, see sim.js. sure: no chance and no rest, as in the model room. */
  on(e, sure) {
    const S = this.app.sim, h = S.heroes[e.id]; if (!h) return; let k = null;
    switch (e.t) {
      case 'act': k = e.k === 'atk' ? 'shout' : RULE[e.k] ? e.k : null; break; case 'spawn': k = 'back'; break; case 'chest': case 'got': k = 'find'; break;
      case 'hurt': if (!e.dot && h.hp > 0 && e.amt > h.max * .07) k = 'hurt'; break;
      case 'ko': { this.tell(h, 'fall', sure); const by = S.heroes[e.by]; if (by && by !== h && !sure) this.tell(by, 'kill', false, e.id === this.app.me ? VOICES[h.key][NO.fall][2] + .25 : 0); return; }
    }
    if (k) this.tell(h, k, sure);
  }
  tell(h, k, sure, late = 0) {
    const A = this.app, own = h.id === A.me, R = RULE[k], t = now(), last = this.last[h.id] ?? -99, name = h.id + k; if (!voicesOn()) return;
    if (!sure) { if (Math.random() > R.c * (own || R.p > 3 ? 1 : .5) || R.rest && t - last < R.rest /* what matters may cut in */ || t - (this.said[name] ?? -99) < R.again) return; if (!own && R.p < 4 && t - this.busy < 3) return; }
    let v = 1, pan = 0, far = 0; if (!own && !late) { const q = A.view.heroes[h.id], f = A.view.focus, dx = h.x - f.x, d = Math.hypot(dx, h.z - f.z) / REACH; if (d >= 1 || k !== 'fall' && !q?.vis) return; /* who cannot be seen does not give himself away */ v = .85 * (1 - d) ** .9; pan = dx / 15; far = d * .6; }
    const two = k === 'kill' && (this.turn[h.id] = !this.turn[h.id]) ? 'kill2' : k; this.say({ who: h.id, key: h.key, k: two, own: own || late > 0, v, pan, far, wait: late || undefined, p: R.p });
  }
  say({ who, key, k, own, v = 1, pan = 0, far = 0, wait, p }) {
    const R = RULE[k] || RULE.kill, t = now(), at = wait ?? R.wait ?? 0, sec = VOICES[key][NO[k]][2]; p ??= R.p; this.on_ = this.on_.filter(q => q.end > t);
    for (const q of this.on_) if (q.who === who) { if (q.p >= p) return; q.h?.stop(); q.off = true; } // his own words: the more important ones win
    this.on_ = this.on_.filter(q => !q.off); const others = this.on_.filter(q => !q.own); if (!own) { if (others.length + (this.on_.length > others.length ? 1 : 0) >= 2) { const w = others.sort((a, b) => a.p - b.p)[0]; if (!w || w.p >= p) return; w.h?.stop(); w.off = true; this.on_ = this.on_.filter(q => !q.off); } this.busy = t + at; }
    const q = { who, p, own, end: t + at + sec, h: null, off: false }; this.on_.push(q); this.last[who] = t + at + sec; this.said[who + k.replace('kill2', 'kill')] = t; this.log?.push([who, key, k, +v.toFixed(2), own]); speak(key, NO[k], { v, pan, far, at, duck: own }).then(h => { q.h = h; if (q.off) h?.stop(); if (!h) q.end = 0; });
  }
}
