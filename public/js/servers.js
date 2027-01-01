// Which server a room plays on. Everybody in the room measures his own way to every server and tells the others, so the host can choose
// one that is fair: short for all, and about the same for all. The host's own computer is on the list too; there he has no way at all.
import { INFO } from './data.js';
import { cityOf, WISH } from './places.js';
import { measure } from './net.js';
import * as snd from './audio.js';
const $ = s => document.querySelector(s), esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), SAME = 15; // a difference nobody feels
export const grade = v => v == null ? 'no' : v <= 60 ? 'g1' : v <= 120 ? 'g2' : v <= 200 ? 'g3' : 'g4';
export class Servers {
  constructor(app) {
    this.app = app; this.found = []; this.key = ''; const shut = () => { $('#servers').hidden = true; }; $('#srvx').onclick = () => { snd.play('ui'); shut(); }; $('#servers').onpointerdown = e => { if (e.target.id === 'servers') shut(); };
    $('#srv').onclick = () => { snd.start(); snd.play('ui'); $('#servers').hidden = false; this.paint(); }; $('#srvagain').onclick = () => { snd.play('ui'); app.net.send({ t: 'again' }); };
  }
  /** What everybody in the room has measured, one row for each server. ms: one number for each player, null: no answer, undefined: not measured yet. */
  rows(r = this.app.room) {
    const P = r.seats.map((s, i) => s && { ...s, i }).filter(Boolean), H = r.seats[r.host], L = [{ c: 'host', name: `${H?.name ?? 'Host'}'s computer`, sub: 'The host has no ping here, everybody else has', ms: P.map(s => s.i === r.host ? 0 : s.line ?? null) }, ...r.srv.map((q, n) => ({ c: q.c, name: cityOf(q), sub: '', ms: P.map(s => s.pg?.[n]) }))];
    const none = P.filter(s => s.i !== r.host && s.line == null).map(s => s.i === this.app.seat ? 'you' : s.name); if (none.length) { L[0].none = true; L[0].sub = `No direct line to ${none.length > 2 ? `${none.length} players` : none.join(' and ')}. Until there is one, the match runs in ${cityOf(r.srv.find(q => q.c === r.at))}`; } for (const q of L) { const ok = q.ms.every(v => v != null); q.worst = ok ? Math.max(...q.ms) : null; q.gap = ok && P.length > 1 ? q.worst - Math.min(...q.ms) : null; q.cost = ok ? q.worst + Math.max(0, (q.gap || 0) - SAME) * 1.5 : 1e9; q.on = r.set.run === 'server' ? q.c === r.at : q.c === 'host'; }
    const best = P.length > 1 && L.every(q => q.c === 'host' || q.cost < 1e9 || q.ms.some(v => v !== undefined)) ? [...L].sort((a, b) => a.cost - b.cost)[0] : null; if (best && best.cost < 1e9) best.best = true; const [h, ...S] = L; return { P, L: [h, ...S.sort((a, b) => (a.worst ?? 1e9) - (b.worst ?? 1e9))] };
  }
  /** The room was described. */
  room(r) {
    const e = $('#srv'); e.hidden = !r || r.drill || !r.srv.length; if (!r) { this.key = ''; this.busy = false; $('#servers').hidden = true; return; } if (e.hidden) return; const k = r.srv.map(q => q.c).join(); if (k !== this.key) { this.key = k; this.test(); }
    const { L } = this.rows(r), on = L.find(q => q.on) || L[0], host = this.app.isHost(); e.innerHTML = `<span>Server</span><b>${esc(on.none ? cityOf(r.srv.find(q => q.c === r.at)) : on.name)}</b><i>${this.going ? 'Moving…' : host ? 'Change' : 'See pings'}</i>`; if (!$('#servers').hidden) this.paint();
  }
  /** My own way to all of them; the room tells the others. */
  async test() { if (this.busy || !this.app.room || this.app.on) return; this.busy = true; const r = this.app.room, p = await measure(r.srv); this.busy = false; if (this.app.room?.srv.length === p.length) this.app.net.send({ t: 'pings', p }); }
  /** Everybody is on the way to another server, or could not go. */
  move(on, lost) { this.going = on; if (lost) this.app.ui.banner('That server did not answer. The room stays where it is'); if (lost) setTimeout(() => this.app.ui.banner(''), 3500); if (this.app.room) this.room(this.app.room); }
  paint() {
    const r = this.app.room; if (!r) return; const { P, L } = this.rows(r), host = this.app.isHost() && !r.busy, me = this.app.seat, head = P.map(s => `<th class="${s.i === me ? 'me' : ''}"><img src="${this.app.view.icons[s.hero]}" alt="" style="--c:${INFO[s.hero].color}"><span>${esc(s.i === me ? 'You' : s.name)}</span></th>`).join('');
    const cell = v => `<td class="${grade(v)}">${v === undefined ? '…' : v ?? '–'}</td>`; $('#srvt').innerHTML = `<thead><tr><th>Server</th>${head}${P.length > 1 ? '<th class="gap">Difference</th>' : ''}</tr></thead><tbody>` + L.map(q => `<tr data-c="${q.c}" class="${q.on ? 'on' : ''}"><th><button ${host ? '' : 'disabled'} aria-pressed="${q.on}"><b>${esc(q.name)}</b>${q.on ? '<em class="now">Chosen</em>' : ''}${q.best ? '<em>Recommended</em>' : ''}${q.sub ? `<small>${esc(q.sub)}</small>` : ''}</button></th>${q.ms.map(cell).join('')}${P.length > 1 ? `<td class="gap">${q.gap ?? (q.ms.includes(undefined) ? '…' : '–')}</td>` : ''}</tr>`).join('') + '</tbody>';
    $('#srvnote').textContent = !this.app.isHost() ? `${r.seats[r.host]?.name ?? 'The host'} chooses the server. Milliseconds there and back.` : P.length < 2 ? 'Once your friends are here, you see their pings too. Milliseconds there and back.' : 'Milliseconds there and back. Low is fast, a small difference is fair.'; if (host) $('#srvt').querySelectorAll('tbody tr').forEach(t => { t.onclick = () => { if (this.going || t.classList.contains('on')) return; snd.play('ui'); this.app.net.send({ t: 'server', c: t.dataset.c }); }; });
  }
}
