/** Cloudflare Worker. The game itself is static files from ./public. /ws/<CODE> goes to one Durable Object per room,
 *  by WebSocket or, where those are blocked, by ordinary requests to /ws/<CODE>/web.
 *  A room stays where it was first asked for. So before opening one, the page asks for a few in different places with /ws/<CODE>/ping?at=<place>
 *  and keeps the one that answers fastest. */
import { DurableObject } from 'cloudflare:workers';
import { RoomCore } from './room.mjs';
import { WebLinks } from './web.mjs';
const PLACES = ['wnam', 'enam', 'sam', 'weur', 'eeur', 'apac', 'apac-ne', 'apac-se', 'oc', 'afr', 'me'];
export class Room extends DurableObject {
  core = null; web = new WebLinks();
  room(code) { if (this.core) return this.core; const core = new RoomCore(code, { onEmpty: () => { if (this.core === core) this.core = null; } }); return (this.core = core); }
  async fetch(q) {
    const u = new URL(q.url), code = u.pathname.match(/\/ws\/([A-Z]{5})/)[1]; if (u.pathname.endsWith('/ping')) return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } }); if (u.pathname.endsWith('/web')) return this.web.handle(q, () => this.room(code));
    const pair = new WebSocketPair(), ws = pair[1]; ws.accept(); const core = this.room(code), c = { send: (t) => { try { ws.send(t); } catch { /* already gone */ } }, close: () => { try { ws.close(1000, 'closed'); } catch { /* already gone */ } } };
    if (core.join(c, Object.fromEntries(u.searchParams))) { ws.addEventListener('message', (e) => core.message(c, e.data)); const bye = () => core.leave(c); ws.addEventListener('close', bye); ws.addEventListener('error', bye); }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
}
export default {
  async fetch(q, env) {
    const u = new URL(q.url), m = u.pathname.match(/^\/ws\/([A-Z]{5})(\/web|\/ping)?$/); if (!m) return env.ASSETS.fetch(q);
    if (m[2] === '/ping' ? q.method !== 'GET' : m[2] ? q.method !== 'POST' : q.headers.get('Upgrade') !== 'websocket') return new Response('This address is for game connections.', { status: 426 });
    const o = q.headers.get('Origin'); let ok = !o; try { ok ||= new URL(o).host === u.host; } catch { /* not an address */ } if (!ok) return new Response('Wrong origin', { status: 403 });
    const at = u.searchParams.get('at'); return env.ROOMS.get(env.ROOMS.idFromName(m[1]), PLACES.includes(at) ? { locationHint: at } : undefined).fetch(q);
  },
};
