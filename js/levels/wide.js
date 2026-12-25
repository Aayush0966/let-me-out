'use strict';

/* Trick: resize the window. The door is nailed to the far edge of it. */
{
  const upright = LMO.touch && innerHeight > innerWidth;

  LMO.level({
    id: 'wide', name: 'the wide room', rigid: true,
    hints: upright
      ? ['He can jump, but the ceiling is too high. What makes a phone’s ceiling lower?', 'Turn your phone sideways. (Rotation lock has to be off.)']
      : ['He can jump a small hole. This is not a small hole.', 'The door is attached to the right edge of the window. Grab that edge with your mouse and drag it left. If the window is maximised, un-maximise it first.'],
    idle: upright
      ? ['you could turn the whole room, you know.', 'it’s a phone. it has a sideways.']
      : ['who needs a room this wide?', 'the walls move, right? the edges of the window?', 'squash the room. gently. i’m in it.'],

    start(g) { upright ? tall(g) : wide(g); },
  });

  function wide(g) {
    const first = g.W, ledge = first * .27;
    const goal = Math.max(first * .74, Math.min(540, first - 50)), reach = goal - ledge * 2;
    g.ground(() => [[0, ledge], [g.W - ledge, g.W]]);
    const door = g.door({ x: () => g.W - ledge * .42 });
    let going = false, timer = 0, warm = false, wrong = false;

    const check = () => {
      clearTimeout(timer);
      if (going) return;
      if (g.W - ledge * 2 <= reach) timer = g.after(300, cross);
      else if (g.W > first + 40 && !wrong) { wrong = true; g.scene(s => s.say('other way! other way!')); }
      else if (g.W < first - 40 && !warm) { warm = true; g.scene(async s => { s.mood('wide'); await s.say('whoa. it moved. keep going!'); s.mood(); }); }
    };
    const cross = () => {
      going = true;
      g.scene(async s => {
        s.mood('wide'); await s.say('i can make that!'); s.mood();
        await s.walk(() => Math.min(ledge, g.W - ledge) - 5 * g.S, 70);
        await s.jump(() => g.W - ledge + 9 * g.S, { h: g.S * 18, ms: 620 });
        await s.say('interior design. my hero.');
        await s.leave(door);
      });
    };
    g.on(window, 'resize', check);

    g.scene(async s => {
      await s.drop(ledge * .4);
      await s.say('ok. there’s a door over there.');
      await s.walk(ledge - 9 * g.S);
      s.look(1, 1);
      await s.say('and a hole over here.');
      s.look();
      await s.jump();
      await s.say('that’s as far as i jump.', 'this room is too wide.');
    });
  }

  /* On a phone the door hangs from the ceiling instead. */
  function tall(g) {
    const tallness = () => g.G - 27 * g.S;           // ceiling height, measured from the floor
    const goal = tallness() * .75;
    const x = () => g.W * .72;
    const door = g.door({ x, alt: tallness });
    g.put(LMO.h('div.ink'), () => ({ x: x() - 13 * g.S, y: 27 * g.S, w: 26 * g.S, h: 2 * g.S }));
    let going = false;

    const check = () => {
      if (going || tallness() > goal) return;
      going = true;
      g.after(400, () => g.scene(async s => {
        s.mood('wide'); await s.say('the ceiling came down!'); s.mood();
        await s.walk(() => x() - 18 * g.S);
        g.fav.perched = true;
        await s.jump(x, { alt: tallness, h: g.S * 10, ms: 620 });
        await s.leave(door);
      }));
    };
    g.on(window, 'resize', check);

    g.scene(async s => {
      await s.drop(() => g.W * .3);
      s.look(1, -1);
      await s.say('ok. there’s a door up there.');
      s.look();
      await s.jump();
      await s.say('that’s as high as i jump.', 'this phone is too tall.');
    });
  }
}
