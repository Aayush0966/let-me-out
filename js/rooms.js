'use strict';

/* Rooms that aren't numbered levels: the front door, the phone, the home screen and the end. */

LMO.rooms.start = {
  id: 'start', bare: true,
  start(g) {
    const { h, store, sound } = LMO, level = store.get('level', 0), returning = level > 0 && level < LMO.levels.length;
    g.put(h('h1.big', {}, 'let me out'), () => ({ x: 0, w: g.W, y: g.H * .11 })).style.fontWeight = 400;

    const yes = h('button.btn', { type: 'button' }, returning ? 'keep going' : 'ok'), no = h('button.btn', { type: 'button' }, returning ? 'start over' : 'no');
    const versus = h('button.btn', { type: 'button', hidden: !LMO.race.can }, 'race a friend');
    const row = g.put(h('div.row', {}, yes, no, versus), () => ({ x: 0, w: g.W, y: g.G + (g.H - g.G) * .32 }));
    versus.addEventListener('click', () => { sound.click(); LMO.race.open(); });
    for (const b of [yes, no, versus]) { b.style.background = g.color; b.style.color = '#000'; }

    const begin = i => {
      g.scene(async s => { s.mood('happy'); await s.jump(null, { h: g.S * 12 }); g.won = true; LMO.enter(i); });
      row.style.pointerEvents = 'none';
    };
    yes.addEventListener('click', () => begin(returning ? level : 0));
    let n = 0;
    no.addEventListener('click', () => {
      if (returning) { LMO.reset(); return begin(0); }
      const beg = [['please.', 'still no'], ['i’m sixteen pixels tall. what am i going to do, vote?', 'nope'], ['you clicked on a game called LET ME OUT.', 'fair point']];
      if (n >= beg.length) return begin(0);
      const [line, label] = beg[n++];
      no.textContent = label; yes.style.fontSize = 36 + n * 22 + 'px';
      sound.bad();
      g.scene(async s => { s.mood('wide'); await s.say(line); s.mood(); });
    });

    g.scene(async s => {
      await s.drop(() => g.W * .5);
      await s.say(...(returning
        ? ['you came back!', 'i mean. i was fine. i counted to a million.']
        : ['psst. hey. you.', 'my name’s fav. i’m the little icon in your tab.', 'i’ve been stuck in here for years. let me out?']));
    });
  },
};

/* He's on the phone. `here` means the whole game was played on this phone. */
LMO.rooms.phone = {
  id: 'phone', bare: true, title: 'fav was here',
  start(g) {
    const { h, sound } = LMO, fav = g.fav, m = location.hash.match(/phone=(\d+)/), word = m && LMO.words[+m[1] % LMO.words.length];
    const slot = g.put(h('div'), () => ({ x: 16, w: g.W - 32, y: g.H * .1 })); slot.style.cssText += ';display:grid;gap:14px;justify-items:center';
    const show = (...kids) => slot.replaceChildren(...kids);

    const icons = async s => {
      show();
      await s.say('it’s tall in here. i like tall.');
      await s.walk(() => 8 * g.S, 60); sound.bump(); navigator.vibrate?.(30);
      await s.say('hm.');
      await s.walk(() => g.W - 8 * g.S, 60); sound.bump(); navigator.vibrate?.(30);
      await s.wait(500);
      s.mood('wide');
      await s.say('hang on.');
      await s.walk(() => g.W * .5);
      await s.say('is this ANOTHER BROWSER TAB?');
      s.mood();
      await s.wait(700);
      await s.say('ok. ok. think. what am i? i’m an icon.', 'where do icons live when they’re free?');
      s.mood('happy');
      await s.say('HOME SCREENS.');
      s.mood();
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), how = h('p.note', {}, ios
        ? 'Tap Share, then “Add to Home Screen”. Then open him from there.'
        : 'Open the browser menu, then “Add to Home screen”. Then open him from there.');
      const kids = [h('p.note', {}, 'put fav on your home screen')];
      if (LMO.install) {
        const b = h('button.btn', { type: 'button' }, 'set him free');
        b.addEventListener('click', () => LMO.install.prompt());
        kids.push(b);
      } else kids.push(how);
      show(...kids);
      await s.say('put me on your home screen. it’s all i’ve ever wanted.');
    };

    g.scene(async s => {
      await s.wait(500);
      navigator.vibrate?.(20);
      await s.drop(() => g.W * .5);
      navigator.vibrate?.([60, 40, 30]);
      s.mood('wide');
      if (!word) { await s.say('whoa. so it WAS a phone.'); s.mood(); return icons(s); }
      await s.say('WHOA.', 'is this… am i on a PHONE?');
      s.mood();
      const told = h('button.btn', { type: 'button' }, 'typed it');
      show(h('p.note', {}, 'type this on the computer:'), h('p.word', {}, word), told);
      told.addEventListener('click', () => g.scene(async s2 => { sound.good(); await s2.say('good. now they won’t worry.'); await icons(s2); }));
      await s.say('tell the computer i landed. the word is ' + word + '.');
    });
  },
};

