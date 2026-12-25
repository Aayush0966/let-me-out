'use strict';

/* Trick: browser zoom. The room holds still while Fav grows, then shrinks back. */
LMO.level({
  id: 'heavy', name: 'the heavy button', rigid: true,
  hints: LMO.touch
    ? ['He’s too light for the button. Can you make things on this page bigger?', 'Pinch to zoom in. Once the door is open, pinch back out so he fits through it.']
    : ['He’s too light for the button. Your browser can make things bigger.', `Press ${LMO.mod}+ a few times to zoom in. When the door is open, press ${LMO.mod}0 to go back to normal so he fits.`],

  start(g) {
    /* How far you've zoomed since the level began. */
    const dpr = devicePixelRatio, ratio = outerWidth / innerWidth, outer = outerWidth;
    const zoom = () => {
      const pinch = window.visualViewport ? visualViewport.scale : 1;
      if (pinch > 1.02) return pinch;
      const z = devicePixelRatio / dpr;
      if (Math.abs(z - 1) > .01) return z;
      const r = outerWidth / innerWidth / ratio;           // Safari never changes devicePixelRatio
      return outerWidth === outer && Math.abs(r - 1) > .04 ? r : 1;
    };
    const pinched = () => window.visualViewport && visualViewport.scale > 1.02;
    g.zoomed = true;
    g.zoom = () => (pinched() ? 1 : zoom());

    let stage = 'light', timer = 0;
    this.idle = () => ({
      light: ['i’m only sixteen pixels. how big are YOUR pixels?', 'make me bigger. browsers can do bigger.', 'you know when a website’s text is too small? do that.'],
      open: ['i’m stuck out here being enormous.', 'smaller now, please. regular me.'],
    }[stage] || ['…']);

    const plate = { x: () => g.W * .46 };
    let down = 0;
    g.put(LMO.h('div.ink'), () => ({ x: plate.x() - 12 * g.S, y: g.G - (3 - down) * g.S, w: 24 * g.S, h: 4 * g.S }));
    const door = g.door({ x: () => g.W * .84, open: false });
    const tall = 3 * g.S;

    const stomp = async (s, land) => {
      await s.walk(() => plate.x() - (15 + 8 * (g.fav.size - 1)) * g.S);
      g.fav.perched = true;
      await s.jump(plate.x, { alt: tall, h: g.S * 14 });
      return land;
    };
    const hopOff = async (s, dir = -1) => {
      await s.jump(() => plate.x() + dir * (18 + 8 * (g.fav.size - 1)) * g.S, { alt: 0, h: g.S * 6, ms: 320 });
      g.fav.perched = false;
    };

    const change = () => {
      g.measure(); g.layout();
      const z = zoom();
      g.fav.size = z; g.fav.pitch = 1 / z;
      clearTimeout(timer);
      timer = g.after(450, () => {
        if (stage === 'light' && z >= 1.32) return big();
        if (stage === 'light' && z > 1.02) return g.scene(s => s.say('ooh. more.'));
        if (z < .85) return g.scene(s => s.say('too small! i’m a speck! other way!'));
        if (stage === 'open' && z < 1.12) return normal();
        if (stage === 'open' && z > 1.1) return g.scene(s => s.say('still too much of me. all the way back.'));
      });
    };
    const big = () => {
      stage = 'stomping';
      g.scene(async s => {
        s.mood('wide');
        await s.say('oh. OH. i’m ENORMOUS.');
        s.mood();
        if (g.fav.alt > 0) await hopOff(s);
        await stomp(s);
        down = 2; g.layout(); g.fav.alt = tall - 2 * g.S;
        LMO.sound.boom(); g.world.classList.add('shake');
        door.open();
        await s.wait(500);
        await s.say('CLUNK.');
        await hopOff(s, 1);
        stage = 'open';
        if (zoom() < 1.12) return normal();
        await s.walk(() => door.x() - 9 * g.S - 9 * g.S * g.fav.size);
        LMO.sound.bump();
        await s.say('ah.', 'i don’t fit any more.');
      });
    };
    const normal = () => {
      stage = 'done';
      g.scene(async s => {
        await s.say('ahh. my normal size. i’d forgotten my knees.');
        await s.leave(door);
      });
    };

    g.on(window, 'resize', change);
    if (window.visualViewport) g.on(visualViewport, 'resize', change);

    g.scene(async s => {
      await s.drop(() => g.W * .14);
      await s.say('big button. i love a big button.');
      await stomp(s);
      await s.jump(null, { alt: tall, h: g.S * 20, ms: 520 });
      await s.jump(null, { alt: tall, h: g.S * 24, ms: 560 });
      await s.say('nothing. it wants somebody heavy.');
      await hopOff(s);
      s.look(0, 1);
      await s.say('i weigh sixteen pixels.');
      s.look();
    });
  },
});
