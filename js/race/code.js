'use strict';

/* The poster shows you a number, then covers it up. The keypad is never in the same order twice. */
LMO.race.room({
  id: 'code', name: 'the code', color: '#FFD21F', how: 'remember the number. type it in.',

  deal(t) {
    const { h, sound } = LMO, long = [3, 4, 4, 5][t.step];
    const number = () => Array.from({ length: long }, () => t.int(0, 9)).join('');
    const code = number(); let fake = number(); while (fake === code) fake = number();

    const card = text => {
      const el = h('strong', {}, text), note = h('small', {}, 'look closely');
      let timer = 0;
      return { nodes: [el, note], look() { clearTimeout(timer); el.textContent = text; note.textContent = 'look closely'; timer = t.after(700 + long * 220, () => { el.textContent = '?'.repeat(long); note.textContent = 'tap to look again'; }); } };
    };
    const real = card(code), lie = card(fake);
    t.clue(real.nodes, lie.nodes);
    t.peek = lying => (lying ? lie : real).look();
    t.peek(false);

    let typed = '';
    const out = h('output'), show = () => { out.textContent = typed.padEnd(long, '·'); };
    const pad = h('div.pad', { role: 'group', ariaLabel: 'Keypad' }, out);
    for (const d of t.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      const b = h('button', { type: 'button' }, String(d));
      b.addEventListener('click', () => {
        if (typed.length >= long) return;
        typed += d; show(); sound.tone(500 + d * 50, .06, { vol: .04 });
        if (typed.length < long) return;
        if (typed === code) return t.right();
        t.wrong('nope.'); t.after(500, () => { typed = ''; show(); });
      });
      pad.append(b);
    }
    show();
    t.work.append(pad);
  },
});
