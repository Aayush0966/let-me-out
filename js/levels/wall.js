'use strict';

/* Trick: cut and paste. There's a solid wall, so he goes through your clipboard. */
{
  const NOTE = 'let me out! (this is fav. he is in your clipboard. please paste him somewhere nice.)';

  LMO.level({
    id: 'wall', name: 'the wall',
    hints: [
      'If he were a word in a document, how would you move him to the other side of the page?',
      LMO.touch
        ? 'Tap him so he’s selected, press and hold, and choose Copy. Then press and hold the box on the far side and choose Paste.'
        : `Click him, press ${LMO.mod}X to cut. Then point your mouse at the far side of the wall and press ${LMO.mod}V.`,
    ],
    idle: ['if i were a word, you’d know exactly what to do.', 'click me. see what happens.', 'scissors would be good. or glue. ideally one then the other.'],

    start(g) {
      const { h, sound } = LMO, fav = g.fav;
      const mid = () => g.W * .52, half = () => 4 * g.S;
      g.put(h('div.ink'), () => ({ x: mid() - half(), y: 0, w: half() * 2, h: g.G }));
      const door = g.door({ x: () => g.W * .86 });
      let where = 'left', cuts = 0, copied = false, pastes = 0;

      // Touch screens need something to paste into.
      if (LMO.touch) {
        const box = g.put(h('input.here-please', { placeholder: 'paste', readOnly: false, autocomplete: 'off' }), () => ({ x: g.W * .6, y: g.G - 40 * g.S, w: g.W * .36, h: 11 * g.S }));
        g.on(box, 'input', () => { box.value = ''; });
      }

      // Selecting him selects a real word, so real copy and real cut work.
      const word = h('span.grab', {}, 'fav');
      fav.el.append(word);
      const select = () => {
        const r = document.createRange(); r.selectNodeContents(word);
        const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      };
      g.on(word, 'click', select);
      this.poke = () => {
        select(); sound.click();
        if (!this.picked) { this.picked = true; g.scene(s => s.say('ooh. i’m selected.', 'now what do you do with a selected thing?')); }
        return true;
      };
      this.picked = false;

      const carried = { quiet: true, pitch: 1.3, anchor: () => (g.mouse ? { x: g.mouse.x, y: g.mouse.y - 10 } : { x: g.W / 2, y: g.H * .4 }) };
      Object.defineProperty(g, 'narrator', { value: carried });

      g.on(document, 'cut', e => {
        e.preventDefault();
        if (g.won || where !== 'left') return;
        e.clipboardData.setData('text/plain', NOTE);
        where = 'clipboard'; cuts++; copied = false;
        sound.snip();
        fav.hidden = true;
        g.title('(in your clipboard)'); LMO.tab.paint(null); LMO.tab.face = null;
        g.scene(async s => {
          await s.wait(350);
          if (cuts === 1) await s.as(carried, '(it’s dark in your clipboard.)', '(somebody left half a sentence in here.)', '(paste me on the other side!)');
          else await s.as(carried, '(back in the pocket.)');
        });
      });

      g.on(document, 'copy', e => {
        if (g.won || where !== 'left') return;
        e.preventDefault();
        e.clipboardData.setData('text/plain', NOTE);
        copied = true;
        sound.click();
        g.scene(async s => { s.mood('wide'); await s.say('did you just photocopy me?'); s.mood(); });
      });

      const land = who => {
        const at = LMO.touch || !g.mouse ? { x: g.W * .74, y: g.G * .3 } : g.mouse;
        const inWall = Math.abs(at.x - mid()) < half() + 8 * g.S;
        who.x = inWall ? mid() - half() - 9 * g.S : LMO.clamp(at.x, 9 * g.S, g.W - 9 * g.S);
        who.alt = Math.max(0, g.G - at.y - 8 * g.S);
        who.hidden = false;
        return who.x > mid();
      };

      g.on(document, 'paste', e => {
        e.preventDefault();
        if (g.won || g.leaving) return;
        const isHim = (e.clipboardData.getData('text/plain') || '').includes('this is fav');
        if (where === 'left' && !copied) return g.scene(s => s.say(isHim ? 'that’s an old me. let him rest.' : 'that isn’t me. pick ME up.'));
        if (!isHim) {
          if (where !== 'clipboard') return;
          where = 'left'; copied = false;
          fav.x = g.W * .2; fav.alt = g.G; fav.hidden = false;
          LMO.tab.face = {}; g.title('let me out');
          return g.scene(async s => { s.mood('wide'); await s.say('YOU COPIED OVER ME.', 'do you know what it’s LIKE in there?'); s.mood(); });
        }

        sound.pop();
        if (where === 'clipboard') {
          const across = land(fav);
          LMO.tab.face = {}; g.title('let me out');
          if (!across) { where = 'left'; return g.scene(async s => { await s.wait(300); await s.say('wrong side.', 'so close, though.'); }); }
          where = 'right'; g.leaving = true;
          return g.scene(async s => {
            s.mood('wide'); await s.wait(200);
            await s.say('i’ve been PASTED.'); s.mood();
            await s.say('i feel very plain-text.');
            await s.leave(door);
          });
        }

        // Copied, so now there are two of him.
        if (++pastes > 8) return g.scene(s => s.say('that’s enough of me.'));
        const twin = g.friend(0), across = land(twin);
        twin.pitch = 1.12;
        twin.fall();
        if (across) {
          g.leaving = true;
          return g.scene(async s => {
            await s.wait(500);
            await s.as(twin, 'i’m over here! i’m free!');
            s.mood('wide');
            await s.say('that’s not… i’m the… hey!');
            await s.as(twin, 'i’ll write to you.');
            await s.hold(twin.walk(door.x));
            twin.hidden = true;
            await s.say('…', 'fine. he can be fav now.');
            g.win(door);
          });
        }
        g.scene(async s => {
          await s.wait(500); s.mood('wide');
          await s.say(pastes === 1 ? 'who’s THAT.' : 'stop making more of me.');
          await s.as(twin, pastes === 1 ? 'i’m fav.' : 'hello! i’m fav.');
          s.mood();
          await s.say(pastes === 1 ? 'we’re going to need a bigger door.' : 'and none of us are on the right side.');
        });
      });

      g.scene(async s => {
        await s.drop(() => g.W * .2);
        await s.walk(() => mid() - half() - 9 * g.S);
        sound.bump();
        await s.say('a wall. just… all wall.', 'can’t jump it. can’t squash it. can’t unplug it.');
        await s.walk(() => g.W * .24);
        await s.say('you’ll have to carry me.');
      });
    },
  });
}
