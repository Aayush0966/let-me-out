'use strict';

/* Trick: turn off the Wi-Fi. The guard only exists while he's connected. */
LMO.level({
  id: 'router', name: 'the guard',
  hints: [
    'A router with no internet is just a box with a hat. Can you take away its internet?',
    'Turn off your computer’s Wi-Fi (or unplug the cable, or use airplane mode). The game keeps working offline. You can turn it back on after this level.',
    'No switch to flick? In Chrome or Firefox: F12, Network tab, change “No throttling” to “Offline”.',
  ],
  idle: ['he never blinks. he’s always so… connected.', 'if only something cut him off mid-sentence.', 'there’s a little fan-shaped icon on your computer. you know the one.'],

  start(g) {
    const { art, h, sound } = LMO;
    const cv = art.canvas(32, 32), c = cv.getContext('2d');
    const x = () => g.W * .52, door = g.door({ x: () => g.W * .85 });
    g.put(cv, () => ({ x: x() - 16 * g.S, y: g.G - 32 * g.S, w: 32 * g.S, h: 32 * g.S }));
    const guard = { pitch: .32, anchor: () => ({ x: x(), y: g.G - (navigator.onLine ? 31 : 17) * g.S }) };
    let t = 0, state = 'guarding';
    g.tick(dt => { t += dt; art.router(c, { on: navigator.onLine, scan: Math.floor(t * 1.4) % 3, arcs: Math.floor(t * 4) % 4 }); });

    const trot = () => {
      const d = [art.dino(0), art.dino(1)].map(k => g.put(k, () => ({ y: g.G - 15 * g.S, w: 16 * g.S, h: 15 * g.S })));
      let dx = -20 * g.S, n = 0;
      const off = g.tick(dt => {
        dx += 95 * g.S * dt; n += dt * 12;
        const hop = Math.max(0, Math.sin((dx / g.W - .42) * 5) * 30 * g.S) * (dx / g.W > .42 && dx / g.W < 1.04 ? 1 : 0);
        d.forEach((el, i) => { el.style.left = dx + 'px'; el.style.marginTop = -hop + 'px'; el.style.visibility = Math.floor(n) % 2 === i ? '' : 'hidden'; });
        if (dx > g.W + 20 * g.S) { off(); d.forEach(el => el.remove()); }
      });
    };

    const sneak = async s => {
      state = 'sneaking';
      s.look(1, 0);
      await s.walk(() => g.W * .85, 21);
      s.look();
      await s.leave(door);
    };
    const down = () => {
      if (state === 'gone') return;
      const again = state === 'lamp';
      state = 'sneaking';
      g.scene(async s => {
        sound.tone(500, .7, { to: 60, vol: .05 });
        if (!again) {
          s.mood('wide');
          await s.as(guard, 'connection lo');
          await s.as(guard, 'zzz');
          s.mood();
          trot();
          await s.wait(1300);
          await s.say('…was that a dinosaur?');
        }
        await sneak(s);
      });
    };
    const up = () => {
      if (state !== 'sneaking') return;
      state = 'lamp';
      g.scene(async s => {
        s.mood('wide');
        await s.as(guard, 'RECONNECTED. WHO’S THERE?');
        await s.say('…i’m a lamp.');
        await s.as(guard, 'HM. NICE LAMP.');
        s.mood();
        s.look(-1, 0);
        await s.say('(wi-fi. off. again. please.)');
        s.look();
      });
    };
    g.on(window, 'offline', down);
    g.on(window, 'online', up);
    this.poke = () => false;

    g.scene(async s => {
      await s.drop(() => g.W * .12);
      if (!navigator.onLine) {
        await s.say('oh, he’s already asleep.', 'your internet must be terrible. thank you.');
        return sneak(s);
      }
      await s.say('shh. that’s the router.', 'he tells the whole internet everything.');
      await s.walk(() => g.W * .3, 24);
      s.mood('wide');
      await s.as(guard, 'HALT. UPLOADING YOUR POSITION.');
      await s.walk(() => g.W * .12, 110);
      s.mood();
      await s.say('see?');
    });
  },
});
