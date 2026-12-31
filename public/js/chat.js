// Chat with everybody in the room, in the lobby and during a match. In a team match Enter writes to your side, Shift + Enter to all,
// as in Dota. It always travels through the room, also when the match itself runs over a direct line.
import { INFO } from './data.js';
import { MODES } from './rules.js';
import * as snd from './audio.js';
const $ = s => document.querySelector(s), KEEP = 9000;
export class Chat {
  constructor(app) {
    this.app = app; this.all = false; const f = $('#chatf'), i = $('#chatin'), t = $('#talkf'), q = $('#talkin'); f.onsubmit = e => { e.preventDefault(); this.send(i.value, this.all); i.value = ''; this.shut(); }; t.onsubmit = e => { e.preventDefault(); this.send(q.value, true); q.value = ''; };
    i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { i.value = ''; this.shut(); } else if (e.key === 'Tab') { e.preventDefault(); if (this.sides()) { this.all = !this.all; this.label(); } } }); i.addEventListener('blur', () => { if (!$('#chatf').hidden) setTimeout(() => { if (document.activeElement !== i) this.shut(); }, 150); }); $('#chatbtn').onclick = e => { e.currentTarget.blur(); if ($('#chatf').hidden) this.open(false); else this.shut(); }; $('#chatto').onpointerdown = e => { e.preventDefault(); if (this.sides()) { this.all = !this.all; this.label(); } };
  }
  /** Do the people in this match have sides? */
  sides() { const S = this.app.sim; return !!this.app.on && !!MODES[S.mode].team && S.mode !== 'drill'; }
  label() { const all = this.all || !this.sides(); $('#chatto').textContent = all ? 'All' : 'Team'; $('#chatto').classList.toggle('all', all); $('#chatin').placeholder = this.sides() ? 'Enter sends, Tab changes who reads it' : 'Enter sends'; }
  /** Start writing. False when there is nobody to write to. */
  open(all) { if (!this.app.room) return false; this.all = all; this.app.input.k = {}; $('#chatf').hidden = false; $('#chat').classList.add('open'); this.label(); $('#chatin').focus(); return true; }
  shut() { $('#chatf').hidden = true; $('#chat').classList.remove('open'); $('#chatin').blur(); $('#c').focus?.(); }
  send(x, all) { x = x.trim(); if (x) this.app.net.send({ t: 'say', x, to: all || !this.sides() ? 'all' : 'team' }); }
  add(m) {
    const mine = m.from === this.app.seat, li = () => { const e = document.createElement('li'), g = document.createElement('img'), b = document.createElement('b'), s = document.createElement('span'); e.style.setProperty('--c', INFO[m.hero]?.color || '#fff'); g.src = this.app.view.icons[m.hero] || ''; g.alt = ''; b.textContent = m.name + (this.sides() && !m.side ? ' (all)' : ''); s.textContent = m.x; e.append(g, b, s); if (mine) e.className = 'me'; return e; };
    const L = $('#chatlog'), a = li(); L.append(a); while (L.children.length > 30) L.firstChild.remove(); L.scrollTop = 1e6; setTimeout(() => a.classList.add('old'), KEEP); const T = $('#talklog'); T.append(li()); while (T.children.length > 60) T.firstChild.remove(); T.scrollTop = 1e6; if (!mine) snd.play('say');
  }
  clear() { $('#chatlog').replaceChildren(); $('#talklog').replaceChildren(); this.shut(); }
}
