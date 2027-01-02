// The panel of the practice arena and its measurements. What the buttons do is in drill.js; here is only the picture of it.
import { INFO, ORDER, ITEM } from './data.js';
import { DOES } from './drill.js';
import * as snd from './audio.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const WHAT = { stand: 'Stands still', walk: 'Walks up and down', circle: 'Runs around you', away: 'Runs away', attack: 'Attacks you', skills: 'All skills in turn', dodge: 'Dodges with a skill', fight: 'Fights for real', replay: 'Repeats your recording' };
const LAGS = [0, 100, 200, 300, 500];
export class DrillUI {
  constructor(app) { this.app = app; this.s = null; this.on = false; this.reach = true; this.lag = 0; this.zero(); }
  zero() { this.m = { began: 0, landed: 0, missed: 0, last: 0, hits: 0, sum: 0, t: -9, log: [], got: 0 }; }
  send(c, v) { if (c === 'me') this.app.net.send({ t: 'hero', k: v }); snd.play('ui'); this.app.on?.net.send({ t: 'drill', c, v }); }
  begin() {
    const icons = this.app.view.icons, heroes = c => `<div class="hs" data-c="${c}">${ORDER.map(k => `<button data-v="${k}" title="${INFO[k].name}" aria-label="${INFO[k].name}" style="--c:${INFO[k].color}"><img src="${icons[k]}" alt=""></button>`).join('')}</div>`, seg = (c, L) => `<div class="seg" data-c="${c}">${L.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>`, lv = c => `<div class="ln"><span>Level</span>${seg(c, [[1, 1], [6, 6], [10, 10], [14, 14], [20, 20]])}</div>`;
    $('#drill').innerHTML = `<header><b>Practice arena</b><button id="drfold" aria-label="Fold the panel">–</button></header><div class="in">
      <h4>You control<small>Left click any hero to take him over</small></h4><div class="hs" id="crew"></div>
      <h4>Your hero</h4>${heroes('me')}${lv('lvl0')}
      <h4>Opponent</h4>${heroes('foe')}${lv('lvl1')}<div class="ln"><span>How many</span>${seg('n', [[1, 1], [2, 2], [3, 3]])}</div>
      <h4>What the opponent does<small>So does every hero whom nobody controls</small></h4><div class="do" data-c="do">${DOES.map(d => `<button data-v="${d}">${WHAT[d] || ''}</button>`).join('')}</div>
      <h4>Rules</h4><div class="sw"><button data-s="cool">Skills always ready</button><button data-s="life0">You cannot fall</button><button data-s="life1">They cannot fall</button><button data-s="reach">Show attack range</button></div>
      <h4>Treasure for you</h4><div class="its" data-c="item">${Object.keys(ITEM).map(k => `<button data-v="${k}" title="${ITEM[k][0]}" aria-label="${ITEM[k][0]}"><img src="${icons[k]}" alt=""></button>`).join('')}</div>
      <div class="sw"><button data-g="reset"><kbd>Back</kbd>Start again</button><button data-g="gold">Golden sprout</button><button data-g="chest">Treasure on the ground</button><button data-g="rec" id="drrec">Record me</button><button data-g="side">Change sides</button><button data-g="zero">Clear the numbers</button></div>
      <h4>Try it with a slow line</h4>${seg('lag', LAGS.map(v => [v, v ? v + ' ms' : 'Off']))}
      <h4>Listen to a sound</h4><div class="ln"><select id="drsnd" aria-label="Sound">${snd.names.filter(k => k !== 'garden').sort().map(k => `<option value="${k}">${k.replace('.', ': ')}</option>`).join('')}</select><button id="drplay">Play</button></div>
      <button id="drcode" class="ghost">Copy the code for a friend</button></div>`;
    $$('#drill [data-c]').forEach(box => $$('button', box).forEach(b => b.onclick = () => { b.blur(); const c = box.dataset.c, v = b.dataset.v; if (c === 'lag') { this.lag = this.app.direct.lag = +v; snd.play('ui'); this.paint(); return; } this.send(c, /^(lvl|n$)/.test(c) ? +v : v); }));
    $$('#drill [data-s]').forEach(b => b.onclick = () => { b.blur(); const k = b.dataset.s, s = this.s; if (k === 'reach') { this.reach = !this.reach; snd.play('ui'); this.paint(); } else if (s) this.send(k, k === 'cool' ? !s.cool : !s.life[+k[4]]); }); $$('#drill [data-g]').forEach(b => b.onclick = () => { b.blur(); const g = b.dataset.g; if (g === 'zero') { this.zero(); snd.play('ui'); } else { if (g === 'reset') this.zero(); this.send(g); } });
    $('#drplay').onclick = e => { e.currentTarget.blur(); snd.play($('#drsnd').value, 1); }; $('#drsnd').onchange = e => { e.target.blur(); snd.play(e.target.value, 1); };
    $('#drfold').onclick = e => { e.currentTarget.blur(); const f = $('#drill').classList.toggle('fold'); $('#drfold').textContent = f ? '+' : '–'; }; $('#drcode').onclick = async e => { const b = e.currentTarget, t = this.app.room?.code || ''; b.blur(); try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { b.textContent = t; } setTimeout(() => { b.textContent = 'Copy the code for a friend'; }, 2500); };
    this.on = true; $('#drill').hidden = $('#drout').hidden = false; this.zero(); this.paint();
  }
  end() { this.on = false; $('#drill').hidden = $('#drout').hidden = true; this.app.view.ranges = false; }
  state(s) { this.s = s; if (this.on) this.paint(); }
  paint() {
    this.app.view.ranges = this.reach; const s = this.s, S = this.app.sim, me = S?.heroes[this.app.me]; if (!s || !me) return; const L = S.heroes.filter(h => h.dead < 900), E = L.filter(h => h.bot && h.team !== me.team), o = E[0] || L.find(h => h.bot && h !== me) || L.find(h => h !== me), is = { me: me.key, foe: o?.key, lvl0: me.lvl, lvl1: o?.lvl, n: E.length, do: s.do, lag: this.app.direct.lag, item: s.give[0] }, foe = INFO[o?.key || s.foes[0]]; this.who = this.stand();
    $('#crew').innerHTML = L.map(h => { const mine = h === me, man = !mine && !h.bot, t = mine ? `You control ${INFO[h.key].name}` : man ? `${esc(h.name)} plays ${INFO[h.key].name}` : `Control ${INFO[h.key].name}`; return `<button data-id="${h.id}" class="${h.team === me.team ? 'A' : 'B'}${mine ? ' on' : ''}" style="--c:${INFO[h.key].color}" title="${t}" aria-label="${t}" aria-pressed="${mine}"${man ? ' disabled' : ''}><img src="${this.app.view.icons[h.key]}" alt=""></button>`; }).join(''); $$('#crew button').forEach(b => b.onclick = () => { b.blur(); this.app.control(+b.dataset.id); });
    $$('#drill [data-c]').forEach(box => $$('button', box).forEach(b => { const on = String(is[box.dataset.c]) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); })); for (const k of 'qer') $(`#drill .do [data-v=${k}]`).textContent = foe.skills[k][0]; $('#drill .do [data-v=replay]').disabled = !(s.tape > 20);
    const sw = { cool: s.cool, life0: s.life[0], life1: s.life[1], reach: this.reach }; $$('#drill [data-s]').forEach(b => { const v = sw[b.dataset.s]; b.classList.toggle('on', !!v); b.setAttribute('aria-pressed', !!v); }); const r = $('#drrec'), mine = s.rec === this.app.me + 1; r.classList.toggle('rec', !!s.rec); r.textContent = mine ? 'Stop and repeat it' : s.rec ? 'Somebody records' : 'Record me';
  }
  /** Who stands there, and who moves him: when this changes, the panel has to be painted again. */
  stand() { return this.app.me + '|' + this.app.sim.heroes.filter(h => h.dead < 900).map(h => [h.id, h.key, h.lvl, h.team, h.bot, h.name]).join('|'); }
  /** Count what happens. */
  hear(e) {
    const m = this.m, me = this.app.me, S = this.app.sim, t = performance.now() / 1000; if (e.t === 'act' && e.id === me && e.k === 'atk') m.began++; else if (e.t === 'cancel' && e.id === me && e.k === 'atk') { m.began = Math.max(0, m.began - 1); } else if (e.t === 'land' && e.id === me) m.landed++; else if (e.t === 'miss' && e.id === me) m.missed++;
    else if (e.t === 'hurt' && e.src === me && e.id !== me) { if (t - m.t > 2) { m.hits = m.sum = 0; } m.t = t; m.hits++; m.sum += e.amt; m.last = e.amt; m.log.push([t, e.amt]); } else if (e.t === 'hurt' && e.id === me) { m.got = e.amt; }
  }
  frame(dt) {
    if (!this.on || (this.ft = (this.ft || 0) - dt) > 0) return; this.ft = .1; if (this.s && this.who !== this.stand()) this.paint(); const S = this.app.sim, h = S.heroes[this.app.me], m = this.m, t = performance.now() / 1000; while (m.log.length && m.log[0][0] < t - 5) m.log.shift(); let o = null, bd = 1e9; for (const q of S.heroes) if (q.team !== h.team && q.dead <= 0) { const d = S.gap(h, q, 'hero'); if (d < bd) { bd = d; o = q; } }
    const R = S.reach(h), dps = m.log.reduce((a, q) => a + q[1], 0) / 5, fly = Math.max(0, m.began - m.landed - m.missed), L = [['Attacks', `${m.began} begun, ${m.landed} landed${m.missed ? `, ${m.missed} dodged` : ''}${fly ? `, ${fly} on the way` : ''}`], ['Last hit', m.last || '–'], ['In a row', m.hits ? `${m.hits} hits, ${m.sum} damage` : '–'], ['Per second', Math.round(dps) || '–'], ['You took', m.got || '–'], ['Attack range', `${R.toFixed(1)}`], ['Distance', o ? `${Math.max(0, bd).toFixed(1)}, ${bd <= R ? 'in range' : 'too far'}` : '–'], ['They are', o ? [o.froz && 'frozen', o.stun > .14 && 'stunned', o.sleep > 0 && 'asleep', o.root > 0 && 'held', o.slowT > 0 && 'slowed', o.invis > 0 && 'hidden', o.shell > 0 && 'shelled', o.untouch > 0 && 'untouchable'].filter(Boolean).join(', ') || 'fine' : '–']], k = L.join('|'); if (k === this.k) return; this.k = k; $('#drout').innerHTML = `<dl>${L.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  }
}
