'use strict';

/* Trick: refresh the page. The oldest trick there is. */
LMO.level({
  id: 'loading', name: 'the loading bar',
  hints: [
    'It is never going to finish by itself. What do you do when a page gets stuck?',
    'Refresh the page. Your progress is saved.',
  ],
  idle: ['any second now.', 'ninety-nine is basically a hundred. isn’t it?', 'i had a friend who waited for one of these. he’s a skeleton gif now.', 'what do you normally do when a page gets stuck?'],

  start(g) {
    const { h, session, sound } = LMO;
    const door = g.door({ x: () => g.W * .84, open: false, sign: 'loading' });
    const fill = h('div'), bar = g.put(h('div.bar', {}, fill), () => ({ x: g.W * .12, y: g.H * .29, w: g.W * .76, h: 9 * g.S }));
    const pct = g.put(h('div.pct', {}, '0%'), () => ({ x: 0, y: g.H * .08, w: g.W }));
    const set = n => { pct.textContent = Math.floor(n) + '%'; fill.style.width = `calc(${n / 100} * (100% - var(--u) * 4))`; g.title(`${Math.floor(n)}% loaded`); };
    const run = (from, to, ms) => new Promise(done => {
      let p = 0;
      const off = g.tick(dt => { p = Math.min(1, p + dt * 1000 / ms); set(from + (to - from) * p); if (p === 1) { off(); done(); } });
    });

    const refreshed = g.fresh && session.get('stuck');
    session.set('stuck', true);
    g.cleanup(() => { if (g.won) session.drop('stuck'); });

    if (refreshed) {
      set(0);
      g.scene(async s => {
        await s.drop(() => g.W * .3);
        await s.hold(run(0, 100, 900));
        session.drop('stuck');
        door.sign('loaded'); door.open();
        s.mood('wide');
        await s.say('did you just turn the universe off and on again?');
        s.mood();
        await s.say('…and it WORKED?');
        await s.leave(door);
      });
      return;
    }

    set(0);
    g.scene(async s => {
      await s.drop(() => g.W * .3);
      await s.hold(run(0, 99, 1500));
      await s.say('nearly there.');
      await s.wait(900);
      await s.say('nearly there.');
      s.look(0, -1);
      await s.wait(700);
      s.look();
      // Percussive maintenance.
      await s.jump(null, { h: g.G - g.H * .29 - 23 * g.S, ms: 520 });
      bar.classList.add('shake'); sound.bump(); set(98);
      await s.wait(500);
      set(99);
      await s.say('it’s stuck.');
    });
  },
});
