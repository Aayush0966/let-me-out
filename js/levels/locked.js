'use strict';

/* Trick: edit the address bar. The door believes whatever the URL says. */
LMO.level({
  id: 'locked', name: 'the locked door',
  hints: [
    'The sign on the door is a copy of something written at the very top of your browser.',
    'Click the address bar. The end of it says #door=locked. Change “locked” to “open” and press Enter.',
  ],
  idle: ['who writes “locked” on a door AND in the address?', 'up. further up. above the page.', 'i can’t reach the address bar. you’ve got the fingers.'],

  start(g) {
    const door = g.door({ x: () => g.W * .8, open: false, sign: 'locked' });
    const opens = /^(open|opened|unlock|unlocked|ajar|wideopen|notlocked|gone|none)$/;
    const said = {
      closed: 'closed isn’t better than locked.', shut: 'shut is just closed with an attitude.', please: 'good manners. still a door.',
      false: 'the door is false. deep. still shut.', true: 'true. it is a door.', fav: 'i’m not the door. i’m the one trying to use the door.',
      lock: 'you removed two letters. it’s now slightly less locked.', '': 'now it’s a door with no opinion. try giving it one.',
    };
    const read = () => {
      const m = decodeURIComponent(location.hash).match(/door=([^&]*)/i);
      return m ? m[1].trim().slice(0, 16) : '';
    };
    const look = () => {
      const now = read(), key = now.toLowerCase().replace(/[^a-z0-9]/g, '');
      door.sign(now || '?');
      if (key === 'locked') return;
      if (opens.test(key)) {
        door.open();
        g.scene(async s => {
          s.mood('wide');
          await s.say('you just… typed it open?');
          s.mood();
          await s.say('remind me never to give you my address.');
          await s.leave(door);
        });
      } else {
        door.el.classList.remove('shake'); void door.el.offsetWidth; door.el.classList.add('shake');
        LMO.sound.bad();
        g.scene(s => s.say(said[key] ?? `the door is now “${now}”. it still won’t open.`));
      }
    };

    const typed = /door=/i.test(location.hash) && !/door=locked/i.test(location.hash);
    if (!typed) history.replaceState(null, '', location.pathname + location.search + '#door=locked');
    g.on(window, 'hashchange', look);
    g.cleanup(() => history.replaceState(null, '', location.pathname + location.search));

    g.scene(async s => {
      await s.drop(() => g.W * .18);
      if (typed) return look();
      await s.walk(() => door.x() - 13 * g.S);
      await s.jump(() => door.x() - 10 * g.S, { h: g.S * 3, ms: 160 });
      LMO.sound.bump(); door.el.classList.add('shake');
      await s.jump(() => door.x() - 17 * g.S, { h: g.S * 3, ms: 200 });
      await s.say('locked.', 'who says it’s locked?');
      s.look(-.4, -1);
      await s.say('oh. it says so up there.');
      await s.wait(1200);
      s.look();
    });
  },
});
