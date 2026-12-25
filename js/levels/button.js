'use strict';

/* Trick: the Back button. It's a real "undo" if you believe hard enough. */
LMO.level({
  id: 'button', name: 'the obvious button',
  hints: [
    'You’d like to be back in the moment before you pressed that button.',
    `Press your browser’s own Back button${LMO.touch ? '' : ` (or ${LMO.mod === 'Cmd+' ? 'Cmd+[' : 'Alt+Left'})`}. Just once.`,
  ],

  start(g) {
    const { h, sound } = LMO, fav = g.fav;
    let state = 'before', over = null, dreamed = false;
    const spot = () => g.W * .24;
    this.idle = () => (state === 'before' ? ['go on. press it. what’s the worst that could happen?', 'it’s a big friendly button.'] : []);
    history.replaceState({ lmo: 'before' }, '');
    g.cleanup(() => history.replaceState(null, ''));

    const door = g.door({ x: () => g.W * .84, open: false, sign: 'push' });
    const btn = g.put(h('button.btn', { type: 'button' }, 'open the door'), () => ({ x: g.W * .5 - Math.min(120, g.W * .2), y: g.H * .2 }));
    const weight = h('div.weight', {}, '16px');
    let wy = -40 * g.S;
    g.put(weight, () => ({ x: spot() - 15 * g.S, w: 30 * g.S, h: 22 * g.S }));
    const place = () => { weight.style.top = wy + 'px'; weight.style.left = spot() - 15 * g.S + 'px'; };
    place();
    const drop = (to, ms) => new Promise(done => {
      const from = wy; let p = 0;
      const off = g.tick(dt => { p = Math.min(1, p + dt * 1000 / ms); wy = from + (to() - from) * (to() > from ? p * p : p); place(); if (p === 1) { off(); done(); } });
    });
    const floor = () => g.G - 22 * g.S;

    const gameOver = () => {
      const again = h('button.btn', { type: 'button' }, 'try again');
      const lines = ['no', 'still no', 'it’s decorative', 'that ship has sailed', 'you could always go back'];
      let n = 0;
      again.addEventListener('click', () => { again.textContent = lines[Math.min(n++, lines.length - 1)]; sound.bad(); });
      over = h('div.over', {}, h('p.big', {}, 'game over'), h('p.note', {}, 'fav has been flattened. it was your fault.'), again);
      g.world.append(over);
      g.title('game over');
      LMO.tab.face = { eyes: 'dead' }; LMO.tab.paint();
    };

    const squash = async s => {
      s.look(0, -1); s.mood('wide');
      sound.fall();
      await s.hold(drop(floor, 620));
      sound.boom(); g.world.classList.add('shake');
      s.mood('dead'); fav.hidden = true;
      await s.wait(900);
      g.world.classList.remove('shake');
      gameOver();
    };

    btn.addEventListener('click', () => {
      if (g.won) return;
      sound.click();
      if (state === 'before') {
        state = 'after';
        history.pushState({ lmo: 'after' }, '');
        g.scene(squash);
      } else if (state === 'wiser') {
        state = 'smug'; btn.disabled = true;
        g.scene(async s => {
          s.mood('wide'); sound.fall();
          await s.hold(drop(floor, 620));
          sound.boom();
          await s.say('SEE?');
          s.mood();
          pushIt(s);
        });
      }
    });

    const pushIt = async s => {
      await s.walk(() => door.x() - 12 * g.S);
      await s.say('hang on. what does that sign say?');
      door.open();
      await s.say('it says push. it has ALWAYS said push.');
      await s.leave(door);
    };

    const rewind = () => {
      over?.remove(); over = null;
      fav.hidden = false; fav.x = spot(); fav.alt = 0;
      LMO.tab.face = {}; g.title('let me out');
      sound.tone(120, .6, { to: 1400, vol: .05 });
      fav.sx = 2; fav.sy = .2;
      g.scene(async s => {
        s.mood('wide');
        await s.hold(drop(() => -40 * g.S, 500));
        s.look(); await s.wait(300);
        await s.say(dreamed ? 'why would you go FORWARD?' : 'whoa.');
        if (!dreamed) await s.say('i dreamed you pressed the button.');
        dreamed = true;
        s.mood();
        await s.walk(() => g.W * .4);
        state = 'wiser';
        await s.say('nobody touch the button. i’m going to try something.');
        await pushIt(s);
      });
    };

    g.on(window, 'popstate', e => {
      if (g.won) return;
      if (e.state?.lmo === 'before' && state === 'after') rewind();
      else if (e.state?.lmo === 'after' && state !== 'after') { state = 'after'; fav.x = spot(); g.scene(squash); }
    });

    g.scene(async s => {
      await s.drop(spot);
      await s.say('finally. a normal level.', 'big button. closed door. even you can do this one.');
    });
  },
});
