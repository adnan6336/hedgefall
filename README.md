# Hedgefall

Play: https://hedgefall.adnanasif1994.workers.dev

A low-poly hero brawl for the browser. Ten heroes with three skills each and treasure to use on the others. Play alone against the computer, or online with up to ten people in a room; computers fill the empty places.

| Mode | How it is won |
| --- | --- |
| Free for all | Everybody against everybody in the maze. First to 12 takedowns, or the most in five minutes |
| Team fight, 2 v 2, 3 v 3 or 5 v 5 | You come back after 10 seconds, but a team that is down all at once loses the round. The host picks 1, 2 or 3 knock-outs to win |
| Base attack | Its own map with two roads, soldiers and towers. Break the other side's Heart. There is no time limit |

A hero starts with one skill point and gets eleven more on the way to level 20 (`POINTS` in `rules.js`). The player puts them where he likes: every skill has four levels, and `GATE` says which hero level each of them needs. Computer players give out theirs evenly (`advise`), and a setting does the same for a person. Pointing at a skill, a treasure or a hero's bars shows the exact numbers.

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

**With friends** on the hero screen, then **Create a room**. Send the link or the five-letter code. The host picks the mode, the team size and how strong the computers are (or None), and starts the match. In a team mode everybody can switch sides while there is room. Someone who comes late takes over a computer hero; if someone leaves, the computer takes over theirs. Everybody in the room can chat, in the lobby and during the match.

## Where a match runs, and slow lines

The room is at Cloudflare. From there every guest tries to reach the host directly, browser to browser (WebRTC, `public/js/direct.js`); the lobby shows the time in green. If everybody has such a line when the match starts, it runs in the host's browser, in a worker (`host.js`) with the same `room.js`. If somebody has none, it runs at Cloudflare. `?direct=off` in the address turns this off.

**Choosing the server.** The line "Server" in the lobby opens a list: the host's computer and up to ten places of Cloudflare, each with the ping of everybody in the room and the difference between the best and the worst. The host picks one, the room moves there with all its seats and keeps its code; old links lead to the new place for six hours. "Recommended" is the row with the lowest worst ping, where every ms of difference above 15 counts one and a half times (`servers.js`). Creating a room opens many rooms in different regions for a moment and asks each where it really stands (`findServers` in `net.js`, `where` in `worker.mjs`): a region is only a wish at Cloudflare, and a room never moves by itself. Africa and the Middle East can be asked for, but Cloudflare has no such rooms there at the moment and takes a place close by ([docs](https://developers.cloudflare.com/durable-objects/reference/data-location/)).

Some routers refuse direct lines. Cloudflare can then join the two players in the data centre next to them (TURN; the first 1,000 GB a month are free). In the dashboard: Realtime, TURN Server, create a key. Then on the Worker, Settings, Variables and Secrets, add its two values as **secrets** `TURN_KEY_ID` and `TURN_KEY_TOKEN`. `server/ice.mjs` does the rest; without the key it is simply not used.

- A player sends orders ("attack this one", "walk there"), not positions. The room carries them out with everybody where they really are, so a slow line never makes a blow miss. If the line goes quiet, the last order still stands.
- The player's own screen runs the same rules at once (prediction) and is corrected with every report. Others are drawn a moment late, as a smooth line between two reports.
- Every act has a number, so screen and room never show the same blow twice.

## The practice arena

Typing its secret code into the join box opens it. The code is not in this repository, only its fingerprint (`ARENA` in `server/worker.mjs`, with a line that says how to change it). `drill.js` holds what an opponent can be told to do, `drillui.js` the panel and the measurements.

A left click on a hero there (or his picture in the panel) takes him over: `control` in `main.js` asks, `be` in `room.js` hands him over, `turn` in `online.js`, `view.js` and `main.js` change only what belongs to me, so nothing is loaded again and nobody jumps. Every hero whom no person moves does what the panel says. Input in the arena says which hero it is for (`h`), so a press that was still on its way never moves the next one. `node tools/arena.mjs` plays all of this on lines of any length, without a server; give it a number for more random games.

## The model room

