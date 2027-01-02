// The settings sheet: one place, reached from the menu, from the match and from the pause screen. Everything is remembered.
import { ACTIONS, PRESETS, keyName } from './input.js';
import { ORDER } from './data.js';
import * as snd from './audio.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const EDGE = { off: 0, slow: 14, mid: 22, fast: 32 }, CAST = { hold: 'Hold the key and you see how far a skill goes and what it touches. Let go to use it. A quick tap works at once.', now: 'A skill goes off the moment you press its key, towards the pointer.', click: 'Press the key, then click where it should go, as Dota does. A right click puts it away.' };
const SHUT = ['Escape', 'F1', 'F3', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight']; // keys that keep their own job
export class Settings {
  constructor(app, store) {
    this.app = app; this.store = store; const g = (k, d) => store.get(k, d), I = app.input; this.preset = g('scheme', 'arrows') in PRESETS ? g('scheme', 'arrows') : 'arrows';
    I.keys = { ...PRESETS[this.preset], ...g('keys.' + this.preset, {}) }; I.cast = g('cast', 'hold') in CAST ? g('cast', 'hold') : 'hold'; I.arrows = g('arrowkeys', 'walk'); this.asks = null;
  }
  wire() {
    const { app, store } = this, I = app.input, V = app.view, B = document.body;
    const seg = (id, k, d, fn) => { const L = $$(id + ' button'), show = v => L.forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); }), put = (v, first) => { show(v); fn(v, first); }; L.forEach(b => b.onclick = () => { b.blur(); snd.start(); snd.play('ui'); store.set(k, b.dataset.v); put(b.dataset.v); }); let v = store.get(k, d); if (!L.some(b => b.dataset.v === v)) v = d; put(v, true); return x => { store.set(k, x); put(x); }; };
    const tog = (id, k, d, fn) => { const b = $(id); let v = store.get(k, d); const s = () => { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); fn(v); }; b.onclick = () => { b.blur(); v = !v; store.set(k, v); snd.start(); s(); }; s(); };
    seg('#ctrl', 'scheme', 'arrows', (v, first) => { this.preset = v; I.keys = { ...PRESETS[v], ...store.get('keys.' + v, {}) }; if (!first) this.keys(); }); seg('#castm', 'cast', 'hold', (v, first) => { I.cast = v; I.armed = null; $('#castt').textContent = CAST[v]; if (!first) app.help(); }); seg('#arrowk', 'arrowkeys', 'walk', v => { I.arrows = v; });
    seg('#autom', 'autoattack', 'on', (v, first) => { I.next = v === 'on'; $('#autot').textContent = I.next ? 'When your target falls, your hero goes on to the next enemy, creep or tower close by. Right click the ground to stop him.' : 'When your target falls, your hero stops and waits for you.'; if (!first) app.help(); });
    seg('#learnm', 'learn', 'me', v => { app.autoUp = v === 'auto'; $('#learnt').textContent = app.autoUp ? 'Your hero gives out his skill points by himself, evenly.' : 'A + appears over the skills you can raise. Click it, or hold Shift and press the key of the skill.'; });
    seg('#followm', 'follow', 'yes', v => { V.follow = v === 'yes'; $('#followt').textContent = V.follow ? 'You can still look around. When you let go and your hero walks, the view goes back to him.' : `The view only moves when you move it. ${I.key('home') || 'The button'} brings it to your hero.`; if (V.sim && app.state !== 'menu') V.home(true); }); seg('#edgem', 'edge', 'mid', v => { I.edgePan = v !== 'off'; I.edgeV = EDGE[v] || 0; });
    const map = () => app.ui?.mm.size(); seg('#mapsize', 'mapsize', 'm', v => { B.dataset.mapsize = v; map(); }); seg('#mapside', 'mapside', 'right', v => { B.dataset.map = v; }); this.setHide = seg('#maphide', 'maphide', 'no', v => { B.classList.toggle('nomap', v === 'yes'); this.hidden = v === 'yes'; $('#mapbtn').title = v === 'yes' ? 'Show the small map' : 'Hide the small map'; $('#mapbtn').setAttribute('aria-label', $('#mapbtn').title); }); $('#mapbtn').onclick = e => { e.currentTarget.blur(); this.flip('maphide'); };
    seg('#gfx', 'quality', 'auto', v => { app.quality = v; app.applyQuality(); }); tog('#snd', 'sound', true, v => snd.setOn(v)); tog('#mus', 'music', true, v => snd.setMusic(v)); tog('#voi', 'voices', true, v => { snd.setTalk(v); if (!v) app.talk.hush(); }); const vol = (id, k, d, fn) => { const r = $(id), s = () => { r.style.setProperty('--v', r.value + '%'); fn(r.value / 100); }; r.value = store.get(k, d); r.oninput = () => { snd.start(); s(); store.set(k, +r.value); }; r.onchange = () => { r.blur(); if (id === '#sndv') snd.play('ui'); else if (id === '#voiv') app.talk.show(app.state === 'menu' ? ORDER[app.sel] : app.sim.heroes[app.me].key, 'pick'); }; s(); }; vol('#sndv', 'soundVol', 80, v => snd.setVol(v)); vol('#musv', 'musicVol', 60, v => snd.setMusVol(v)); vol('#voiv', 'voiceVol', 80, v => snd.setTalkVol(v)); tog('#fpsb', 'fps', false, v => { app.fps = v; $('#fps').hidden = !v; B.classList.toggle('fps', v); });
    $('#optsx').onclick = () => this.shut(); $('#opts').onpointerdown = e => { if (e.target.id === 'opts') this.shut(); }; $('#bindreset').onclick = () => { snd.play('ui'); store.set('keys.' + this.preset, {}); I.keys = { ...PRESETS[this.preset] }; this.asks = null; this.keys(); }; this.keys();
  }
  flip(k) { if (k === 'maphide') this.setHide(this.hidden ? 'no' : 'yes'); }
  open() { this.back = this.app.state === 'play'; if (this.back) this.app.pause(true); $('#opts').hidden = false; }
  shut() { this.asks = null; this.keys(); $('#opts').hidden = true; if (this.back && this.app.state === 'pause') this.app.pause(false); this.back = false; }
  /** The list of keys. Click one, press the new key; a key that was in use elsewhere changes places. */
  keys() {
    const I = this.app.input; $('#binds').innerHTML = Object.entries(ACTIONS).map(([a, t]) => `<li><span>${t}</span><button data-a="${a}" class="${this.asks === a ? 'ask' : I.keys[a] ? '' : 'none'}">${this.asks === a ? 'Press a key' : keyName(I.keys[a]) || 'None'}</button></li>`).join('');
    $$('#binds button').forEach(b => b.onclick = () => { b.blur(); this.asks = this.asks === b.dataset.a ? null : b.dataset.a; this.keys(); }); if (!this.app.opt || !this.app.ui?.icons) return; this.app.help(); this.app.ui.hero(this.app.sel, a => I.key(a)); if (this.app.sim && this.app.state !== 'menu') this.app.ui.relabel();
  }
  /** A key went down. True when the sheet has used it. */
  key(c) {
    if ($('#opts').hidden) return false; if (!this.asks) { if (c === 'Escape') this.shut(); return true; } if (c === 'Escape') { this.asks = null; this.keys(); return true; } const I = this.app.input, a = this.asks, mine = this.store.get('keys.' + this.preset, {}); if (c === 'Backspace' || c === 'Delete') c = ''; else if (SHUT.includes(c) || c.startsWith('Arrow')) return true;
    const o = c && Object.keys(I.keys).find(k => k !== a && I.keys[k] === c), was = I.keys[a]; I.keys[a] = mine[a] = c; if (o) I.keys[o] = mine[o] = was; this.store.set('keys.' + this.preset, mine); this.asks = null; snd.play('ui'); this.keys(); return true;
  }
}
