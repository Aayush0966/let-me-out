'use strict';

/* Trick: print the page. The invisible ink only shows up on paper (or in the preview). */
LMO.level({
  id: 'blank', name: 'the blank page', keys: true,
  hints: [
    'The poster is blank on a screen. Is there somewhere else a web page can go?',
    `Press ${LMO.touch ? 'Share, then Print,' : LMO.mod + 'P'} and read the preview. You don’t need a printer. Then cancel, and type the code on the keypad.`,
  ],
  idle: ['invisible ink. classic. it only shows up on paper.', 'where does a page go to become… a page?', 'you don’t need a printer. you just need to nearly print.'],

  start(g) {
    const { h, session, sound } = LMO;
    let code = session.get('code');
    if (!code) { code = String(1000 + Math.floor(Math.random() * 9000)); if (/^(1234|(\d)\2{3})$/.test(code)) code = '4096'; session.set('code', code); }
    g.cleanup(() => { if (g.won) session.drop('code'); });

    g.print(
      h('p', {}, 'Oh good, you found the ink. The code is'), h('strong', {}, code),
      h('p', {}, 'Go back and type it in. Quickly. He gets chatty.'),
      h('small', {}, 'You don’t have to print this. Think of the trees.'),
    );

    const door = g.door({ x: () => g.W * .87, open: false });
    const slim = g.W < 620;
    g.put(h('div.poster', {}, 'this page is intentionally left blank'), () => ({ x: g.W * (slim ? .06 : .34), y: g.H * (slim ? .16 : .08), w: g.W * (slim ? .38 : .15), h: g.H * (slim ? .22 : .31) }));

    let typed = '', tries = 0, locked = false;
    const out = h('output', {}, '····');
    const pad = g.put(h('div.pad', { role: 'group', ariaLabel: 'Keypad' }, out), () => { const w = slim ? g.W * .4 : Math.max(26 * g.S, 150); return { x: g.W * (slim ? .54 : .67) - (slim ? 0 : w / 2), y: g.H * (slim ? .16 : .075), w }; });
    const show = () => { out.textContent = typed.padEnd(4, '·'); };
    const special = {
      1234: 'nobody’s that lazy. …i already tried it.', '0000': 'the default. optimistic.', 1111: 'you’re just leaning on it.', 4321: 'the lazy one, but backwards.',
      1337: 'hello, fellow teenager.', 8008: 'grow up.', 5318: 'grow up. upside down.', 2580: 'straight down the middle. bold.', 4040: 'code not found.',
    };
    const press = d => {
      if (locked || typed.length >= 4) return;
      typed += d; show(); sound.tone(500 + d * 50, .06, { vol: .04 });
      if (typed.length < 4) return;
      locked = true;
      g.after(350, () => {
        if (typed === code) {
          sound.good(); door.open();
          return g.scene(async s => {
            s.mood('wide'); await s.say('you read the invisible ink!'); s.mood();
            await s.say('did you actually print it? …it’s fine. i won’t tell the trees.');
            await s.leave(door);
          });
        }
        tries++; sound.bad(); pad.classList.remove('shake'); void pad.offsetWidth; pad.classList.add('shake');
        const line = special[typed] || ['nope.', 'you’re guessing.', 'only eight thousand or so to go.', 'the answer’s on the poster. really.'][(tries - 1) % 4];
        typed = ''; show(); locked = false;
        g.scene(s => s.say(line));
      });
    };
    for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]) {
      const b = h('button', { type: 'button' }, String(d));
      if (!d) b.style.gridColumn = '2';
      b.addEventListener('click', () => press(String(d)));
      pad.append(b);
    }
    g.on(document, 'keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') { typed = typed.slice(0, -1); show(); }
    });
    g.on(window, 'afterprint', () => { if (!g.won && !typed) g.scene(s => s.say('well? what did the paper say?')); });

    g.scene(async s => {
      await s.drop(() => g.W * .14);
      await s.say('a door, a keypad, and a very smug poster.');
      s.look(1, -1);
      await s.say('the code’s on that poster. i KNOW it is.', 'it’s in invisible ink.');
      s.look();
    });
  },
});
