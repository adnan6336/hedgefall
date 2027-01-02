// Everybody's numbers in this match, shown while Tab is held down. Alone they come from the match itself; in a room they arrive
// once a second ('st', see room.js), together with how long everybody's line is.
import { INFO, MODE } from './data.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), num = v => Math.round(v || 0).toLocaleString('en');
const COLS = [['lvl', 'Level'], ['kills', 'Takedowns'], ['deaths', 'Falls'], ['assists', 'Assists'], ['creeps', 'Creeps'], ['dealt', 'Damage'], ['healed', 'Healing']];
/** How good a line is: 3 bars, 2 or 1. */
export const bars = ms => ms < 90 ? 3 : ms < 180 ? 2 : 1;
export class Board {
  constructor(app) { this.app = app; this.pin = false; this.key = ''; this.t = 0; for (const s of ['#score', '#clock']) $(s).addEventListener('click', e => { if (!e.target.closest('.sc')) this.pin = !this.pin; }); } // with a finger: tap the clock at the top
  /** What the room knows and my own screen cannot: [damage, healing, assists, creeps, ping] of every hero. */
  take(L) { const S = this.app.sim; if (S && Array.isArray(L)) L.forEach((q, i) => { const h = S.heroes[i]; if (h && q) { h.dealt = q[0]; h.healed = q[1]; h.assists = q[2]; h.creeps = q[3]; h.ms = q[4]; } }); this.t = 0; }
  line(h) { // the last column
    if (h.bot) return ['bot', 'Computer']; const on = this.app.on, ms = h.id === this.app.me ? on.net.rtt : h.ms; if (h.id === this.app.me ? on.net.hosting && !ms : ms === 0) return ['b3', 'Host']; if (ms === null || ms === undefined) return ['bot', '…']; if (ms < 0) return ['bot', 'Away']; return ['b' + bars(ms), `${Math.round(ms)} ms`];
  }
  frame(dt, held) {
    const S = this.app.sim, show = (held || this.pin) && this.app.state === 'play' && S.mode !== 'drill', e = $('#board'); if (e.hidden === show) { e.hidden = !show; this.t = 0; } if (!show || (this.t -= dt) > 0) return; this.t = .25;
    const me = S.heroes[this.app.me], by = (a, b) => b.kills - a.kills || a.deaths - b.deaths || (b.dealt || 0) - (a.dealt || 0), G = S.team ? [me.team, 1 - me.team].map(t => S.heroes.filter(h => h.team === t).sort(by)) : [[...S.heroes].sort(by)], live = !!this.app.on, key = [G.map(L => L.map(h => h.id + h.key + h.name).join()).join('|'), live].join(); if (key !== this.key) { this.key = key; this.build(G, live); }
    for (const h of S.heroes) { const r = this.rows[h.id]; for (const [k] of COLS) this.set(r[k], num(h[k])); this.set(r.back, h.dead > 0 ? h.dead > 900 ? 'Out' : `Back in ${Math.ceil(h.dead)}` : ''); r.tr.classList.toggle('dead', h.dead > 0); if (live) { const [c, t] = this.line(h); this.set(r.ping, t); if (r.ping.className !== 'ping ' + c) r.ping.className = 'ping ' + c; } }
    if (S.team) G.forEach((L, i) => this.set(this.sums[i], String(L.reduce((s, h) => s + h.kills, 0))));
  }
  set(e, t) { if (e.textContent !== t) e.textContent = t; }
  build(G, live) {
    const S = this.app.sim, T = S.team, me = this.app.me, icons = this.app.ui.icons, head = (i) => `<tr class="hd ${T ? i ? 'B' : 'A' : ''}"><th>${T ? `<b>${i ? 'The other team' : 'Your team'}</b><em></em>` : `<b>${MODE[S.mode][0]}</b>`}</th>${COLS.map(c => `<th class="${c[0]}">${c[1]}</th>`).join('')}${live ? '<th>Ping</th>' : ''}</tr>`;
    $('#board').innerHTML = `<table>${G.map((L, i) => `<tbody>${head(i)}${L.map(h => `<tr data-i="${h.id}" class="${h.id === me ? 'me' : ''}" style="--c:${T ? i ? '#ff5247' : '#46a6ff' : INFO[h.key].color}"><td class="who"><img src="${icons[h.key]}" alt=""><span><b>${esc(h.name)}${h.id === me ? ' (you)' : ''}</b><small>${h.name === INFO[h.key].name ? '' : INFO[h.key].name}</small></span><i></i></td>${COLS.map(c => `<td class="${c[0]}"></td>`).join('')}${live ? '<td class="ping"></td>' : ''}</tr>`).join('')}</tbody>`).join('')}</table>`;
    this.rows = {}; for (const tr of document.querySelectorAll('#board tr[data-i]')) this.rows[tr.dataset.i] = { tr, back: tr.querySelector('i'), ping: tr.querySelector('.ping'), ...Object.fromEntries(COLS.map(([k]) => [k, tr.querySelector('.' + k)])) }; this.sums = [...document.querySelectorAll('#board .hd em')];
  }
}
