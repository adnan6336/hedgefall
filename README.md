# Hedgefall

Play: https://hedgefall.adnanasif1994.workers.dev

A low-poly hero brawl for the browser. Five heroes with three skills each, a hedge maze with treasure to use on the others, first to 12 takedowns. Play alone against the computer, or online with up to five people in a room; computers fill the empty places.

## Put it online (your own Cloudflare account)

You need Node.js 22 or newer. In this folder:

```
npm install
npx wrangler login
npm run deploy
```

Wrangler prints the address. If this repository is connected to a Worker in the Cloudflare dashboard, every push to `main` goes online by itself. Both restart running rooms, so do not do it while people are playing.

## Run it on your own computer

`npm install`, then `npm run dev`, then open http://localhost:8787. With the game running, `npm test` in a second terminal plays a room over all three kinds of link.

## Playing with friends

**With friends** on the hero screen, then **Create a room**. Send the link or the five-letter code. The host picks how strong the computers are (or None) and starts the match. Someone who comes late takes over a computer hero; if someone leaves, the computer takes over theirs.

## When a network blocks WebSockets

The game switches by itself: WebSocket first, then one long web answer ("stream"), then short repeated requests ("poll"). Players on different links share the same room. To try one yourself, add `?link=stream` or `?link=poll` to the address.

## Files

| File | What it does |
| --- | --- |
| `public/js/sim.js`, `map.js`, `bots.js` | The rules, the maze and the computer players. The room and the solo game use the same files |
| `public/js/wire.js` | What is sent between player and room. Raise `VER` when rules or messages change |
| `public/js/online.js` | Shows a room's match smoothly: your hero moves at once and is corrected, others are drawn a moment late |
| `public/js/net.js`, `server/web.mjs` | The link and its two backups |
| `server/room.mjs`, `server/worker.mjs` | Seats, host settings, the running match |
| `public/js/heroes/` | The five models with their skeletons and animations |
| `public/js/mesh.js`, `rig.js`, `view.js`, `world.js`, `props.js`, `fx.js` | Modelling kit, animation, drawing |

three.js (in `public/vendor`) is included under the MIT licence.

## Changing hero numbers

Health, speed, attacks and cooldowns are at the top of `public/js/sim.js`; skill damage is in `fire` and `stepWorld` in the same file. After a change run `node tools/balance.mjs 600 40` and `ORD=1 node tools/balance.mjs 600 40` (aimed by hand, and click-to-attack): every hero should win roughly a fifth of the five-hero matches. Then raise `VER` in `public/js/wire.js`, so open pages reload instead of playing by old rules.