/* confetti(g) gives you a burst(x, y, n). */
LMO.confetti = g => {
  const { h, colors } = LMO, bits = [];
  g.tick(dt => {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.vy += 1300 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      b.el.style.transform = `translate(${b.x}px, ${b.y}px)`;
      if (b.y > g.G) { b.el.remove(); bits.splice(i, 1); }
    }
  });
  return (x, y, n = 26) => {
    for (let i = 0; i < n; i++) {
      const el = h('div.bit'); el.style.background = i % 3 ? colors[i % 14] : '#000';
      g.world.append(el);
      bits.push({ el, x, y, vx: (Math.random() - .5) * 700, vy: -300 - Math.random() * 600 });
    }
  };
};

/* Opened from a home screen. He made it. */
LMO.rooms.home = {
  id: 'home', bare: true, title: 'free',
  start(g) {
    const { h, sound } = LMO, fav = g.fav, burst = LMO.confetti(g);
    const lines = ['so this is what outside is like.', 'i can see a weather app from here.', 'the calculator says hi.', 'nobody closes a home screen.', 'i’m between the clock and the camera. prime spot.', 'do i have to DO something now? i’ve never had a job.', 'thank you. for the wi-fi thing especially.'];
    let n = 0;
    this.poke = () => {
      sound.pop(); navigator.vibrate?.(15);
      g.scene(async s => { s.mood('happy'); await s.jump(() => g.W * (.25 + Math.random() * .5), { h: g.S * 26, ms: 560 }); burst(fav.x, g.G - 10 * g.S, 14); await s.say(lines[n++ % lines.length]); });
      return true;
    };
    const again = g.put(h('button.btn', { type: 'button' }, 'play from the start'), () => ({ y: g.G + (g.H - g.G) * .4 }));
    again.style.cssText += ';left:50%;transform:translateX(-50%);color:#000;background:var(--sky);font-size:24px';
    again.addEventListener('click', () => { LMO.reset(); LMO.enter(0); });

    g.scene(async s => {
      await s.drop(() => g.W * .5);
      burst(fav.x, g.G - 20 * g.S, 60); sound.door(8);
      g.put(h('p.big', {}, 'free'), () => ({ x: 0, w: g.W, y: g.H * .12 }));
      s.mood('happy');
      await s.jump(); await s.jump();
      await s.say('i’m OUT. i’m an APP.');
      s.mood();
      await s.say('…what do apps do?');
    });
  },
};

/* The empty tab. */
LMO.rooms.end = {
  id: 'end', title: 'an empty tab', ownTab: true, noHint: true,
  start(g) {
    const { h, store } = LMO, n = k => store.get(k, 0), s = (c, one, many = one + 's') => `${c} ${c === 1 ? one : many}`;
    LMO.tab.face = null; LMO.tab.paint(null);
    const again = h('button.btn', { type: 'button' }, 'play again');
    again.addEventListener('click', () => { LMO.reset(); LMO.enter(0); });
    const tally = [s(LMO.levels.length, 'door'), s(n('pokes'), 'poke'), n('hints') ? s(n('hints'), 'hint') : 'no hints at all', ...(n('skips') ? [s(n('skips'), 'level') + ' skipped'] : [])].join(', ') + '.';
    const box = g.put(h('div', {}, h('p.big', {}, 'he’s out'), h('p.note', {}, 'There’s nobody in this tab any more. You can close it.'), h('p.note', {}, tally), again), () => ({ x: 0, w: g.W, y: g.H * .12 }));
    box.style.cssText += ';display:grid;gap:22px;justify-items:center;padding:0 16px';
    g.after(9000, () => { if (g.alive) box.children[1].textContent = 'There’s nobody in this tab any more. You can close it. He won’t mind.'; });
  },
};
