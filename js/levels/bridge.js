'use strict';

/* Trick: a second browser window. Drag it over the hole and he walks across your screen, through both. */

/* Where this page's top left corner really is on your monitor. */
LMO.where = (() => {
  let inset = null;
  const steps = [.5, .67, .75, .8, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const zoom = () => {
    const r = outerWidth / innerWidth, near = steps.reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a));
    return Math.abs(near - r) / near < .03 ? near : 1;
  };
  // The mouse knows exactly how thick the browser's own furniture is.
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !e.isTrusted) return;
    const z = zoom(), x = e.screenX - e.clientX * z - screenX, y = e.screenY - e.clientY * z - screenY;
    if (x > -20 && x < 600 && y > -20 && y < 400) inset = { x, y, w: outerWidth - innerWidth, h: outerHeight - innerHeight };
  });
  return () => {
    const z = zoom(), w = innerWidth * z, h = innerHeight * z;
    let x = (outerWidth - w) / 2; if (x < 0 || x > 20) x = 0;
    let y = Math.max(0, outerHeight - h - x);
    if (inset && inset.w === outerWidth - innerWidth && inset.h === outerHeight - innerHeight) ({ x, y } = inset);
    return { x: screenX + x, y: screenY + y, w, h, z };
  };
})();

/* Two windows talking. Works for a window we opened, and for one you opened yourself. */
LMO.link = (room, hear) => {
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('let-me-out') : null;
  const link = { other: window.opener || null, send(msg) {
    try {
      if (link.other && !link.other.closed) link.other.postMessage({ lmo: msg }, '*');
      else bc?.postMessage({ lmo: msg });
    } catch { /* the other window has gone */ }
  } };
  const got = e => { if (e.data?.lmo) hear(e.data.lmo, e); };
  if (bc) { bc.onmessage = got; room.cleanup(() => bc.close()); }
  room.on(window, 'message', e => { if (e.source === link.other || e.origin === location.origin || location.protocol === 'file:') got(e); });
  return link;
};

