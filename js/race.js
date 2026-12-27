'use strict';

/* Race escape. Two to four players, the same room, one door. First out wins, and it locks behind them.
   The server (server/race.mjs) decides everything that matters. This file asks nicely and draws what it's told. */
{
  const { h, art, sound, store, session, clamp, lerp } = LMO;
  const $ = id => document.getElementById(id);
  const STEPS = 4;                                                  // locks per room. the server says the same.
  const colors = ['#FFD21F', '#FF9CCB', '#5BE3A6', '#6CC7FF'];      // one per seat, only ever shown on black
  const letters = 'BCDFGHJKLMNPQRSTVWXZ';                           // no vowels, so no accidents
  const names = ['pickle', 'noodle', 'wobble', 'muffin', 'biscuit', 'turnip', 'waffle', 'crumpet', 'gherkin', 'sprocket', 'custard', 'pebble'];
  const taunts = [
    'hurry up, would you.', 'i can smell the door from here.', 'you walk like a jpeg.', 'that clue’s fake, by the way.', 'look behind you.', 'is that your FIRST browser?',
    'my door. mine.', 'beep beep.', 'i’ve seen faster loading bars.', 'left a bit.', 'they gave YOU a hat?', 'no rush. really.',
  ];
  const sore = ['no no no no.', 'i was RIGHT there.', 'my hand was on the handle.', 'best of fifty?', 'the door blinked first.', 'i let them have that one.', 'i want a rematch and a lawyer.'];
  const any = list => list[Math.floor(Math.random() * list.length)];

  const race = LMO.race = {
    rooms: {}, colors, STEPS, state: null, code: '',
    /* A plain static host has nobody to run the race, unless js/config.js says who does. */
    can: !!LMO.server || !(location.protocol === 'file:' || /\.github\.io$/.test(location.hostname)),
    room(def) { this.rooms[def.id] = def; },
  };
  const who = seat => race.state?.players.find(p => p.seat === seat);
  const me = () => who(race.state?.you);

  /* The same numbers for everybody in the race. */
  const dice = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ------------------------------------------------ the line to the server */

  let ws = null, tries = 0, retry = 0;
  const send = msg => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };
  setInterval(() => send({ t: 'ping' }), 20000);

  const token = () => {
    let t = session.get('seat');
    if (!t) session.set('seat', t = [...crypto.getRandomValues(new Uint32Array(3))].map(n => n.toString(36)).join(''));
    return t;
  };
  const connect = fresh => {
    const at = new URL('/race/' + race.code, LMO.server || location.origin);
    at.protocol = at.protocol.replace('http', 'ws');
    let name = store.get('name');
    if (!name) store.set('name', name = any(names));
    at.search = new URLSearchParams({ token: token(), name, ...(fresh && { new: 1 }) });
    const line = ws = new WebSocket(at);
    line.onmessage = e => { if (ws === line) { tries = 0; hear(JSON.parse(e.data)); } };
    line.onclose = e => {
      if (ws !== line) return;
      ws = null;
      if (e.code === 4002) return race.make();                      // somebody's already using that code
      const why = { 4001: 'that room’s full. four of me is plenty.', 4003: 'you’re already racing in another tab.' }[e.code];
      if (why || ++tries > (race.state ? 7 : 2)) return lose(why || (race.state ? 'the line went dead.' : 'nobody’s answering. is there a server?'));
      retry = setTimeout(connect, Math.min(4000, 250 * 2 ** tries));
      if (race.state) score();
    };
  };
  const hangUp = () => { const line = ws; ws = null; clearTimeout(retry); tries = 0; race.state = null; line?.close(4004); };
  const lose = why => { hangUp(); race.why = why; LMO.go('race'); };

  race.join = code => { hangUp(); race.code = code; connect(); };
  race.make = () => { hangUp(); race.code = Array.from({ length: 4 }, () => any(letters)).join(''); connect(true); };
  race.leave = () => { hangUp(); history.replaceState(null, '', location.pathname + location.search); LMO.go('start'); };
  race.drop = () => ws?.close();   // for the tests: what a tunnel does to your phone
  /* From the front door, or from a link somebody sent you. */
  race.open = () => {
    const code = location.hash.match(/^#race=([a-z]{4})$/i);
    LMO.go('race');
    if (code) race.join(code[1].toUpperCase());
  };
  $('leave').addEventListener('click', () => { sound.click(); race.leave(); });

  /* Every message is the whole state of the race, plus `ev`, the thing that just happened. */
  const key = s => (s.phase === 'lobby' ? 'lobby' : (s.phase === 'race' ? 'race' : 'after') + s.round.seed);
  const hear = s => {
    if (!race.state) history.replaceState(null, '', '#race=' + race.code);
    race.state = s;
    score();
    const r = LMO.room, here = r?.key, finale = s.phase !== 'race' && s.phase !== 'lobby' && here === 'race' + s.round.seed;
    if (here === key(s) || finale) r.hear?.(s.ev || {}, s); else race.show();
  };
  race.show = () => {
    const s = race.state;
    if (!s || LMO.room?.key === key(s)) return;
    const [name, color] = s.phase === 'lobby' ? ['lobby', '#6CC7FF'] : s.phase === 'race' ? ['racing', race.rooms[s.round.room].color] : ['standings', colors[s.winner] || '#fff'];
    LMO.go(name, { color, unit: Math.max(3, Math.round(clamp(Math.min(innerWidth, innerHeight * 1.25) / 125, 3, 7) * .8)) });
    LMO.room.key = key(s);
    LMO.tab.color = colors[s.you]; LMO.tab.paint();
  };

  /* ------------------------------------------------ the bar along the bottom */

  const score = () => {
    const { players, goal, you } = race.state;
    $('score').replaceChildren(...players.map(p => {
      const el = h('div.who' + (p.seat === you ? '.you' : '') + (p.here ? '' : '.away'), { title: p.name, role: 'img', ariaLabel: `${p.name}, ${p.wins} of ${goal} doors` }, art.icon(16, colors[p.seat], { px: 1 }), h('b', {}, p.name),
        ...Array.from({ length: goal }, (_, i) => h('i' + (i < p.wins ? '.won' : ''))));
      el.style.setProperty('--c', colors[p.seat]);
      return el;
    }), ...(ws ? [] : [h('span.pulse', {}, 'reconnecting…')]));
  };

  /* How far below the floor the buttons go: under the names, above the bar, even on a phone lying down. */
  const below = (g, wide = 44) => (g.H < 460 ? 27 : g.W < 700 ? 64 : wide);

  /* ------------------------------------------------ everybody in the room */

  /* Hats on, names under their feet. arrive(actor, player) puts a new one somewhere. */
  const cast = (g, arrive) => {
    const on = new Map();
    const all = {
      get: seat => on.get(seat),
      each: fn => on.forEach(fn),
      sync() {
        const { players, you } = race.state;
        for (const [seat, a] of on) if (!players.some(p => p.seat === seat)) {
          a.voice.clear(); a.fav.stop(); a.fav.el.remove(); a.tag.remove();
          g.friends = g.friends.filter(f => f !== a.fav); on.delete(seat);
        }
        for (const p of players) {
          let a = on.get(p.seat);
          if (!a) {
            const fav = p.seat === you ? g.fav : g.friend(0);
            a = { seat: p.seat, fav, tag: g.put(h('div.tag')), voice: new LMO.Speech(g) };
            fav.el.append(Object.assign(art.hat(p.seat, colors[p.seat]), { className: 'hat' }));
            if (p.seat !== you) { fav.el.style.zIndex = 4; fav.pitch = [.8, 1.15, 1.35, .65][p.seat]; }
            a.voice.el.style.color = a.tag.style.color = colors[p.seat];
            on.set(p.seat, a);
            arrive(a, p);
          }
          a.tag.textContent = p.seat === you ? 'you' : p.name;
          a.fav.el.classList.toggle('away', !p.here);
        }
      },
      shout(seat, text, hold = 1100) { const a = on.get(seat); if (a && !a.fav.hidden) a.voice.say(text, a.fav, { hold }).then(() => a.voice.clear()); },
    };
    g.tick(() => { for (const a of on.values()) { a.tag.style.left = a.fav.x + 'px'; a.tag.style.top = g.G + 6 + (g.W < 700 && a.seat % 2 ? 22 : 0) + 'px'; a.tag.hidden = a.fav.hidden; } });
    return all;
  };
  const drop = async (g, a, x) => { a.fav.hidden = false; a.fav.x = x(); a.fav.alt = g.G + 8 * g.S; await a.fav.fall(); };
  /* Poke yourself to say something to everybody. */
  const heckle = () => { sound.pop(); send({ t: 'say', n: Math.floor(Math.random() * taunts.length) }); return true; };
  const line = n => taunts[n % taunts.length];

  /* ------------------------------------------------ the way in */

  LMO.rooms.race = {
    id: 'race', bare: true,
    start(g) {
      const why = race.why; race.why = null;
      const guess = location.hash.match(/^#race=([a-z]{4})$/i)?.[1].toUpperCase() || '';
      g.put(h('h1.big', {}, 'race'), () => ({ x: 0, w: g.W, y: g.H * .11 })).style.fontWeight = 400;
      const make = h('button.btn', { type: 'button' }, 'make a room'), back = h('button.btn', { type: 'button' }, 'back');
      const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'code', maxLength: 4, value: why ? guess : '', ariaLabel: 'A friend’s room code' });
      const form = h('form.ticket.code', {}, input, h('button.btn', { type: 'submit' }, 'join'));
      const row = g.put(h('div.row', {}, make, form, back), () => ({ x: 0, w: g.W, y: g.G + (g.H - g.G) * .26 }));
      for (const b of row.querySelectorAll('.btn')) { b.style.background = g.color; b.style.color = '#000'; }

      const knock = () => { row.style.pointerEvents = 'none'; g.scene(async s => { await s.jump(null, { h: g.S * 5, ms: 260 }); await s.say('knock knock.'); }); };
      make.addEventListener('click', () => { sound.click(); knock(); race.make(); });
      back.addEventListener('click', () => { sound.click(); race.leave(); });
      form.addEventListener('submit', e => {
        e.preventDefault();
        const code = input.value.toUpperCase().replace(/[^A-Z]/g, '');
        if (code.length !== 4) { sound.bad(); form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); return; }
        input.blur(); knock(); race.join(code);
      });

      g.scene(async s => {
        await s.drop(() => g.W * .5);
        if (why) { s.mood('wide'); await s.say(why); return s.mood(); }
        if (guess) return;
        await s.say('there are more of me?', 'two to four players. one door. first out wins.');
      });
    },
  };

  /* ------------------------------------------------ waiting for friends */

  LMO.rooms.lobby = {
    id: 'lobby', racing: true, poke: heckle, title: 'waiting for friends',
    start(g) {
      const link = location.origin + location.pathname.replace(/index\.html$/, '') + '#race=' + race.code;
      const spot = seat => () => g.W * (.5 + (seat - 1.5) * (g.W < 700 ? .23 : .15));

      const copy = h('button.btn', { type: 'button' }, 'copy the link'), copied = text => { copy.textContent = text; g.after(1600, () => { copy.textContent = 'copy the link'; }); };
      copy.addEventListener('click', async () => {
        sound.click();
        try {
          if (LMO.touch && navigator.share) return await navigator.share({ title: 'let me out', text: 'race me out of this room', url: link });
          await navigator.clipboard.writeText(link); copied('copied!');
        } catch (e) { if (e.name !== 'AbortError') copied('it’s in the address bar'); }
      });
      const name = h('input', { type: 'text', autocomplete: 'off', spellcheck: false, maxLength: 12, value: me().name, ariaLabel: 'Your name' });
      let typing = 0;
      name.addEventListener('input', () => { clearTimeout(typing); typing = g.after(250, () => { store.set('name', name.value.trim() || null); send({ t: 'name', name: name.value }); }); });
      name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); });

      const grid = LMO.qr(link), n = grid.length + 4, qr = art.canvas(n, n), c = qr.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, n, n); c.fillStyle = '#000';
      grid.forEach((r, y) => r.forEach((dark, x) => { if (dark) c.fillRect(x + 2, y + 2, 1, 1); }));
      qr.className = 'qr';
      g.put(h('div.lobby', {}, h('div', {}, h('p.note', {}, 'tell your friends this code'), h('p.word', {}, race.code), h('div.ticket', {}, h('label.note', {}, 'you are', name), copy)), qr), () => ({ x: 0, y: 0, w: g.W, h: g.G - 26 * g.S }));

      const go = h('button.btn', { type: 'button' });
      go.style.cssText = 'background:var(--sky);color:#000';
      go.addEventListener('click', () => { sound.click(); send({ t: 'start' }); });
      g.put(h('div.row', {}, go), () => ({ x: 0, w: g.W, y: g.G + below(g) }));

      const people = cast(g, a => drop(g, a, spot(a.seat)));
      const update = () => { const n = race.state.players.length; go.disabled = n < 2; go.textContent = n < 2 ? 'waiting for somebody' : `start with ${n}`; };
      people.sync(); update();
      g.hear = ev => {
        people.sync(); update();
        if (ev.k === 'say') people.shout(ev.who, line(ev.n));
        if (ev.k === 'join' && ev.who !== race.state.you) { sound.pop(); g.after(900, () => people.shout(race.state.you, any(['who’s THAT.', 'nice hat.', 'there’s only one door, you know.', 'i’m fav. no, I’M fav.']))); }
        if (ev.k === 'alone') people.shout(race.state.you, 'they all left.');
      };
      g.after(1000, () => people.shout(race.state.you, race.state.ev?.k === 'alone' ? 'they all left. does that mean i win?' : race.state.players.length > 1 ? 'first one out wins.' : 'it’s just me. for now.', 1800));
    },
  };

  /* ------------------------------------------------ the race itself */

  const tricks = { lie: 'fake clue', swap: 'swap key', lock: 'lock 5s' };

  LMO.rooms.racing = {
    id: 'racing', racing: true, title: 'GO', poke: heckle,
    after: () => race.show(),
    start(g) {
      const { seed, room: id } = race.state.round, room = race.rooms[id], you = race.state.you;
      const slim = () => g.W < 700;
      let started = false, done = false, waiting = false, stunned = 0, bars = null;
      g.title(room.name);

      /* ---- the furniture ---- */

      const door = g.door({ x: () => g.W * (slim() ? .87 : .9), open: false });
      const area = () => {
        const m = 4 * g.S, top = 3 * g.S, room = g.G - 32 * g.S - top;
        if (slim()) { const p = clamp(room * .22, 58, 120); return { poster: { x: m, y: top, w: g.W - 2 * m, h: p }, work: { x: m - g.S, y: top + p + 3 * g.S, w: g.W - 2 * m + 2 * g.S, h: room - p - 3 * g.S } }; }
        const w = Math.min(g.W - 2 * m, 1240), x = (g.W - w) / 2, p = w * .27, tall = Math.min(room, p * .85);
        return { poster: { x, y: top + (room - tall) / 2, w: p, h: tall }, work: { x: x + p + 5 * g.S, y: top, w: w - p - 5 * g.S, h: room } };
      };
      const poster = g.put(h('button.poster.clue', { type: 'button', hidden: true, ariaLive: 'polite' }), () => area().poster);
      const work = g.put(h('div.work', { hidden: true }), () => area().work);
      const intro = g.put(h('div.intro', {}, h('p.name', {}, room.name), h('p.note', {}, room.how), h('p.count')), () => ({ x: 0, y: 0, w: g.W, h: g.G - 28 * g.S }));

      /* ---- the people: how far along the floor you are is how close you are to getting out ---- */

      // A line-up at the start, then four stops. First to reach a stop stands in front, so being ahead always looks like being ahead.
      const lane = seat => { const all = race.state.players; return (Math.max(0, all.findIndex(p => p.seat === seat)) - (all.length - 1) / 2) * (slim() ? Math.min(17, 34 / (all.length - 1 || 1)) : 16) * g.S; };
      const stop = step => lerp(Math.min((slim() ? 50 : 70) * g.S, g.W * .38), g.W * (slim() ? .62 : .64), (step - 1) / (STEPS - 1));
      const places = new Map();
      const spot = (step, seat) => {
        if (!step) { places.delete(seat); return () => (slim() ? 25 : 33) * g.S + lane(seat); }
        if (places.get(seat)?.step !== step) {
          const taken = race.state.players.filter(p => p.seat !== seat && p.step === step).map(p => places.get(p.seat)).filter(q => q?.step === step).map(q => q.back);
          places.set(seat, { step, back: [0, 1, 2, 3].find(n => !taken.includes(n)) });
        }
        const { back } = places.get(seat);
        return () => stop(step) - back * Math.min(16 * g.S, .8 * (stop(2) - stop(1)) / Math.max(1, race.state.players.length - 1));
      };
      const late = race.state.round.in < -500;
      const people = cast(g, (a, p) => {
        if (late || started) { a.fav.x = spot(p.step, a.seat)(); a.fav.hidden = false; if (p.locked > 0) cage(a.seat, p.locked); else move(a.seat); }
        else g.after(120 * a.seat, () => drop(g, a, spot(0, a.seat)));
      });
      const move = async seat => {
        const a = people.get(seat), p = who(seat);
        if (!a || !p || a.caged || done) return;
        a.fav.alt = 0;
        if (p.step < STEPS) { a.fav.mood = 'open'; return a.fav.walk(spot(p.step, seat), 62); }
        // The run for the door takes the same time on every screen.
        door.open(); a.fav.mood = 'happy';
        await a.fav.walk(door.x, (door.x() - stop(STEPS)) / g.S / 1.5);
        if (seat === you) send({ t: 'out' });
      };

      /* ---- the puzzle: one lock at a time, dealt by the room (see js/race/) ---- */

      let table = null, truth = [], lie = [], lying = false, tidy = [];
      const free = () => started && !done && !waiting && !people.get(you)?.caged && performance.now() >= stunned;
      const still = () => { work.inert = !free(); };
      const clear = () => { tidy.forEach(f => f()); tidy = []; work.replaceChildren(); };
      const show = () => { poster.replaceChildren(...(lying ? lie : truth)); poster.classList.toggle('crooked', lying); };
      const shake = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };

      const deal = () => {
        const p = me();
        waiting = false; lying = false;
        clear();
        poster.hidden = work.hidden = p.step >= STEPS;
        if (p.step >= STEPS) return;
        const rnd = dice(seed + p.step * 7919 + p.swaps * 104729), int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
        const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
        const undo = off => { tidy.push(off); return off; };
        table = {
          g, work, step: p.step, rnd, int, shuffle, slim: slim(), pick: list => list[int(0, list.length - 1)],
          clue(real, fake) { truth = [].concat(real); lie = [].concat(fake); show(); },
          right() { if (!free()) return; waiting = true; still(); sound.good(); work.classList.add('solved'); send({ t: 'step', step: me().step + 1 }); },
          wrong(says) {
            if (!free()) return;
            stunned = performance.now() + 900; still(); sound.bad(); shake(work); work.classList.add('stun');
            g.after(910, () => { work.classList.remove('stun'); still(); });
            if (lying) rip(); else if (says) people.shout(you, says, 500);
          },
          /* These stop by themselves when the next lock is dealt. */
          on(target, type, fn) { target.addEventListener(type, fn); undo(() => target.removeEventListener(type, fn)); },
          undo,
          tick: fn => undo(g.tick(fn)),
          after(ms, fn) { const t = g.after(ms, fn); undo(() => clearTimeout(t)); return t; },
          add(el) { g.world.append(el); undo(() => el.remove()); return el; },
        };
        work.className = 'work room-' + id;   // prefixed, so a room called "doors" can't inherit somebody else's style
        room.deal(table);
        still();
      };

      /* A fake clue hangs a little bit crooked. Tap it and it comes off the wall. */
      const rip = () => {
        const f = poster.cloneNode(true); f.classList.add('falling'); f.inert = true;
        g.world.append(f); g.after(700, () => f.remove());
        lying = false; show(); table.peek?.(false);
        sound.snip(); people.shout(you, any(['that clue was FAKE.', 'who hung this. WHO.', 'lies. printed lies.']));
      };
      g.on(poster, 'click', () => { if (started && !done) lying ? rip() : table.peek?.(false); });

      /* ---- being horrible to each other ---- */

      const toss = (kind, from, to) => {
        const a = people.get(from)?.fav, b = people.get(to)?.fav;
        if (!a || !b) return;
        const el = Object.assign(art.rows(art.trick[kind]), { className: 'toss' }), w = 12 * g.S * .8, x0 = a.x; let p = 0;
        el.style.width = el.style.height = w + 'px';
        g.world.append(el);
        a.squash(.8, 1.25); sound.jump();
        const off = g.tick(dt => {
          p = Math.min(1, p + dt / .42);
          el.style.transform = `translate(${lerp(x0, b.x, p) - w / 2}px, ${g.G - 10 * g.S - w - 4 * 26 * g.S * p * (1 - p)}px) rotate(${Math.round(p * 8) * 90}deg)`;
          if (p === 1) { off(); el.remove(); b.squash(1.3, .7); sound.pop(); }
        });
      };
      const cage = (seat, ms, by) => {
        const a = people.get(seat), until = performance.now() + ms;
        if (!a || !(ms > 0)) return;
        a.caged = true; a.fav.stop(); a.fav.alt = 0; a.fav.mood = 'wide';
        const count = h('b'), el = g.put(h('div.cage', {}, count), () => ({ w: 20 * g.S, h: 24 * g.S }));
        if (by !== undefined) count.style.color = colors[by];
        if (seat === you) { still(); bars = g.put(h('div.bars', {}, h('b')), () => ({ x: 0, y: 0, w: g.W, h: g.G - 31 * g.S })); }
        let y = -26 * g.S, v = 0, landed = false;
        const off = g.tick(dt => {
          const floor = g.G - 24 * g.S, left = until - performance.now();
          if (!landed) { v += 900 * g.S * dt; y += v * dt; if (y >= floor) { landed = true; sound.boom(); if (seat === you) shake(g.world); } }
          el.style.top = (landed ? floor : y) + 'px'; el.style.left = a.fav.x - 10 * g.S + 'px';
          count.textContent = Math.max(1, Math.ceil(left / 1000));
          if (seat === you && bars) bars.firstChild.textContent = count.textContent;
          if (left > 0 && !done) return;
          off(); el.remove(); a.caged = false; a.fav.mood = 'open';
          if (seat === you) { bars?.remove(); bars = null; still(); if (!done) sound.good(); }
          move(seat);
        });
      };

      let aiming = null, drawn = '';
      const tray = g.put(h('div.tricks'), () => ({ x: 0, w: g.W, y: g.G + below(g, 34) }));
      const fire = (kind, to) => { aiming = null; send({ t: 'zap', kind, to }); buttons(); };
      const buttons = () => {
        const used = me().used, rivals = race.state.players.filter(p => p.seat !== you);
        if (used[aiming] || rivals.length < 2) aiming = null;
        // Only redraw when it's different, or a press can land on a button that's just been replaced.
        const now = JSON.stringify([started && !done, aiming, used, rivals.map(r => [r.seat, r.name])]);
        if (now === drawn) return;
        drawn = now;
        const button = (pic, text, props, press) => { const b = h('button', { type: 'button', ...props }, pic, text); b.addEventListener('click', press); return b; };
        tray.replaceChildren(...(aiming
          ? [...rivals.map(r => { const b = button(art.icon(16, null, { px: 1 }), r.name, { ariaLabel: `${tricks[aiming]}: ${r.name}` }, () => fire(aiming, r.seat)); b.style.background = colors[r.seat]; return b; }), button('', 'never mind', { className: 'plain' }, () => { aiming = null; buttons(); })]
          : Object.entries(tricks).map(([kind, text]) => button(art.rows(art.trick[kind]), text, { disabled: !started || done || !!used[kind] }, () => {
            sound.click();
            if (rivals.length === 1) return fire(kind, rivals[0].seat);
            aiming = kind; buttons();
          }))));
      };

      /* ---- the end ---- */

      const finale = async winner => {
        done = true; clear(); poster.hidden = work.hidden = true; intro.hidden = true; still(); buttons();
        const w = people.get(winner);
        if (!w) { door.shut(); people.shout(you, 'the door got bored of waiting.'); return g.after(2000, () => g.win(door)); }
        g.next = colors[winner];
        document.getElementById('game').style.setProperty('--next', g.next);
        door.open(); w.fav.mood = 'happy';
        people.each(a => { if (a !== w) { a.fav.stop(); a.fav.alt = 0; a.fav.mood = 'wide'; } });
        if (Math.abs(w.fav.x - door.x()) > 2) await w.fav.walk(door.x, 170);
        w.fav.mood = 'none';
        await w.fav.jump(null, { h: g.S * 5, ms: 220 });
        if (winner === you) return g.win(door);
        w.fav.hidden = true;
        // Slam.
        door.shut(); shake(door.el); shake(g.world); sound.boom();
        g.put(h('div.intro.slam', {}, h('p.name', {}, 'locked'), h('p.note', {}, `${who(winner)?.name || 'somebody'} got out first.`)), () => ({ x: 0, y: 0, w: g.W, h: g.G - 36 * g.S }));
        const lock = g.put(Object.assign(art.rows(art.trick.lock, '#fff', '#000'), { className: 'padlock' }), () => ({ x: door.x() - 6 * g.S, y: g.G - 16 * g.S, w: 12 * g.S }));
        lock.style.height = 12 * g.S + 'px';
        people.shout(you, any(sore), 1500);
        await g.fav.walk(() => door.x() - (17 + 6 * you) * g.S, 110);
        g.fav.squash(.7, 1.2); sound.bump(); g.fav.mood = 'dead';
        g.after(1300, () => g.win(door));
      };

      /* ---- hearing about it ---- */

      g.hear = ({ k, who: seat, ...ev }, s) => {
        if (k === 'out' && !done) return finale(s.winner);
        people.sync();
        if (k === 'say') people.shout(seat, line(ev.n));
        if (done) return;
        if (!started && (k === 'step' || k === 'zap')) start();
        if (k === 'join' && seat === you && started) { deal(); people.each(a => move(a.seat)); }   // back from a dropped line
        if (k === 'step') { move(seat); if (seat === you) deal(); }
        else if (k === 'no') { if (waiting) deal(); else if (me().step === STEPS) g.after(250, () => move(you)); else { sound.bad(); shake(tray); } }
        else if (k === 'zap') {
          if (ev.kind !== 'lie' || ev.to !== you) toss(ev.kind, seat, ev.to);             // you don't see a lie coming
          if (ev.kind === 'lock') cage(ev.to, who(ev.to).locked, seat);
          if (ev.kind === 'swap') {
            if (door.isOpen && !s.players.some(p => p.step === STEPS)) door.shut();
            if (ev.to === you) { deal(); poster.classList.remove('flip'); void poster.offsetWidth; poster.classList.add('flip'); people.shout(you, 'HEY. that’s not my key.'); }
            move(ev.to);
          }
          if (ev.kind === 'lie' && ev.to === you && !waiting) { lying = true; show(); table.peek?.(true); }
        }
        buttons();
      };

      const start = () => {
        if (started) return;
        started = true; intro.remove();
        deal(); buttons(); people.sync();
      };

      people.sync(); buttons();
      const wait = race.state.round.in;
      if (wait <= 0) return start();
      const count = intro.lastChild;
      for (const n of [3, 2, 1]) if (wait > n * 1000) g.after(wait - n * 1000, () => { count.textContent = n; sound.tone(440, .09, { vol: .05 }); });
      g.after(wait, () => { sound.tone(880, .25, { vol: .06 }); start(); });
    },
  };

  /* ------------------------------------------------ who got out */

  LMO.rooms.standings = {
    id: 'standings', racing: true, poke: heckle,
    start(g) {
      const { winner, phase, you, goal } = race.state, w = who(winner), over = phase === 'over';
      const at = seat => Math.max(0, race.state.players.findIndex(p => p.seat === seat)), spot = seat => () => g.W * (.5 + (at(seat) - (race.state.players.length - 1) / 2) * (g.W < 700 ? .23 : .17));
      const line1 = w ? (winner === you ? 'you' : w.name) : 'nobody', line2 = !w ? 'got out. that was embarrassing for everyone.'
        : over ? (winner === you ? 'are free. everybody else lives here now.' : 'is free. everybody else lives here now.')
        : 'got out. the door is locked.';
      g.title(over ? `${w.name} is free` : `${line1} got out`);
      g.put(h('div.intro', {}, h('p.name', {}, line1), h('p.note', {}, line2), over ? '' : h('p.note.pulse', {}, 'next room…')), () => ({ x: 0, y: 0, w: g.W, h: g.G - 42 * g.S }));

      // Doors won, over their heads.
      const people = cast(g, (a, p) => {
        a.doors = g.put(h('div.doors', { ariaHidden: 'true' }, ...Array.from({ length: goal }, (_, i) => h('i' + (i < p.wins ? '.won' : '')))), () => ({ x: spot(a.seat)(), y: g.G - 40 * g.S }));
        if (a.seat === winner && p.wins) a.doors.children[p.wins - 1].classList.add('new');
        if (over && a.seat === winner) { a.fav.el.querySelector('.hat').remove(); a.fav.el.append(Object.assign(art.crown(), { className: 'hat' })); }
        g.after(90 * at(a.seat), async () => {
          await drop(g, a, spot(a.seat));
          if (a.seat !== winner) { a.fav.mood = over ? 'dead' : 'open'; return; }
          a.fav.mood = 'happy'; sound.door(p.wins * 3);
          if (over) LMO.confetti(g)(a.fav.x, g.G - 20 * g.S, 70);
          for (let i = 0; i < (over ? 30 : 5); i++) await a.fav.jump(null, { h: g.S * 9, ms: 420, quiet: i > 0 });
        });
      });
      people.sync();
      g.hear = ev => { people.sync(); if (ev.k === 'say') people.shout(ev.who, line(ev.n)); };

      if (!over) return;
      const again = h('button.btn', { type: 'button' }, 'again'), out = h('button.btn', { type: 'button' }, 'leave');
      for (const b of [again, out]) b.style.cssText = 'background:var(--sky);color:#000';
      again.addEventListener('click', () => { sound.click(); send({ t: 'start' }); });
      out.addEventListener('click', () => { sound.click(); race.leave(); });
      g.put(h('div.row', {}, again, out), () => ({ x: 0, w: g.W, y: g.G + below(g) }));
    },
  };
}
