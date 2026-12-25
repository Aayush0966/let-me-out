'use strict';

/* Trick: the tab's title is a tiny platformer. The page itself is no help at all. */
LMO.level({
  id: 'ceiling', name: 'the ceiling', ownTab: true, keys: true, desktopOnly: true,
  hints: [
    'He went up, out of the top of the page. What is above the page?',
    'He’s in the tab’s title. He is the ö. Press the right arrow to walk, and space to hop over the ^ spikes. Get to the ∩.',
  ],

  start(g) {
    const { h, sound, tab } = LMO, fav = g.fav;
    const mid = () => g.W * .5;
    g.put(h('div.ink'), () => ({ x: mid() - 4 * g.S, y: 0, w: 8 * g.S, h: g.G }));
    const door = g.door({ x: () => g.W * .86 });
    const note = g.put(h('p.note', { hidden: true }), () => ({ x: 0, y: g.H * .3, w: g.W * .5 - 4 * g.S }));

    const map = '___^___^_^____∩', beat = [10, 11, 12, 13];
    let playing = false, at = 0, tick = 0, hurt = 0, ouches = 0;
    const bug = () => beat[[0, 1, 2, 1][tick % 4]];
    const draw = () => {
      if (!playing) return;
      if (hurt) return tab.write('ouch! x_x');
      const row = [...map]; row[bug()] = '*'; row[at] = 'ö';
      tab.write(row.join(''));
    };
    const ouch = () => {
      hurt = 1; ouches++; sound.bad(); draw();
      g.after(650, () => { hurt = 0; at = 0; draw(); if (ouches === 3) say('(the ^ are spikes. the * is a bug. hop over both.)'); });
    };
    const say = text => { note.textContent = text; note.hidden = false; };
    const go = n => {
      if (!playing || hurt) return;
      at = LMO.clamp(at + n, 0, map.length - 1);
      n === 2 ? sound.jump() : sound.step();
      if (map[at] === '^' || at === bug()) return ouch();
      draw();
      if (at === map.length - 1) made();
    };
    g.every(620, () => { if (!playing || hurt) return; tick++; if (at === bug()) return ouch(); draw(); });
    g.on(document, 'keydown', e => {
      if (!playing) { if (e.key === ' ' || e.key === 'Enter') g.speech.hurry(); return; }
      const n = { ArrowRight: 1, ArrowLeft: -1, ' ': 2, ArrowUp: 2 }[e.key];
      if (n && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); go(n); }
    });

    const made = () => {
      playing = false;
      note.hidden = true;
      g.title('let me out');
      fav.x = g.W * .68; fav.alt = g.G + 30 * g.S; fav.hidden = false; fav.perched = true;
      g.scene(async s => {
        await s.fall(); fav.perched = false;
        await s.wait(300);
        await s.say('i was SO thin up there.', 'you have a lot of tabs open, by the way. some of them are judging you.');
        await s.leave(door);
      });
    };

    g.scene(async s => {
      await s.drop(() => g.W * .2);
      await s.say('another wall. don’t you dare photocopy me again.');
      s.look(0, -1);
      await s.say('hm. the ceiling’s open.');
      s.look();
      await s.walk(() => g.W * .28);
      fav.perched = true;
      await s.jump(null, { alt: g.G + 30 * g.S, h: 0, ms: 420 });
      fav.hidden = true; fav.perched = false; fav.alt = 0;
      playing = true; draw();
      await s.wait(2600);
      say('(up here!)');
      await s.wait(2600);
      say('(higher than that. arrow keys walk, space hops.)');
      await s.wait(9000);
      say('(i’m in the TAB. the title of the tab.)');
    });
  },
});
