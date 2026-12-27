# Let Me Out

A little character is stuck in your browser tab and wants out. There are no enemies and nothing to collect. **The browser is the puzzle.**

![Fav, a small black creature with big eyes, standing under the words "let me out"](icons/share.png)

His name is Fav. He's the favicon. Every level is one door and one silly trick, and none of the tricks are on the page.

## Play

On your own, any static host works, and so does double-clicking `index.html`. There is no build step.

To run it from a local server, which also turns on offline support and races:

```
npm install
npm start        # then open http://localhost:8123
```

It's best on a computer with a phone nearby. It also works entirely on a phone, minus one level that needs a visible tab title.

Stuck? There's a **hint** button. Really stuck? Every level can be skipped from the last hint.

<details>
<summary><b>Spoilers: all 14 tricks</b></summary>

| | Level | What you do |
|---|---|---|
| 1 | the wide room | Shrink the window until he can jump the gap |
| 2 | the shy one | Look at another tab. He won't walk while you watch |
| 3 | the locked door | Edit `#door=locked` in the address bar |
| 4 | the heavy button | Zoom in to make him heavy, then back out so he fits the door |
| 5 | the loading bar | Refresh the page |
| 6 | the guard | Turn off your Wi-Fi |
| 7 | the crowd | Find in page |
| 8 | the wall | Cut him, paste him on the other side |
| 9 | the blank page | Print it. The ink only shows on paper |
| 10 | the obvious button | Press it, regret it, press Back |
| 11 | the ceiling | Play a tiny platformer in the tab's title |
| 12 | the scanner | Save him as a PNG, then drag the file back in |
| 13 | the big hole | Drag a second window over the hole. He walks across both |
| 14 | the ugly door | It's a QR code. He jumps to your phone |

After that, look at your phone.

</details>

![Fav halfway across a bridge that is a second browser window](icons/bridge.png)

## Race a friend

![Four Favs in hats racing for one open door. The one in front is in a cage.](icons/race.png)

Two to four players, the same room, one door. **First out wins, and everyone else watches it lock.** Three doors wins the match.

Press **race a friend**, then **make a room**, and send the link or shout the four letters. There are no accounts. Phones and computers can race each other.

Each room has four locks between you and the door, and how far along the floor you are is how close you are to getting out. You get one of each of these per room:

| | |
|---|---|
| **fake clue** | Their poster now tells a lie. It hangs slightly crooked, and tapping it tears it down |
| **swap key** | Their lock changes. If they were already running for the door, they've got one more to do |
| **lock 5s** | A cage. Best served when they're one step from the door |

Poke yourself to heckle everybody.

| Room | What you do |
|---|---|
| the code | Remember the number before it's covered up, and type it on a keypad that keeps moving |
| the key ring | Find the one key that fits, on a wall of keys that nearly do |
| the small print | Scroll sixty clauses and tick the right one |
| the dark room | Your pointer is the torch |
| the cookie wall | Say yes, or no, to people who don't want you to know which button is which |
| the captcha | Pick out everyone who's asleep in a top hat |

The puzzles are different every time, and the same for everyone in the room, so you can shout the answer. Or an answer.

## Add a level

You'll think of one. Make a file in `js/levels/`, add its script tag to `index.html` where you want it to appear, and add a colour to the list in `js/config.js`.

```js
LMO.level({
  id: 'dark', name: 'the dark room',
  hints: ['A nudge.', 'The full answer.'],
  idle: ['he says these if you take too long'],

  start(g) {
    const door = g.door({ x: () => g.W * .84, open: false });

    // Your trick goes here. g.on() tidies up after itself when the level ends.
    g.on(matchMedia('(prefers-color-scheme: dark)'), 'change', () => {
      g.scene(async s => {
        await s.say('oh, that’s much better.');
        await s.leave(door);      // walks over, opens it, goes through
      });
    });

    g.scene(async s => {
      await s.drop(() => g.W * .15);
      await s.say('it’s far too bright in here.');
    });
  },
});
```

A scene is a script of `await`s. Starting a new scene cancels the old one, so players can solve a level while he's still talking.

### Or a race room

Make a file in `js/race/`, add its script tag to `index.html`, and add its id to `ROOMS` in `server/race.mjs`. You write one function that deals a lock. Walking, winning and sabotage come free.

```js
LMO.race.room({
  id: 'doors', name: 'three doors', color: '#4FE0DC', how: 'pick the right one.',

  deal(t) {                               // called for each of the four locks: t.step is 0 to 3
    const right = t.int(1, 3);            // use t.int, t.pick, t.shuffle and t.rnd, so everyone gets the same puzzle
    t.clue('door ' + right, 'door ' + (right % 3 + 1));      // the truth, and a lie for "fake clue"
    for (const n of [1, 2, 3]) {
      const b = LMO.h('button.btn', { type: 'button' }, String(n));
      b.addEventListener('click', () => (n === right ? t.right() : t.wrong('nope.')));
      t.work.append(b);
    }
  },
});
```

`ROOM=doors npm start` plays only that room.

| Where | What |
|---|---|
| `js/race.js` | The lobby, the race, the cages and the standings |
| `js/race/` | One file per race room |
| `server/race.mjs` | The rules. Who's in, who's first, who's in a cage |
| `server/node.mjs`, `server/worker.mjs` | The same races on Node and on Cloudflare |
| `js/engine.js` | Rooms, doors, speech, scenes, and Fav himself |
| `js/art.js` | Every picture, drawn with rectangles |
| `js/sound.js` | Every noise, made with square waves |
| `js/rooms.js` | The start, the phone, the home screen and the end |
| `js/qr.js` | A small QR encoder |

Jump to any level with `#level=wall` or `#level=8` on the end of the address.

## Host it

On GitHub: **Settings → Pages → Deploy from a branch → `main`, `/ (root)`**.

If your address isn't `https://aayush0966.github.io/let-me-out/`, change `home` in `js/config.js` and the `og:image` in `index.html`. The QR code uses the page's real address on its own, and only falls back to `home` when you're playing from localhost or a file.

On your own, nothing you do leaves your computer. There's no server, so the phone and the computer talk by you typing a word.

### Host the races

Races need a server, so a plain static host like GitHub Pages hides the **race a friend** button until you give it one. Cloudflare's free plan is enough:

```
npm run deploy
```

It asks you to log in, then prints an address with the whole game on it, races included. To keep the game on GitHub Pages and only run the races there, put that address in `server` in `js/config.js`.

Anywhere that runs Node works too: `npm install && npm start`, with `PORT` if you need one.

The server knows your nickname and how many locks you've opened. It keeps that in memory and forgets it when the room empties.

## Test

```
npm install && npx playwright install chromium
npm test                 # plays all 14 levels in a real browser
npm test wall bridge     # just those
npm run test:race        # races two to four browsers against each other
```

Tested in Chromium. The tricks use standard browser features and have fallbacks for Safari and Firefox, but those haven't been tested yet.

The typeface is [Jersey 10](https://github.com/scfried/soft-type-jersey), under the SIL Open Font License (`fonts/OFL.txt`).
