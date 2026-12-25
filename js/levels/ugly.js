'use strict';

/* Trick: he jumps to your phone. The last door is a QR code.
   There is no server: the phone tells you a word, and you type it here. */
LMO.words = ['pickle', 'noodle', 'wobble', 'muffin', 'biscuit', 'pocket', 'turnip', 'waffle', 'bubble', 'button', 'pebble', 'crumpet', 'doodle', 'gherkin', 'sprocket', 'custard'];

LMO.level({
  id: 'ugly', name: 'the ugly door',
  hints: ['That “door” is a QR code. What do you own that eats those?', 'Point your phone’s camera at it and open the link. Fav will tell you a word on your phone. Type it here. No phone? Use the link under the box.'],
  idle: ['(it’s tight in here. point your phone at me.)', '(is it bright out there? i can see a camera. is that a camera?)'],

  start(g) {
    const { h, art, sound, words } = LMO, fav = g.fav;
    const key = Math.floor(Math.random() * words.length), word = words[key];
    const local = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname) || location.protocol === 'file:';
    const url = (local ? LMO.home : location.origin + location.pathname.replace(/index\.html$/, '')) + '#phone=' + key;

    const grid = LMO.qr(url), n = grid.length, edge = 3, side = n + edge * 2;
    const cell = Math.max(3, Math.floor(Math.min(g.H * .5, g.W * .62) / side)), size = side * cell;
    const cv = art.canvas(size, size), c = cv.getContext('2d');
    const x = () => g.W * (g.W < 700 ? .5 : .66);
    g.put(h('div.ink'), () => ({ x: x() - size / 2 - 2 * g.S, y: g.G - size - 2 * g.S, w: size + 4 * g.S, h: size + 2 * g.S }));
    g.put(cv, () => ({ x: x() - size / 2, y: g.G - size, w: size, h: size }));

    let inside = false, crumble = null, t = 0;
    const bits = grid.flatMap((row, y) => row.map((on, i) => (on ? { x: i, y, v: 0, wait: Math.random() * .7 } : null))).filter(Boolean);
    const face = art.canvas(16, 16);
    const paint = dt => {
      t += dt;
      c.fillStyle = '#fff'; c.fillRect(0, 0, size, size);
      c.fillStyle = '#000';
      for (const b of bits) {
        if (crumble) { b.wait -= dt; if (b.wait < 0) { b.v += 90 * dt; b.y += b.v * dt; } }
        c.fillRect((b.x + edge) * cell, Math.round((b.y + edge) * cell), cell, cell);
      }
      if (inside) {
        const w = 9 * cell, o = (size - w) / 2;
        c.fillStyle = '#fff'; c.fillRect(o, o, w, w);
        art.fav(face.getContext('2d'), { eyes: t % 3 < .12 ? 'shut' : 'open', px: Math.floor(t / 1.7) % 2 });
        c.imageSmoothingEnabled = false;
        c.drawImage(face, o + cell / 2, o + cell / 2, 8 * cell, 8 * cell);
      }
    };
    paint(0);
    g.tick(paint);

    const door = { hole: cv, x, alt: 0, isOpen: true };
    const voice = { quiet: true, pitch: 1.2, anchor: () => ({ x: x(), y: g.G - size - 3 * g.S }) };
    Object.defineProperty(g, 'narrator', { value: voice });

    if (LMO.touch) {
      this.after = () => { LMO.finish(); LMO.go('phone', { here: true }); };
      return g.scene(async s => {
        await s.drop(() => g.W * .14);
        await s.say('that’s the ugliest door i’ve ever seen.', 'it’s one of those doors that goes to a phone.');
        await s.wait(500);
        s.mood('wide');
        await s.say('hang on. what’s this we’re on now?', 'have i been on a phone THE WHOLE TIME?');
        s.mood();
        await s.walk(x);
        inside = true; g.win(door);
      });
    }

    const input = h('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'his word', maxLength: 16, ariaLabel: 'The word Fav told you on your phone' });
    const form = h('form', {}, h('p.note', {}, 'he’ll tell you a word when he lands.'), h('div.ticket', {}, input, h('button.btn', { type: 'submit' }, 'he landed')));
    form.style.cssText = 'display:grid;gap:14px;justify-items:center';
    const slim = g.W < 700;
    const ticket = g.put(h('div', { hidden: true }, form, h('p.note.link', {}, 'no phone? ', h('a', { href: url, target: '_blank' }, 'send him to another tab'))), () => (slim ? { x: 0, w: g.W, y: 16 } : { x: g.W * .04, w: g.W * .42, y: g.H * .2 }));
    ticket.lastChild.style.marginTop = '22px';

    let wrong = 0;
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (g.won || crumble) return;
      const got = input.value.trim().toLowerCase().replace(/[^a-z]/g, '');
      if (got !== word) {
        sound.bad(); form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
        return g.scene(s => s.as(voice, got ? ['(that’s not the word.)', '(you’re making words up.)', '(scan me first! the word’s on the phone!)'][wrong++ % 3] : '(you have to type it.)'));
      }
      input.blur(); ticket.hidden = true;
      g.scene(async s => {
        inside = false; crumble = true;
        sound.pop(); sound.hiss(1.2, .1);
        g.title('…'); LMO.tab.face = null; LMO.tab.paint(null);
        await s.wait(2200);
        LMO.finish();
        g.win(door);
      });
    });

    g.scene(async s => {
      await s.drop(() => g.W * .14);
      await s.say('that is the ugliest door i’ve ever seen.');
      s.look(1, -.5);
      await s.say('it goes to your phone, doesn’t it?', 'phones have pockets. i’ve always wanted a pocket.');
      s.look();
      await s.walk(() => x() - size / 2 - 14 * g.S);
      await s.say('this is it, then. thanks for the lift.');
      s.mood('happy');
      fav.perched = true;
      await s.jump(x, { alt: size / 2 - 8 * g.S, h: g.S * 16, ms: 560 });
      fav.hidden = true; fav.perched = false; fav.alt = 0; s.mood();
      inside = true; sound.pop();
      ticket.hidden = false;
      await s.wait(300);
      await s.as(voice, '(scan me! scan me with your phone!)');
    });
  },
});