LMO.level({
  id: 'bridge', name: 'the big hole',
  hints: LMO.touch
    ? ['That plank needs a page of its own.', 'Tap the plank. It opens in a second tab. Leave it open, and come back to this one.']
    : ['That plank needs a window of its own.', 'Click the plank. It pops out as a small window. Drag that window over the hole so the plank lines up with the floor, then let go.'],

  start(g) {
    const { h, sound, where } = LMO, fav = g.fav;
    const gap = () => Math.min(g.W * .34, 56 * g.S), left = () => g.W * .5 - gap() / 2, right = () => g.W * .5 + gap() / 2;
    const edge = () => left() - 8 * g.S;
    g.ground(() => [[0, left()], [right(), g.W]]);
    const door = g.door({ x: () => g.W * .86 });

    let win = null, last = null, heard = 0, state = 'waiting', falls = 0, steady = 0, byTab = false, stand = null, told = '';
    this.idle = () => (last
      ? ['line the plank up with the floor. i’ll do the brave part.', 'left a bit. right a bit. you’re doing great.']
      : ['it’s a good plank. it’s just stuck in this page.', 'click the plank. i think it comes off.', 'what if there were two windows?']);

    const box = () => ({ w: Math.round(gap() + 26 * g.S), h: 46 * g.S });
    const plank = h('a.plank', { href: `?plank=${g.S}`, target: '_blank', draggable: false }, 'plank');
    g.put(plank, () => ({ x: left() - 3 * g.S, y: g.H * .2, w: gap() + 6 * g.S, h: 7 * g.S }));

    g.cleanup(() => link.send({ kind: 'done' }));       // take the plank window with us when we leave
    const link = LMO.link(g, (m, e) => {
      if (m.kind === 'anyone') return link.send({ kind: 'here', unit: g.S });
      if (m.kind === 'plank') {
        if (!last && state === 'waiting') arrived();
        if (e.source && e.source !== window) link.other = e.source;
        last = m; heard = performance.now();
        if (m.hidden && !document.hidden) byTab = true;
        if (!m.hidden) byTab = document.hidden || byTab && !m.moved;
      }
      if (m.kind === 'bye') lost();
    });

    plank.addEventListener('click', e => {
      e.preventDefault();
      const me = where(), b = box();
      win = open(plank.href, 'lmo-plank', `popup,width=${b.w},height=${b.h},left=${Math.round(me.x + 30)},top=${Math.round(me.y + 30)}`);
      if (!win) return g.scene(s => s.say('your browser ate the plank. (it blocked the pop-up.)', 'let it through, or right-click the plank and open it in a new window.'));
      link.other = win;
      sound.pop();
    });
    g.on(g.world, 'pointerdown', () => { if (win && !win.closed && !byTab) win.focus(); });

    const arrived = () => {
      plank.classList.add('gone'); plank.textContent = '';
      g.scene(async s => {
        s.mood('wide'); await s.say('it came OFF!'); s.mood();
        if (!byTab && !document.hidden) await s.say('now drag it over the hole. line it up with the floor.');
      });
    };
    const lost = () => {
      if (!last) return;
      last = null; win = null; link.other = null; byTab = false; steady = 0;
      plank.classList.remove('gone'); plank.textContent = 'plank';
    };

    /* How far the plank is from where it should be, in real screen pixels. */
    const off = () => {
      if (!last) return null;
      const me = where(), p = last.at, a = me.x + left() * me.z, b = me.x + right() * me.z;
      const dx = p.x > a + 14 ? a - p.x : p.x + p.w < b - 14 ? b - (p.x + p.w) : 0;
      return { dx, dy: me.y + g.G * me.z - (p.y + last.floor * p.z) };
    };
    const fits = () => { if (byTab) return !!last; const d = off(); return !!d && d.dx === 0 && Math.abs(d.dy) <= (state === 'crossing' ? 40 : 22); };
    const inHole = () => fav.x > left() + 2 * g.S && fav.x < right() - 2 * g.S;

    g.tick(() => {
      if (last && performance.now() - heard > 3500) lost();
      if (win?.closed && last) lost();

      if (state === 'waiting' && last && !document.hidden) {
        if (!fits()) steady = 0;
        else if (!steady) steady = performance.now();
        else if (performance.now() - steady > 450) return cross();
        const d = off();
        const say = byTab ? 'go back to him. i’ll hold.' : !d ? '' : fits() ? 'hold it there' : Math.abs(d.dx) > Math.abs(d.dy) ? (d.dx > 0 ? 'more to the right' : 'more to the left') : d.dy > 0 ? 'lower' : 'higher';
        if (say !== told) link.send({ kind: 'label', text: told = say });
      }
      if (state === 'crossing' && inHole() && !fits()) tumble();

      // Tell the other window what it is covering up, so it can draw it again on top.
      if (last && !byTab) {
        const me = where(), talk = g.speech;
        link.send({
          kind: 'scene', solid: state === 'crossing',
          fav: { x: me.x + fav.x * me.z, y: me.y + (g.G - fav.alt) * me.z, show: !fav.hidden },
          pose: { step: fav.step, walking: fav.walking, dir: fav.dir, mood: fav.mood, air: fav.air, talking: fav.talking, sx: fav.sx, sy: fav.sy },
          say: talk.who && { text: talk.text, n: talk.n, x: me.x + talk.x * me.z, y: me.y + talk.y * me.z, w: talk.w, font: talk.font },
        });
      }
    });

    const cross = () => {
      state = 'crossing'; steady = 0;
      if (byTab) stand = g.put(h('div.ink'), () => ({ x: left(), y: g.G, w: gap(), h: 6 * g.S }));
      else { const d = off(); link.send({ kind: 'snap', dy: Math.round(d.dy) }); }
      sound.good();
      link.send({ kind: 'label', text: told = 'hold still' });
      g.scene(async s => {
        await s.wait(250);
        await s.say(byTab ? 'the other tab’s holding it! go go go' : falls ? 'ok. steady this time.' : 'perfect. now DON’T move it.');
        s.hush();
        await s.walk(() => g.W * .5, 30);
        if (byTab) await s.say('i’m standing on a different tab.');
        else await s.say(falls ? 'i don’t trust you.' : 'ooh. it’s nice in this window.');
        s.hush();
        await s.walk(() => right() + 9 * g.S, 34);
        state = 'over';
        link.send({ kind: 'label', text: 'my work here is done' });
        await s.say('two windows. ONE me. science!');
        link.send({ kind: 'done' });
        await s.leave(door);
      });
    };

    const tumble = () => {
      state = 'falling'; falls++;
      sound.fall();
      g.scene(async s => {
        s.mood('wide');
        fav.perched = true;
        await s.fall(() => -g.H * .5);
        fav.hidden = true; fav.alt = 0; fav.perched = false;
        sound.bump();
        await s.wait(600);
        await s.drop(() => g.W * .12);
        await s.say(['you MOVED it.', 'you did that on PURPOSE.', 'i’m starting to think you enjoy this.'][Math.min(falls - 1, 2)]);
        s.mood();
        state = 'waiting';
        await s.walk(edge);
      });
    };

    g.scene(async s => {
      await s.drop(() => g.W * .12);
      await s.walk(edge);
      s.look(1, 1);
      await s.say('big hole.');
      s.look(.4, -1);
      await s.say('good plank, though. shame it’s part of the page.');
      s.look();
      await s.say('it needs a window of its own.');
    });
  },
});

