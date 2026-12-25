'use strict';

/* Trick: find in page. He's one word in a crowd of lookalikes. */
{
  const crowd = ['fan', 'far', 'fax', 'fab', 'fad', 'fat', 'fay', 'fig', 'fog', 'fur', 'fez', 'vat', 'van', 'fau', 'faw', 'fva', 'vaf', 'fov', 'fev', 'afv', 'fuv', 'tav', 'lav', 'fan', 'far', 'fax', 'fau', 'faw', 'fay', 'tav'];
  const replies = {
    fan: 'big fan. not him, though.', far: 'no. but not far off.', fax: 'beeeep. kshhhh. beep.', fab: 'fab! thank you! no.', fad: 'i’ll be over soon.',
    fat: 'rude.', fay: 'it’s just fay.', fig: 'i’m a fig.', fog: 'can’t see him from in here.', fur: 'coat of.', fez: 'fezzes are cool. wrong guy.', vat: 'that’s tax.', van: 'beep beep. no.', lav: 'occupied!',
    tav: 'so close. one letter.', faw: 'two v’s in a trench coat.', vaf: 'yaw ton. gnorw.', fva: 'rearrange me and try again.', afv: 'rearrange me and try again.',
  };

  LMO.level({
    id: 'crowd', name: 'the crowd',
    hints: [
      'You could read every word. Or you could ask the browser to.',
      `Press ${LMO.touch ? '“Find in page” in the browser menu' : LMO.mod + 'F'} and search for his name: three letters. Then click him.`,
    ],
    idle: ['(three letters. rhymes with nothing.)', '(there must be a faster way to find a word on a page.)', '(control yourself. then F.)'],

    start(g) {
      const { h, sound, lerp } = LMO, door = g.door({ x: () => g.W * .86 });
      const box = g.put(h('div.crowd'), () => ({ x: 0, y: 0, w: g.W, h: g.G - 27 * g.S }));
      let hiding = false, him = null;
      const voice = { quiet: true, pitch: 1.25, anchor: () => ({ x: g.W * .3, y: g.G - 3 * g.S }) };
      Object.defineProperty(g, 'narrator', { value: voice });

      // Fill the screen with everyone except him, then slip him in.
      const pick = () => crowd[Math.floor(Math.random() * crowd.length)];
      const fill = () => {
        box.textContent = '';
        for (let guard = 0; guard < 60 && box.scrollHeight <= box.clientHeight + 4; guard++) {
          for (let i = 0; i < 80; i++) box.append(h('span', {}, pick()), ' ');
        }
        const seen = [...box.children].filter(w => w.offsetTop + w.offsetHeight < box.clientHeight);
        const spot = seen[Math.floor(lerp(.35, .9, Math.random()) * seen.length)] || box.firstChild;
        him = h('span', {}, 'fav');
        spot.replaceWith(him);
      };
      fill();
      if (!hiding) him.textContent = 'fan';
      g.on(window, 'resize', () => { fill(); if (!hiding) him.textContent = 'fan'; });

      const found = () => {
        const r = him.getBoundingClientRect(), fav = g.fav;
        hiding = false;
        him.textContent = '   ';
        fav.x = r.left + r.width / 2; fav.alt = Math.max(0, g.G - r.bottom); fav.hidden = false;
        getSelection()?.removeAllRanges();
        sound.pop();
        g.scene(async s => {
          s.mood('wide');
          await s.say('HOW.', 'there were hundreds of us!');
          s.mood();
          await s.say('you could work for the guard. please don’t.');
          await s.leave(door);
        });
      };
      g.on(box, 'click', e => {
        const w = e.target.closest('span');
        if (!w || !hiding) return;
        if (w === him) return found();
        w.classList.remove('hop'); void w.offsetWidth; w.classList.add('hop');
        g.after(900, () => w.classList.remove('hop'));
        sound.bump();
        const at = { pitch: .8 + Math.random(), anchor: () => { const r = w.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top }; } };
        g.scene(s => s.as(at, replies[w.textContent] || 'nope.'));
      });

      g.scene(async s => {
        await s.drop(() => g.W * .3);
        await s.say('too many eyes on me. i’m going to blend in.', 'watch this.');
        await s.jump(null, { alt: g.G * .55, h: g.S * 10, ms: 420 });
        g.fav.hidden = true; g.fav.alt = 0;
        him.textContent = 'fav'; hiding = true;
        sound.pop();
        await s.wait(500);
        await s.as(voice, '(ha. you’ll never find me.)', '(…you do have to find me, though.)');
      });
    },
  });
}
