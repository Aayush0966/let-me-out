'use strict';

/* Somebody turned the lights off. Your pointer is the torch. */
LMO.race.room({
  id: 'dark', name: 'the dark room', color: '#B9A3FF', how: 'your pointer is a torch. find the thing.',

  deal(t) {
    const { h, art } = LMO, { g } = t, kinds = t.shuffle(Object.keys(art.things)).slice(0, [5, 6, 7, 8][t.step]);
    const card = kind => { const c = art.rows(art.things[kind]); c.style.aspectRatio = `${c.width} / ${c.height}`; return [h('small', {}, 'find the ' + kind), c]; };
    const [want, decoy] = kinds;
    t.clue(card(want), card(decoy));

    // One thing per square of an invisible grid, so nothing sits on top of anything else.
    const cols = t.slim ? 3 : 4, rows = t.slim ? 4 : 3, spots = t.shuffle(Array.from({ length: cols * rows }, (_, i) => i));
    const reach = () => Math.max(9 * g.S, Math.min(g.W, g.H) * .13);
    let torch = null, litSince = 0;
    const centre = el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    kinds.forEach((kind, i) => {
      const c = art.rows(art.things[kind]), b = h('button.thing', { type: 'button', ariaLabel: kind }, c), s = spots[i];
      c.style.width = c.width * g.S * .8 + 'px';
      b.style.left = (s % cols + .3 + t.rnd() * .4) / cols * 100 + '%';
      b.style.top = (Math.floor(s / cols) + .4 + t.rnd() * .2) / rows * 100 + '%';
      // You have to have seen it. Tapping about in the dark doesn't count.
      b.addEventListener('click', e => {
        const m = centre(b), seen = torch && Math.hypot(torch.x - m.x, torch.y - m.y) < reach() + 4 * g.S && performance.now() - litSince > 180;
        if (e.detail && !seen) return;
        kind === want ? t.right() : t.wrong(`that’s a ${kind}.`);
      });
      t.work.append(b);
    });

    // The dark is a black picture with a hole in it, one of Fav's pixels to a dot.
    const dark = t.add(h('canvas.night')), c = dark.getContext('2d');
    t.undo(() => g.world.classList.remove('unlit')); g.world.classList.add('unlit');
    const point = e => {
      if (!torch || Math.hypot(e.clientX - torch.x, e.clientY - torch.y) > reach() * 1.6) litSince = performance.now();
      torch = { x: e.clientX, y: e.clientY };
    };
    t.on(g.world, 'pointermove', point); t.on(g.world, 'pointerdown', point);
    if (g.torch) { torch = g.torch; } else { const r = t.work.getBoundingClientRect(); torch = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }
    let seen = '';
    t.tick(() => {
      g.torch = torch;
      const w = Math.ceil(g.W / g.S), hh = Math.ceil(g.G / g.S), x = Math.round(torch.x / g.S), y = Math.round(torch.y / g.S), r = Math.round(reach() / g.S), now = [w, hh, x, y].join();
      if (now === seen) return;
      seen = now;
      dark.width = w; dark.height = hh; dark.style.width = w * g.S + 'px'; dark.style.height = hh * g.S + 'px';
      c.fillStyle = '#000'; c.fillRect(0, 0, w, hh);
      for (let j = -r; j <= r; j++) { const half = Math.round(Math.sqrt(r * r - j * j)); c.clearRect(x - half, y + j, half * 2, 1); }
    });
  },
});
