/** Cloudflare Worker. The game itself is static files from ./public. /ws/<CODE> goes to one Durable Object per room,
 *  by WebSocket or, where those are blocked, by ordinary requests to /ws/<CODE>/web.
 *  A room stays where it was first asked for, and the place asked for is only a wish. So before opening one, the page asks for a few in different
 *  places with /ws/<CODE>/ping?at=<place>; each says where it really stands. The fastest becomes the room, the others are the servers the host can
 *  choose from. Choosing one opens the room there anew (/take, from room to room only) and everybody moves along. The old one keeps a note with
 *  the new address, so the code and the link of the room stay the same. */
import { DurableObject } from 'cloudflare:workers';
import { RoomCore } from '../public/js/room.js';
import { WebLinks } from './web.mjs';
import { iceServers } from './ice.mjs';
const PLACES = ['wnam', 'enam', 'sam', 'weur', 'eeur', 'apac', 'apac-ne', 'apac-se', 'oc', 'afr', 'me'];
// The practice arena has one secret code. Only its fingerprint is kept here, because this file is public. To change the code, put the
// new one in here:  node -e "console.log(require('crypto').pbkdf2Sync('NEWCODE8','hedgefall practice arena',10000,32,'sha256').toString('hex'))"
const ARENA = '73b79efed69de9b0a9a7d419472e55521d9ace27caba2bddebf098369ccc08f9', known = new Map();
async function isArena(code) {
  if (known.has(code)) return known.get(code); const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(code), 'PBKDF2', false, ['deriveBits']), b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('hedgefall practice arena'), iterations: 10000 }, k, 256);
  const ok = [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('') === ARENA; if (known.size > 500) known.clear(); known.set(code, ok); return ok;
}
export class Room extends DurableObject {
  core = null; web = new WebLinks(); place; note;
  /** Where I really stand: Cloudflare's own answer to a request that leaves from here. */
  async where() { if (this.place) return this.place; try { this.place = (await (await fetch('https://www.cloudflare.com/cdn-cgi/trace', { signal: AbortSignal.timeout(2000) })).text()).match(/^colo=([A-Z]{3})$/m)?.[1] ?? ''; } catch { this.place = ''; } return this.place; }
  room(code) { if (this.core) return this.core; const core = new RoomCore(code, { onEmpty: () => { if (this.core === core) this.core = null; }, ice: () => iceServers(this.env), move: (to, at, state) => this.move(to, at, state) }, { drill: code.length === 8, shut: code === 'SHUT', moved: this.note && this.note.till > Date.now() ? this.note.to : '' }); return (this.core = core); }
  /** Open this room anew in another place. */
  async move(to, at, state) {
    try { const r = await this.env.ROOMS.get(this.env.ROOMS.idFromName(to), PLACES.includes(at) ? { locationHint: at } : undefined).fetch(`https://room/ws/${to}/take`, { method: 'POST', body: JSON.stringify(state) }); if (!r.ok) return false; this.note = { to, till: Date.now() + 21600000 }; await this.ctx.storage.put('note', this.note); return true; } catch { return false; }
  }
  async fetch(q) {
    const u = new URL(q.url), code = u.pathname.match(/\/ws\/([A-Z0-9]+)/)[1]; if (u.pathname.endsWith('/ping')) { if (u.searchParams.has('where')) await this.where(); return new Response(null, { status: 204, headers: { 'cache-control': 'no-store', 'x-place': this.place || '' } }); }
    if (u.pathname.endsWith('/take')) { if (this.core?.people.length) return new Response(null, { status: 409 }); this.note = null; await this.ctx.storage.delete('note'); this.core?.end(); this.room(code).take(await q.json()); return new Response(null, { status: 204 }); }
    if (this.note === undefined) this.note = (await this.ctx.storage.get('note')) ?? null; if (u.pathname.endsWith('/web')) return this.web.handle(q, () => this.room(code));
    const pair = new WebSocketPair(), ws = pair[1]; ws.accept(); const core = this.room(code), c = { send: (t) => { try { ws.send(t); } catch { /* already gone */ } }, close: () => { try { ws.close(1000, 'closed'); } catch { /* already gone */ } } };
    if (core.join(c, Object.fromEntries(u.searchParams))) { ws.addEventListener('message', (e) => core.message(c, e.data)); const bye = () => core.leave(c); ws.addEventListener('close', bye); ws.addEventListener('error', bye); }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
}
export default {
  async fetch(q, env) {
    const u = new URL(q.url), m = u.pathname.match(/^\/ws\/([A-Z]{5}|[A-Z0-9]{8})(\/web|\/ping)?$/); if (!m) return env.ASSETS.fetch(q);
    if (m[2] === '/ping' ? q.method !== 'GET' : m[2] ? q.method !== 'POST' : q.headers.get('Upgrade') !== 'websocket') return new Response('This address is for game connections.', { status: 426 });
    const o = q.headers.get('Origin'); let ok = !o; try { ok ||= new URL(o).host === u.host; } catch { /* not an address */ } if (!ok) return new Response('Wrong origin', { status: 403 });
    if (m[1].length === 8 && m[2] !== '/ping' && !(await isArena(m[1]))) { m[1] = 'SHUT'; q = new Request(q.url.replace(/\/ws\/[A-Z0-9]{8}/, '/ws/SHUT'), q); } // a wrong guess ends in a room that lets nobody in
    const at = u.searchParams.get('at'); return env.ROOMS.get(env.ROOMS.idFromName(m[1]), PLACES.includes(at) ? { locationHint: at } : undefined).fetch(q);
  },
};
