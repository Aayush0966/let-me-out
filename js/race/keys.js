'use strict';

/* One lock, a wall full of keys, and they all look the same. */
LMO.race.room({
  id: 'keys', name: 'the key ring', color: '#FF6B57', how: 'find the key that fits.',

  deal(t) {
    const { h, art } = LMO, many = [6, 8, 9, 12][t.step];
    const cut = () => Array.from({ length: 5 }, () => t.int(0, 3));
    const nudge = bits => { const b = [...bits], i = t.int(0, 4); b[i] = (b[i] + t.int(1, 3)) % 4; return b; };

    // Everything on the wall is one or two teeth away from the right one.
    const key = cut(), wall = new Map([[key.join(''), key]]);
    while (wall.size < many) { const b = t.rnd() < .6 ? nudge(key) : nudge(nudge(key)); if (!wall.has(b.join(''))) wall.set(b.join(''), b); }

    const lock = bits => {
      const c = art.canvas(32, 17), x = c.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(1, 0, 30, 17); x.fillRect(0, 1, 32, 15);
      x.drawImage(art.key(bits, '#fff'), 4, 4);
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'A lock cut for ' + bits.join(' '));
      return c;
    };
    t.clue(lock(key), lock(t.pick([...wall.values()].filter(b => b !== key))));

    const grid = h('div.wall'); grid.style.setProperty('--n', t.slim ? (many > 9 ? 3 : 2) : many > 6 ? (many === 9 ? 3 : 4) : 3);
    for (const bits of t.shuffle([...wall.values()])) {
      const b = h('button', { type: 'button', ariaLabel: 'Key ' + bits.join(' ') }, art.key(bits));
      b.addEventListener('click', () => (bits === key ? t.right() : t.wrong('it’s jammed.')));
      grid.append(b);
    }
    t.work.append(grid);
  },
});
