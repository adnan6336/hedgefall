# Hedgefall

Play: https://hedgefall.adnanasif1994.workers.dev

A low-poly hero brawl for the browser. Ten heroes with three skills each and treasure to use on the others. Play alone against the computer, or online with up to ten people in a room; computers fill the empty places.

| Mode | How it is won |
| --- | --- |
| Free for all | Everybody against everybody in the maze. First to 12 takedowns, or the most in five minutes |
| Team fight, 2 v 2, 3 v 3 or 5 v 5 | You come back after 10 seconds, but a team that is down all at once loses the round. The host picks 1, 2 or 3 knock-outs to win |
| Base attack | Its own map with two roads, soldiers and towers. Break the other side's Heart |

The first skill is open from the start, the second opens at level 3 and the third at level 5. Pointing at a skill, a treasure or a hero's bars shows the exact numbers.

## Put it online (your own Cloudflare account)

You need Node.js 22 or newer. In this folder:

```
npm install
npx wrangler login
npm run deploy
```

Wrangler prints the address. If this repository is connected to a Worker in the Cloudflare dashboard, every push to `main` goes online by itself. Both restart running rooms, so do not do it while people are playing. A push to any other branch gets its own test address (Cloudflare dashboard, the Worker's Previews).

Edit the files in `public`. `tools/pack.mjs` copies them to `dist` in a folder named after their content; wrangler runs it by itself. That keeps the files of two versions apart while an update spreads over Cloudflare's network, and lets browsers keep the files until something changes.

## Run it on your own computer

`npm install`, then `npm run dev`, then open http://localhost:8787. With the game running, `npm test` in a second terminal plays a room over all three kinds of link.

## Playing with friends

**With friends** on the hero screen, then **Create a room**. Send the link or the five-letter code. The host picks the mode, the team size and how strong the computers are (or None), and starts the match. In a team mode everybody can switch sides while there is room. Someone who comes late takes over a computer hero; if someone leaves, the computer takes over theirs.

## When a network blocks WebSockets

The game switches by itself: WebSocket first, then one long web answer ("stream"), then short repeated requests ("poll"). Players on different links share the same room. To try one yourself, add `?link=stream` or `?link=poll` to the address.

## Files

| File | What it does |
| --- | --- |
| `public/js/rules.js` | Every number of the game: heroes, skills, levels, treasures, modes, towers. The rules and the hover texts both read it |
| `public/js/sim.js`, `map.js`, `bots.js` | The rules, both maps and the computer players. The room and the solo game use the same files |
| `public/js/wire.js` | What is sent between player and room. Raise `VER` when rules or messages change |
| `public/js/online.js` | Shows a room's match smoothly: your hero moves at once and is corrected, others are drawn a moment late |
| `public/js/net.js`, `server/web.mjs` | The link and its two backups |
| `public/js/room.js`, `server/worker.mjs` | Seats, host settings, the running match |
| `public/js/heroes/` | The ten models with their skeletons and animations |
| `public/js/mesh.js`, `rig.js`, `view.js`, `world.js`, `props.js`, `fx.js` | Modelling kit, animation, drawing |

three.js (in `public/vendor`) is included under the MIT licence.

## Controls

`SCHEMES` in `public/js/input.js` holds the keys; the help window, the start card and the skill bar read them from there. Mouse + QWE is the first choice, WASD + mouse the other one.

- Right click walks or attacks when it comes up. Held for 0.15 s and dragged, it moves the camera instead and orders nothing.
- `A` (`X` with WASD), then a click: attack-move (`charge` in `public/js/orders.js`). On a treasure or a closed chest it breaks it (`wreck` in `sim.js`, blows for a chest: `CRACK` in `rules.js`).
- Space or `H` puts the camera back over the hero. `public/js/minimap.js` draws the small map and takes its clicks.

## Changing numbers

Change them in `public/js/rules.js` only; the hover texts follow by themselves. Then:

1. `node tools/rules.mjs` plays every skill and treasure and checks that it does exactly what the number says.
2. `node tools/balance.mjs 260 8 150 40` and the same with `ORD=1` in front (click-to-attack play) lets the computers fight. Free for all: a fair share is 17%. Team fight and base: 50%. One on one: 50%.
3. Raise `VER` in `public/js/wire.js`, so open pages reload instead of playing by old rules.
