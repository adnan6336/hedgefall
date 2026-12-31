// The match, running in the browser of whoever hosts it: the same room code as at Cloudflare, in a worker, so it keeps its beat
// even when the page is in the background. direct.js talks to it: { o: what, k: seat, ... }. Answers are [seat, text].
import { RoomCore } from './room.js';
let core = null; const C = new Map();
const line = k => { const c = { send: t => postMessage([k, t]), close() {} }; C.set(k, c); return c; };
onmessage = ({ data: m }) => {
  if (m.o === 'open') { core = new RoomCore(m.code, { onEmpty() {} }, { local: true, drill: m.drill }); Object.assign(core.set, m.set); core.host = m.host; m.seats.forEach((s, k) => { if (s) core.place(k, line(k), s); }); core.start(); if (!core.sim) postMessage([-1, 'no']); return; }
  if (!core) return; const c = C.get(m.k);
  if (m.o === 'msg') { if (c) core.message(c, m.t); } else if (m.o === 'in') core.place(m.k, line(m.k), m.p); else if (m.o === 'off') { if (c) core.leave(c); } else if (m.o === 'out') { if (core.seats[m.k]) core.quit(m.k); C.delete(m.k); }
};
