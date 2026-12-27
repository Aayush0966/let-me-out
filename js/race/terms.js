'use strict';

/* Sixty clauses and one of them matters. Scroll. */
{
  const clauses = [
    'You will not run in the tabs.', 'Cookies are not food. Stop licking the screen.', 'The icon may be fed after midnight.', 'We own your cursor now.', 'You have read this far. Nobody reads this far.',
    'Doors are provided as is.', 'Any resemblance to a real door is a coincidence.', 'The hats are on loan.', 'Pigeons may be used as a backup server.', 'You agree that the other player started it.',
    'Shouting is permitted. Encouraged, even.', 'Keys may contain traces of other keys.', 'No refunds. It was free.', 'The user shall not be sixteen pixels tall.', 'We may update these terms while you blink.',
    'All walls are load-bearing. Emotionally.', 'You waive the right to a second try.', 'Left is a suggestion.', 'The guard is not a lamp.', 'By scrolling, you accept scrolling.',
  ];

  LMO.race.room({
    id: 'terms', name: 'the small print', color: '#8FB4FF', how: 'scroll to the right clause. tick it.',

    deal(t) {
      const { h } = LMO, count = 60, sheet = h('div.sheet', { tabIndex: 0, role: 'group', ariaLabel: 'Terms and conditions' });
      // Never close to where you've just been.
      const far = () => { let n; do n = t.int(4, count); while (Math.abs(n - (t.step % 2 ? 50 : 8)) < 12); return n; };
      const right = far(); let wrong = far(); while (wrong === right) wrong = far();
      const ask = n => {
        const a = t.int(2, 9);
        return [h('small', {}, 'agree to number'), h('strong', {}, t.step < 2 ? String(n) : t.step === 2 ? `${n - a} + ${a}` : `${n + a} − ${a}`)];
      };
      t.clue(ask(right), ask(wrong));

      for (let n = 1; n <= count; n++) {
        const tick = h('button', { type: 'button', ariaLabel: `Agree to ${n}` });
        tick.addEventListener('click', () => { tick.classList.add('ticked'); if (n === right) return t.right(); t.wrong('i did NOT agree to that.'); t.after(900, () => tick.classList.remove('ticked')); });
        sheet.append(h('div.clause', {}, h('b', {}, String(n)), h('span', {}, clauses[(n * 7 + t.step * 3) % clauses.length]), tick));
      }
      t.work.append(sheet);
      sheet.scrollTop = t.step % 2 ? sheet.scrollHeight : 0;
    },
  });
}
