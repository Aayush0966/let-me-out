'use strict';

/* Trick: look at another tab. He won't move while you watch. */
LMO.level({
  id: 'shy', name: 'the shy one', ownTab: true,
  hints: [
    'He means it. He will not take one step while this page is on your screen.',
    'Switch to a different browser tab. His tab’s title will tell you when it’s safe to come back.',
  ],
  idle: ['still watching. i can feel it.', 'don’t you have other tabs? you look like you have a lot of other tabs.', 'go check your email or something.'],

  start(g) {
    const door = g.door({ x: () => g.W * .84 });
    const stops = [.16, .5, .84 - 9 * 1.6 * g.S / g.W];     // where each trip ends
    let trip = 0, away = 0, stopClock = null, peeked = false;
    const at = f => g.W * f;

    const caught = async s => {
      g.fav.rot = 180; s.mood('wide');
      LMO.sound.bump();
      await s.wait(900);
      await s.say('…');
      await s.tween({ rot: 0 }, 180);
      s.mood();
      await s.say('i got distracted. there was so much room.', 'once more. don’t look.');
    };
    const early = async s => {
      g.fav.alt = g.S * 5; g.fav.perched = true; s.mood('wide');
      await s.wait(600);
      g.fav.perched = false;
      await s.fall(); s.mood();
      await s.say('too soon! i was mid-step!', 'wait until the tab says i’m done.');
    };
    const there = async s => {
      s.mood('happy');
      await s.say('i walked. it was incredible.', 'you should have seen it.');
      s.mood();
      await s.say('ok. you can watch this bit.');
      await s.leave(door);
    };

    const leave = () => {
      if (stopClock || trip >= 2) return;
      g.fav.stop();
      const from = Date.now(), need = 3200 - away, frames = ['walking', 'walking.', 'walking..', 'walking...'];
      let i = 0;
      g.tabSays = '';
      const beat = () => {
        const done = Date.now() - from >= need;
        LMO.tab.write(done ? 'ok, look!' : frames[i++ % 4]);
        LMO.tab.paint({ legs: 'walk', step: i % 2, px: 1, py: .5 });
        if (done && !leave.rang) { leave.rang = true; LMO.sound.good(); }
      };
      leave.rang = false;
      beat();
      const off = g.every(500, beat);
      stopClock = () => { off(); stopClock = null; away += Date.now() - from; };
    };
    const back = () => {
      if (!stopClock) return;
      stopClock();
      g.title(LMO.tab.title);
      const p = Math.min(1, away / 3200), a = stops[trip], b = stops[trip + 1];
      g.fav.alt = 0; g.fav.x = at(a + (b - a) * p);
      if (p < 1) return g.scene(early);
      trip++; away = 0;
      g.scene(trip === 1 ? caught : there);
    };
    g.on(document, 'visibilitychange', () => (document.hidden ? leave() : back()));

    // Another window on top isn't the same thing.
    g.on(window, 'blur', () => g.after(700, () => {
      if (document.hidden || document.hasFocus() || peeked || g.busy || trip >= 2) return;
      peeked = true;
      g.scene(s => s.say('i can still see you. behind that other window.'));
    }));

    g.scene(async s => {
      await s.drop(() => at(stops[0]));
      await s.say('look at that. flat floor. open door.');
      s.look(-1, 1);
      await s.say('…', 'i can’t walk while you’re watching.');
      s.look();
      await s.say('it’s a whole thing. look at something else.');
    });
  },
});
