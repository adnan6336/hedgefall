export const EDGES = ['q', 'e', 'r', 'item', 'use', 'uq', 'ue', 'ur']; // presses, as opposed to what is held. uq, ue, ur: put a skill point there
/** Put what an unused moment held into the next one, so no press and no order is lost. */
export function carry(o, u) { for (const k of EDGES) if (o[k]) { if (!u[k] && k[0] !== 'u') { u.tg = o.tg; u.ax = o.ax; u.az = o.az; } u[k] = true; } if (o.cmd && !u.cmd) u.cmd = o.cmd; return u; }