/* The other window. It's one plank and a bit of sky. */
LMO.rooms.plank = {
  id: 'plank', bare: true, slab: 7, title: 'plank', ownTab: true, floor: H => Math.round(H * .68),
  start(g) {
    const { h, where } = LMO, fav = g.fav;
    const label = g.put(h('div.note', {}, 'drag me over the hole'), () => ({ x: 0, w: g.W, y: g.G + 1.5 * g.S }));
    label.style.cssText += `;color:${g.color};z-index:6`;
    const shown = document.createTextNode(''), rest = h('i'), bubble = h('div.say', { hidden: true }, shown, rest);
    g.world.append(bubble);

    let at = where(), first = null, snapped = false;
    const near = (x, y) => ({ x: (x - at.x) / at.z, y: (y - at.y) / at.z });
    const link = LMO.link(g, m => {
      if (m.kind === 'label') label.textContent = m.text;
      if (m.kind === 'snap' && !snapped) { snapped = true; try { moveBy(0, m.dy); } catch { /* some window managers say no */ } }
      if (m.kind === 'done') { close(); label.textContent = 'you can close me now'; }
      if (m.kind === 'scene') {
        const f = near(m.fav.x, m.fav.y);
        fav.hidden = !m.fav.show || f.x < -20 * g.S || f.x > g.W + 20 * g.S;
        Object.assign(fav, m.pose, { x: f.x, alt: m.solid && Math.abs(g.G - f.y) < 40 ? 0 : g.G - f.y });
        bubble.hidden = !m.say;
        if (m.say) {
          const p = near(m.say.x, m.say.y);
          shown.data = m.say.text.slice(0, m.say.n); rest.textContent = m.say.text.slice(m.say.n);
          Object.assign(bubble.style, { width: m.say.w + 'px', maxWidth: 'none', fontSize: m.say.font, transform: `translate(${p.x}px, ${p.y}px)` });
        }
      }
    });
    const report = () => {
      at = where();
      first ??= at;
      link.send({ kind: 'plank', at, floor: g.G, hidden: document.hidden, moved: at.x !== first.x || at.y !== first.y });
    };
    g.tick(report);
    g.every(400, report);
    g.on(document, 'visibilitychange', report);
    g.on(window, 'pagehide', () => link.send({ kind: 'bye' }));
    report();
  },
};