**Models**, beside Practice, appears in the same browsers. It is for one person and needs no room. Choose a hero, turn him with the mouse, and press a button for each movement, skill, fall and so on. It runs the real rules and the real view, so everything looks as it does in a match. It can go slowly, repeat, stop, and go one step (a sixtieth of a second) at a time. Heroes with a new model are marked; their list is `REMADE` in `public/js/stage.js`.

## When a network blocks WebSockets

The game switches by itself: WebSocket first, then one long web answer ("stream"), then short repeated requests ("poll"). Players on different links share the same room. To try one yourself, add `?link=stream` or `?link=poll` to the address.

## Files

| File | What it does |
| --- | --- |
| `public/js/rules.js` | Every number of the game: heroes, skills, levels, treasures, modes, towers. The rules and the hover texts both read it |
| `public/js/sim.js`, `map.js`, `bots.js` | The rules, the maps and the computer players. The room and the solo game use the same files |
| `public/js/orders.js` | From a click to what a hero does: attack, walk, attack-move, walk up and cast |
| `public/js/input.js`, `settings.js` | Mouse, keys, touch and pad; the settings sheet and key binding |
| `public/js/roster.js` | The hero selection: a wheel of cards with a small canvas of its own. A new hero gets his card, his size on it and the colour of the ground by himself |
| `public/js/look.js` | The panel of whoever was clicked on, and the pictures at the top that take the view to a hero |
| `public/js/direct.js`, `host.js` | The direct line between players and the match in the host's browser |
| `public/js/drill.js`, `drillui.js`, `chat.js` | The practice arena and the chat |
| `public/js/stage.js` | The model room |
| `public/js/spark.js` | Lightning round the iron head of a weapon. A hero gets it with `spark` in his file, see `heroes/gnomon.js` |
| `public/js/voice.js`, `voices.js` | What the heroes say and when: chances, rests and who may cut in. `voices.js` is made by `tools/voice/build.py` from one recording per hero |
| `public/js/loose.js` | Weapons that fall out of the hand when a hero falls. It works by itself for the bones `wpn` and `wpnL` |
| `public/js/wire.js` | What is sent between player and room. Raise `VER` when rules or messages change |
| `public/js/online.js` | Shows a room's match smoothly: your hero moves at once and is corrected, others are drawn a moment late |
| `public/js/net.js`, `server/web.mjs` | The link and its two backups |
| `public/js/servers.js`, `places.js` | Choosing the server, and the names of the places |
| `public/js/room.js`, `server/worker.mjs` | Seats, host settings, the running match |
| `public/js/heroes/` | The ten models with their skeletons and animations |
| `public/js/audio.js`, `sounds.js`, `bank.js` | Plays the sounds and the music · which sound belongs to what · where each sound lies in `public/sfx/bank.mp3` |
| `public/js/mesh.js`, `rig.js`, `view.js`, `world.js`, `props.js`, `fx.js` | Modelling kit, animation, drawing |

three.js (in `public/vendor`) is included under the MIT licence. All sounds and all music are free of rights (CC0), see `tools/sfx/SOURCES.md`.

## Controls

`PRESETS` and `ACTIONS` in `public/js/input.js` hold the keys; a player can change each of them in the settings.

- Left click only looks: at a hero (skills, cooldowns, treasure, what works on him), a creep, a tower. In a room the player tells whom he looks at (`look` in `room.js`), and only his report carries that hero's cooldowns, never those of somebody he cannot see.
- The Pocket Comet reaches the whole garden (`range: Infinity` in `rules.js`) and strikes after `wait` seconds. Only the side of whoever sent it sees and hears it coming (`ours` in `view.js`); computers on the other side do not dodge it either. Anything with that range can also be aimed on the small map (`wide` and `onMap` in `input.js`).
- Shift or Ctrl with a skill key, or the + over a skill, spends a skill point (`uq`, `ue`, `ur` in `carry.js`).
- Right click walks or attacks when it comes up. Held for 0.15 s and dragged, it moves the camera instead and orders nothing. The edge of the screen moves it too.
- `A` (`X` with WASD), then a click: attack and guard. The click counts for a small circle (`GUARD.click` in `rules.js`): the enemy closest to the pointer in it, heroes first, else the ground. When the target is gone or the place is reached, the hero guards that region (`GUARD.r`), follows nobody further than `GUARD.leash` beyond it, and comes back (`after`, `scan` and `head` in `orders.js`; `tools/guard.mjs` checks it with every hero). On a treasure or a closed chest it breaks it (`wreck` in `sim.js`, blows for a chest: `CRACK` in `rules.js`).
- Auto attack (in the settings, on by default): after a click on somebody, the hero goes on to the next enemy, creep or tower within `GUARD.next` when that one falls (`next` in `orders.js`), until a click on the ground. He walks up to a tower by himself only while soldiers of his side stand in its ring (`cover`). `node tools/next.mjs` checks it with every hero.
- Holding `Tab` shows the stats of all players (`board.js`). In a room they come once a second with everybody's ping (`st` in `room.js`); each player reports his own ping (`lag`).
- Holding a skill key shows how far it goes and what it touches; letting go uses it.
- Space or `H` puts the camera back over the hero, held down it follows him. `minimap.js` draws the small map and takes its clicks.

