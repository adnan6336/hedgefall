/** Servers that help two browsers find each other. Without a key only the free address service (STUN) is used, see public/js/direct.js.
 *  With a TURN key from Cloudflare (dashboard: Realtime, TURN Server), kept as the secrets TURN_KEY_ID and TURN_KEY_TOKEN of this Worker,
 *  players whose routers refuse a direct line are joined in the data centre next to them instead. */
let kept = null; // short-lived passwords, used again until they are half way through their life
export async function iceServers(env, get = fetch, now = Date.now()) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return null; if (kept && kept.till > now) return kept.s;
  try {
    const r = await get(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${env.TURN_KEY_TOKEN}`, 'content-type': 'application/json' }, body: '{"ttl":43200}', signal: AbortSignal.timeout(2500) }); if (!r.ok) return null;
    const s = [].concat((await r.json()).iceServers || []).map((q) => ({ ...q, urls: [].concat(q.urls).filter((u) => !/:53(\?|$)/.test(u)) })).filter((q) => q.urls.length); if (!s.length) return null; kept = { s, till: now + 21600000 }; return s; // browsers refuse port 53 and would only lose time on it
  } catch { return null; }
}
export const forget = () => { kept = null; };
