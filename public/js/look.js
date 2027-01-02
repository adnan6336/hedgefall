// Whoever I have clicked on, as in Dota: his skills with their levels and cooldowns, the treasure he carries and what works on him
// right now, friend or foe. A click on his picture at the top also takes the camera there. Nothing is told about somebody I cannot see.
import { INFO, ITEM } from './data.js';
import { OPENS } from './rules.js';
import { lookOut, lookIn } from './wire.js';
import * as snd from './audio.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, tog = (e, c, on) => { if (e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); };
const STATE = [[h => h.froz, 'Stopped in time'], [h => h.stun > 0, 'Stunned'], [h => h.sleep > 0, 'Asleep'], [h => h.root > 0, 'Held in place'], [h => h.slowT > 0, 'Slowed'], [h => h.guard > .1, 'Protected'], [h => h.shell > 0, 'In his shell'], [h => h.bub > 0, 'Bubble Brew'], [h => h.winter > 0, 'Long Winter'], [h => h.canopy > 0, 'Great Canopy'], [h => h.burnT > 0, 'Burning']];
const THING = { mob: () => 'Creep', gold: () => 'Golden sprout', troop: o => o.bow ? 'Soldier with a bow' : 'Soldier', tower: o => o.tier === 2 ? 'Heart' : 'Tower', decoy: o => o.kind === 'turret' ? 'Little Helper' : 'Straw Man' };
export class Look {
  constructor(app) { this.app = app; this.f = null; this.last = []; this.t = 0; }
  begin() { this.set(null); this.last = []; }
  /** Can I see this hero right now? */
  seen(h) { return this.app.view.seen(h); }
  /** A left click in the garden: on somebody, or on the ground, which puts the panel away. */
  click(x, y) {
    const { sim: S, view: V } = this.app, me = S.heroes[this.app.me], L = S.heroes.filter(h => h.dead <= 0 && this.seen(h)).map(h => ({ k: 'hero', id: h.id, x: h.x, z: h.z, r: h.r, y: h.giant > 0 ? 2.7 : 1.95 }));
    for (const f of this.app.foes()) if (THING[f.k]) L.push(f); for (const t of S.towers) if (t.alive && t.team === me.team) L.push({ k: 'tower', id: t.id, x: t.x, z: t.z, r: t.r, y: t.tier === 2 ? 2 : 2.7 }); for (const t of S.troops) if (t.hp > 0 && t.team === me.team) L.push({ k: 'troop', id: t.id, x: t.x, z: t.z, r: .42, y: .9 });
    const f = V.under(x, y, L); if (this.app.drill?.on && f?.k === 'hero' && f.id !== this.app.me && this.app.control(f.id)) return; /* in the practice arena he is mine now */ if (f || this.f) snd.play('ui', .6); this.set(f && !(f.k === 'hero' && f.id === this.app.me) ? { k: f.k, id: f.id } : null);
  }
  /** His picture at the top was clicked: show him, and go there. */
  go(id) {
    const { sim: S, view: V, ui } = this.app, h = S.heroes[id]; snd.play('ui'); if (id === this.app.me) { this.set(null); V.home(true); return; } this.set({ k: 'hero', id });
    const at = this.seen(h) || h.dead > 0 ? h : this.last[id]; if (at) V.look(at.x, at.z, true); if (at !== h) ui.toast(`${h.name} is out of sight`, at ? 'This is where you saw him last' : 'You have not seen him yet', '');
  }
  set(f) {
    const a = this.f, same = a && f ? a.k === f.k && a.id === f.id : a === f; if (same) return; this.f = f; this.t = 0; if (!f) this.app.view.stay = false; const S = this.app.sim; if (this.app.on) this.app.on.watch(f?.k === 'hero' ? f.id : -1); this.app.ui.sc?.forEach((e, i) => e.classList.toggle('look', f?.k === 'hero' && f.id === i)); this.app.ui.tip(null);
    const e = $('#who'); e.hidden = !f; if (!f) return; const hero = f.k === 'hero', h = hero ? S.heroes[f.id] : this.find(), T = S.team, mine = h && (hero || f.k !== 'decoy' ? h.team : S.heroes[h.owner].team) === S.heroes[this.app.me].team; if (!h) { this.set(null); return; }
    const c = hero ? INFO[h.key].color : '#ffd45c'; e.style.setProperty('--c', c); e.className = hero ? '' : 'thing'; const side = (hero || h.team !== undefined || f.k === 'decoy') ? mine ? T ? 'Your team' : 'Yours' : 'Opponent' : '';
    e.innerHTML = `<header>${hero ? `<img src="${this.app.ui.icons[h.key]}" alt="">` : ''}<div><b>${hero ? esc(h.name) : THING[f.k](h)}</b><span>${hero ? (h.name === INFO[h.key].name ? '' : INFO[h.key].name + ' · ') + INFO[h.key].role : ''}${side ? `<i class="${mine ? 'A' : 'B'}">${side}</i>` : ''}</span></div>${hero ? '<em class="lv"></em>' : ''}<button aria-label="Close">×</button></header><div class="hp"><i></i><span></span></div>`
      + (hero ? `<div class="sks">${['q', 'e', 'r'].map(s => `<div class="k" data-skill="${h.key}.${s}"><span class="ic">${INFO[h.key].skills[s][2]}<i class="cd"></i><em></em></span><u class="pips">${'<i></i>'.repeat(4)}</u><small></small></div>`).join('')}<div class="k it"><span class="ic"><img alt="" hidden></span><small></small></div></div><ul class="fx"></ul>` : '');
    e.querySelector('button').onclick = () => { snd.play('ui'); this.set(null); }; const q = s => e.querySelector(s); this.e = { e, hp: q('.hp i'), hpt: q('.hp span'), lv: q('.lv'), k: [...e.querySelectorAll('.k:not(.it)')], it: q('.it'), on: q('.fx') }; this.paint();
  }
  find() { return this.app.sim.find(this.f); }
  /** What he can do right now: { cd, item, on }, or null when nobody can know. */
  now(h) { if (!this.app.on) return lookIn(lookOut(h)); const p = h.peek, age = p ? performance.now() / 1000 - p.at : 9; if (age > 1.5) return null; return { item: p.item, cd: Object.fromEntries(Object.entries(p.cd).map(([k, v]) => [k, Math.max(0, v - age)])), on: p.on }; }
  paint() {
    const S = this.app.sim, f = this.f, E = this.e, hero = f.k === 'hero', h = hero ? S.heroes[f.id] : this.find(); if (!h) { this.set(null); return; } const live = !hero || h.dead > 0 || this.seen(h), part = this.app.on && (f.k === 'troop' || f.k === 'mob' || f.k === 'gold' || f.k === 'decoy'); // online only their share of health is known
    tog(E.e, 'blind', !live); const k = Math.max(0, h.hp / (h.max || h.hp || 1)); E.hp.style.transform = `scaleX(${k.toFixed(3)})`; put(E.hpt, !live ? 'Out of sight' : hero && h.dead > 0 ? h.dead > 900 ? 'Out of this match' : `Back in ${Math.ceil(h.dead)} s` : part ? `${Math.round(k * 100)}%` : `${Math.max(0, Math.round(h.hp))} / ${Math.round(h.max || h.hp)}`); if (!hero) return;
    put(E.lv, String(h.lvl)); const N = live ? this.now(h) : null;
    ['q', 'e', 'r'].forEach((s, i) => { const b = E.k[i], n = S.known(h, s), c = N ? N.cd[s] : 0, m = S.sk(h, s).c; b.dataset.lvl = h.lvl; b.dataset.rank = n; tog(b, 'shut', !n); tog(b, 'wait', n && c > 0); tog(b, 'dunno', n && !N); b.querySelector('.cd').style.setProperty('--p', (c > 0 ? c / m * 100 : 0).toFixed(0) + '%'); put(b.querySelector('em'), c > 0 && n ? c < 1 ? c.toFixed(1) : String(Math.ceil(c)) : ''); [...b.querySelector('.pips').children].forEach((p, j) => tog(p, 'on', j < n)); put(b.querySelector('small'), !n ? h.lvl < OPENS[s] ? `From level ${OPENS[s]}` : 'Not learned' : !N ? '?' : c > 0 ? 'Cooldown' : 'Ready'); });
    const it = N?.item || '', im = E.it.querySelector('img'); if (this.item !== it || im.hidden !== !it) { this.item = it; im.hidden = !it; if (it) { im.src = this.app.ui.icons[it]; E.it.dataset.item = it; } else delete E.it.dataset.item; tog(E.it, 'has', it); } put(E.it.querySelector('small'), it ? ITEM[it][0] : N ? 'No treasure' : '?');
    const on = [...(N?.on || []).map(([n, t]) => `<li><img src="${this.app.ui.icons[n]}" alt="">${ITEM[n][0]}<b>${Math.ceil(t)} s</b></li>`), ...(live && h.dead <= 0 ? STATE.filter(([is]) => is(h)).map(q => `<li class="st">${q[1]}</li>`) : [])].join(''); if (this.onK !== on || !E.on.childElementCount && on) { this.onK = on; E.on.innerHTML = on; }
  }
  frame(dt) {
    const { sim: S, view: V } = this.app; for (const h of S.heroes) if (h.dead <= 0 && this.seen(h)) { const q = this.last[h.id] ||= {}; q.x = h.x; q.z = h.z; } const f = this.f; V.picked = null; if (!f) return; const o = f.k === 'hero' ? S.heroes[f.id] : this.find(); if (!o) { this.set(null); return; }
    if (f.k !== 'hero' || o.dead <= 0 && this.seen(o)) V.picked = { k: f.k, id: f.id, x: o.x, z: o.z, r: o.r || .5 }; if ((this.t -= dt) <= 0) { this.t = .1; this.paint(); }
  }
}
