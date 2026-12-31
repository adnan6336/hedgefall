export const EDGES = ['q', 'e', 'r', 'item', 'use']; // presses, as opposed to what is held
/** Put what an unused moment held into the next one, so no press and no order is lost. */
export function carry(o, u) { for (const k of EDGES) if (o[k]) { if (!u[k] && k !== 'use') { u.tg = o.tg; u.ax = o.ax; u.az = o.az; } u[k] = true; } if (o.cmd && !u.cmd) u.cmd = o.cmd; return u; }
