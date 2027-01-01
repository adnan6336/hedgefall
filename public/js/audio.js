// Plays the sounds and the music. The sounds are real recordings, cut and mixed by tools/sfx into one file that is fetched once;
// the music is streamed. What is played when is in sounds.js. Nothing here ever stops the game: without the files it is silent.
import { BANK } from './bank.js';
import { VOICES } from './voices.js';
const doc = globalThis.document, place = k => new URL(doc?.querySelector(`meta[name=${k}]`)?.content || k + '/', doc?.baseURI || import.meta.url).href, ROOT = place('sfx'), VROOT = place('voice'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), curve = v => v * v; // a slider at half sounds half as loud
let ac, sfx, echo, bed, mus, talk, sfxDuck, musDuck, on = true, musOn = true, talkOn = true, vol = .8, mvol = .6, tvol = .8, file, mood = '', live = 0, garden = 0, held = false;
const buf = {}, last = {}, took = {};
export const names = Object.keys(BANK), stats = { played: 0, dropped: 0, ready: 0, log: null };
/** These keep their pitch; everything else comes out a little different every time. */
const STILL = new Set(['chest', 'item', 'level', 'heal', 'flask', 'gold', 'spawn', 'swap', 'horn', 'drums', 'dome', 'tick', 'ko', 'dead', 'sleep', 'grow', 'garden', 'no', 'say', 'big']);
const get = () => file ||= fetch(ROOT + 'bank.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => { file = null; return null; });
if (doc) { const soon = () => (globalThis.requestIdleCallback || (f => setTimeout(f, 300)))(get, { timeout: 2500 }); doc.readyState === 'complete' ? soon() : addEventListener('load', soon); for (const e of ['pointerdown', 'keydown']) addEventListener(e, start, { capture: true, passive: true }); }
/** Browsers allow sound only after a click or a key. */
export function start() {
  if (ac) { if (ac.state !== 'running' && !held) ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { return; }
  const c = ac.createDynamicsCompressor(); c.threshold.value = -13; c.knee.value = 10; c.ratio.value = 4; c.attack.value = .004; c.release.value = .16; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08; c.connect(lim); lim.connect(ac.destination); /* many blasts at once stay clean */ sfxDuck = ac.createGain(); sfxDuck.connect(c); sfx = ac.createGain(); sfx.connect(sfxDuck); talk = ac.createGain(); talk.connect(lim); /* voices go past the first compressor, so a blast does not press them down */ bed = ac.createGain(); bed.gain.value = 0; bed.connect(sfx); musDuck = ac.createGain(); musDuck.connect(lim); mus = ac.createGain(); mus.gain.value = 0; mus.connect(musDuck);
  // hedges and stone answer softly: a short echo made of fading noise
  const n = ac.sampleRate * .55 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let s = 0; s < 2; s++) { const d = ir.getChannelData(s); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (Math.random() * 2 - 1 - l) * (.55 - .4 * t); d[i] = i < ac.sampleRate * .012 ? 0 : l * (1 - t) ** 3.2; } } echo = ac.createConvolver(); echo.buffer = ir; const back = ac.createGain(); back.gain.value = .5; echo.connect(back); back.connect(sfx); level(); load();
}
async function load() { // the small ones that are needed first come first; the browser unpacks them beside the game
  const raw = await get(); if (!raw) return; const first = ['ui', 'no', 'say'], L = [...first, ...names.filter(k => !first.includes(k))];
  for (const k of L) await Promise.all(BANK[k].map(async ([at, len], i) => { try { const b = await ac.decodeAudioData(raw.slice(at, at + len)), d = b.getChannelData(0); let s = 0; while (s < d.length && Math.abs(d[s]) < .004) s++; (buf[k] ||= [])[i] = { b, s: Math.max(0, s / b.sampleRate - .002) }; stats.ready++; } catch { /* one sound less */ } })); // MP3 puts a little silence in front
}
const level = () => { if (!ac) return; const t = ac.currentTime; sfx.gain.setTargetAtTime(on ? curve(vol) * 1.25 : 0, t, .03); talk.gain.setTargetAtTime(talkOn ? curve(tvol) * 2 : 0, t, .03); mus.gain.setTargetAtTime(musOn ? curve(mvol) * (mood === 'pause' ? .4 : 1) : 0, t, .25); };
export function setOn(v) { on = v; level(); } export function setTalk(v) { talkOn = v; level(); } export function setTalkVol(v) { tvol = v; level(); } export const voicesOn = () => talkOn && tvol > 0; export function setMusic(v) { musOn = v; level(); play_(); } export function setVol(v) { vol = v; level(); } export function setMusVol(v) { mvol = v; level(); }
export function suspend(v) { held = v; if (!ac) return; if (v) { ac.suspend(); el?.pause(); } else { ac.resume(); play_(); } }
/** Play one. v: how loud 0..1 · pan -1..1 · far 0..1: further away is duller and echoes more · at: seconds from now · r: pitch. Returns a handle with stop(). */
export function play(k, v = 1, { pan = 0, far = 0, at = 0, r = 1, gap = .035 } = {}) {
  if (!ac || !on || !(v > .015) || ac.state !== 'running') return null; const L = buf[k]; if (!L) return null; const t = ac.currentTime + at; if (last[k] !== undefined && Math.abs(t - last[k]) < gap || live > 34 && v < .5 || live > 52) { stats.dropped++; return null; } last[k] = t;
  let i = Math.random() * L.length | 0; if (L.length > 1 && i === took[k]) i = (i + 1) % L.length; const q = L[i]; if (!q) return null; took[k] = i; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = q.b; s.playbackRate.value = r * (STILL.has(k) ? 1 : 1 + (Math.random() - .5) * .1); g.gain.value = Math.min(1.4, v) * (STILL.has(k) ? 1 : .88 + Math.random() * .24);
  let o = s; if (far > .12) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 17000 * (1 - far) ** 2.2 + 900; f.Q.value = .3; o.connect(f); o = f; } o.connect(g); o = g; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -.85, .85); g.connect(p); o = p; } o.connect(sfx); const w = ac.createGain(); w.gain.value = .1 + far * .5; o.connect(w); w.connect(echo);
  live++; s.onended = () => { live--; o.disconnect(); w.disconnect(); }; s.start(t, q.s); stats.played++; stats.log?.push([k, i, +v.toFixed(2), +pan.toFixed(2), +far.toFixed(2)]); return { stop() { try { s.stop(); } catch { /* over already */ } }, k };
}
// ---------- voices: one small file per hero, fetched when he is needed. A line is unpacked when it is first spoken
const people = {}; export const talked = { spoken: 0, files: () => Object.keys(people) };
export function fetchVoice(key) { return people[key] ||= { line: [], raw: fetch(VROOT + key + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => { delete people[key]; return null; }) }; }
/** Say line i. duck: everything else steps back meanwhile. Gives back a handle with stop(), or null when it cannot be heard. */
export async function speak(key, i, { v = 1, pan = 0, far = 0, at = 0, duck = false } = {}) {
  if (!talkOn || !(v > .03)) return null; const t0 = performance.now(), P = fetchVoice(key); let q = P.line[i];
  if (!q) { const raw = await P.raw; if (!raw) return null; if (!ac) return null; const [s, n] = VOICES[key][i]; let b; try { b = await ac.decodeAudioData(raw.slice(s, s + n)); } catch { return null; } const d = b.getChannelData(0); let k = 0; while (k < d.length && Math.abs(d[k]) < .003) k++; q = P.line[i] = { b, s: Math.max(0, k / b.sampleRate - .004) }; }
  const late = (performance.now() - t0) / 1000; if (late > at + 1.6) return null; /* a line that comes long after its moment is worse than none */ if (ac.state !== 'running') { await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 400))]); if (ac.state !== 'running') return null; }
  const t = ac.currentTime + Math.max(0, at - late), s = ac.createBufferSource(), g = ac.createGain(), len = q.b.duration - q.s; s.buffer = q.b; g.gain.value = v; let o = s; if (far > .1) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 15000 * (1 - far) ** 1.8 + 1400; f.Q.value = .3; o.connect(f); o = f; } o.connect(g); o = g; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -.8, .8); g.connect(p); o = p; } o.connect(talk); const w = ac.createGain(); w.gain.value = curve(tvol) * (.05 + far * .3); o.connect(w); w.connect(echo);
  s.onended = () => { o.disconnect(); w.disconnect(); }; s.start(t, q.s); talked.spoken++; const back = at_ => { for (const d of [sfxDuck, musDuck]) { d.gain.cancelScheduledValues(at_); d.gain.setTargetAtTime(1, at_, .22); } }; if (duck) { for (const [d, to] of [[sfxDuck, .72], [musDuck, .5]]) { d.gain.cancelScheduledValues(t); d.gain.setTargetAtTime(to, t, .06); } back(t + len - .1); }
  return { stop() { const n = ac.currentTime; g.gain.setTargetAtTime(0, n, .025); try { s.stop(n + .15); } catch { /* over already */ } if (duck) back(n); } };
}
// ---------- music: one <audio> element, so a long piece never has to fit in memory
const LISTS = { menu: ['inn'], play: ['explore', 'bard', 'harvest', 'feast'], siege: ['battle', 'explore', 'battle', 'harvest'], win: ['victory', 'inn'], lose: ['defeat', 'inn'] }; let el, src, list = 'menu', no = 0, dead = 0;
function play_() { if (!ac || held || !musOn || dead > 3) return; if (!el) { el = new Audio(); el.preload = 'none'; el.crossOrigin = 'anonymous'; try { src = ac.createMediaElementSource(el); src.connect(mus); } catch { dead = 9; return; } el.onended = () => { no++; next(); }; el.onerror = () => { if (++dead < 4) { no++; setTimeout(next, 1500); } }; next(); } else if (el.paused) el.play()?.catch?.(() => {}); }
function next() { const L = LISTS[list]; el.src = ROOT + L[no % L.length] + '.mp3'; if (musOn && !held) el.play()?.then(() => { dead = 0; }, () => {}); }
let turn = 0; function tune(k) { if (k === list && el) return; const quick = k === 'win' || k === 'lose'; list = k; no = k === 'play' ? Math.random() * 4 | 0 : 0; const me = ++turn; if (!el) { play_(); return; } mus.gain.setTargetAtTime(0, ac.currentTime, quick ? .08 : .3); setTimeout(() => { if (me !== turn) return; next(); level(); }, quick ? 250 : 900); }
/** Every frame: which screen it is ('menu', 'play', 'pause', 'end'), which mode, and whether my side has won. */
export function scene(state, mode, won) {
  if (!ac || ac.state !== 'running') return; const out = state === 'play' || state === 'pause' || state === 'end'; if (ac.currentTime > garden && buf.garden) { const q = buf.garden[0], s = ac.createBufferSource(); s.buffer = q.b; s.connect(bed); s.start(); garden = ac.currentTime + q.b.duration - 1.6; }
  if (state !== mood) { mood = state; bed.gain.setTargetAtTime(state === 'play' ? .5 : out ? .3 : .22, ac.currentTime, .8); level(); } const want = state === 'end' ? won ? 'win' : 'lose' : out ? mode === 'siege' ? 'siege' : 'play' : 'menu'; if (want !== list || !el) tune(want);
}
export const music = () => ({ list, src: el?.src.split('/').pop() || '', on: !!el && !el.paused, t: el?.currentTime || 0, state: ac?.state });