## Attacks and skills

An attack begins only when the target is inside the hero's range (`atk.melee` or `atk.range`), and then it lands: a blow reaches `LEASH` further, a shot follows. Only `lose` in `sim.js` gets somebody out of it (leap, push, swap, hiding, going underground), or ice and spinning blades in the way. `type` in `SKILLS` says how a skill is aimed: `unit`, `line`, `area`, `place`, `dir` or `self`.

## Towers

A tower or a Heart strikes `SIEGE.range` far (in `rules.js`), which is the ring on the ground. Nobody hurts it from where it cannot strike back: for a tower everybody's attack reaches only to `SIEGE.step` inside the ring (`reach` in `sim.js`), and skills and treasures count only when they were used from inside it (`enter` and `faces`). `node tools/tower.mjs` checks this with every hero, skill and treasure from every distance.

Inside that ring nobody of the other side stays hidden, neither in tall grass nor invisible (`lit` in `sim.js`): the tower strikes him, and its team sees him half transparent and can aim at him. He stays invisible all the same, so one step out of the ring hides him again. An invisible hero starts no attack by himself on auto attack or on guard, because that would give him away.

Left alone for `SIEGE.heal.after` seconds, with no enemy soldier in its ring, a tower or Heart wins back `SIEGE.heal.rate` of its health every second.

## Sounds and music

The sounds are recordings of real things: blades, bows, a rifle, chains, water, stone, wood, leaves, birds. `tools/sfx/recipe.py` says how each sound is cut and layered, `python3 tools/sfx/build.py <folder with the recordings>` makes `public/sfx/bank.mp3` and `public/js/bank.js`. A sound that repeats has several takes and changes a little in pitch.

`sounds.js` decides what is played when, how loud, and from which side. To change the mix, change the numbers there. In the practice arena, "Listen to a sound" plays each one by its name. The music (`LISTS` in `audio.js`) is streamed: one tune in the menu, four in a match, its own for the bases, for winning and for losing.

## Experience

Whoever strikes the last blow has the experience in the same moment, whether by hand, with a skill, a turret or a treasure (`gain` in `sim.js`). A hero who falls to a tower or a soldier counts for the one who hurt him in the last eight seconds. Nothing lies on the ground. In the base attack, heroes close to a falling enemy soldier get one point as well. The amounts are in `XP` in `rules.js`, and `node tools/xp.mjs` checks them.

## Changing numbers

Change them in `public/js/rules.js` only; the hover texts follow by themselves. Then:

1. `node tools/skills.mjs` checks the levels of the skills, and that no press is lost: what cannot happen at once waits in line (`press` and `next` in `sim.js`). `node tools/rules.mjs` plays every skill and treasure and checks that it does exactly what the number says. `node tools/hits.mjs` checks that every attack that begins also lands, `node tools/guard.mjs` that a hero guards the place afterwards.
2. `node tools/balance.mjs 260 8 150 40` and the same with `ORD=1` in front (click-to-attack play) lets the computers fight. Free for all: a fair share is 17%. Team fight and base: 50%. One on one: 50%.
3. Raise `VER` in `public/js/wire.js`, so open pages reload instead of playing by old rules.
