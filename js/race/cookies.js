'use strict';

/* We value your privacy. Read the buttons before you press one. */
{
  const yes = [['accept', 'yes please', 'allow all', 'sure'], ['fine, whatever', 'don’t refuse', 'i can’t say no', 'not no']];
  const no = [['reject', 'no thanks', 'refuse', 'never'], ['don’t accept', 'not yes', 'i’m allergic', 'anything but yes']];
  const waffle = ['maybe later', 'more info', 'settings', 'ask my mum', 'legal stuff', 'what’s a cookie?', '1,204 partners', 'remind me'];
  const blurb = ['we value your privacy.', 'we and our 1,204 partners love you.', 'your crumbs matter to us.', 'this door uses cookies.', 'may we follow you home?', 'one more thing.', 'you look like a cookie person.', 'sorry. us again.'];

  LMO.race.room({
    id: 'cookies', name: 'the cookie wall', color: '#FF9E2C', how: 'do what the poster says. read the buttons.',

    deal(t) {
      const { h, sound } = LMO, want = t.rnd() < .5 ? 'yes' : 'no', other = want === 'yes' ? 'no' : 'yes', bank = { yes, no };
      const card = w => [h('small', {}, w === 'yes' ? 'take the cookies' : 'refuse the cookies'), h('strong', {}, w === 'yes' ? 'say yes' : 'say no')];
      t.clue(card(want), card(other));

      // Two banners a time, and the buttons get sneakier.
      const words = w => t.shuffle(bank[w][t.step > 1 ? 1 : 0]), good = words(want), bad = words(other), rest = t.shuffle(waffle), lines = t.shuffle(blurb);
      const pile = [0, 1].map(i => {
        const row = h('div.row');
        for (const [text, kind] of t.shuffle([[good[i], 'good'], [bad[i], 'bad'], [rest[i], 'rest']])) {
          const b = h('button.btn', { type: 'button' }, text);
          b.addEventListener('click', () => {
            if (kind !== 'good') return t.wrong(kind === 'rest' ? 'that did nothing.' : `it said say ${want}.`);
            if (i === 1) return t.right();
            pile[0].remove(); pile[1].inert = false; sound.pop();
          });
          row.append(b);
        }
        const el = h('div.banner', { inert: i === 1 }, h('p', {}, lines[i]), row);
        el.style.left = t.int(8, 92) + '%'; el.style.top = t.int(12, 88) + '%'; el.style.zIndex = 2 - i;
        el.style.transform = `translate(-${el.style.left}, -${el.style.top})`;
        return el;
      });
      t.work.append(...pile);
    },
  });
}
