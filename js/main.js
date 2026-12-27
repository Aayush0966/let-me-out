'use strict';

{
  const { store, session, levels, rooms, colors, sound, touch, h } = LMO;
  const $ = id => document.getElementById(id);
  const map = $('map'), hintBtn = $('hint'), panel = $('hints'), soundBtn = $('sound');

  /* ---------- getting around ---------- */

  LMO.enter = (i, opts = {}) => {
    i = LMO.clamp(i, 0, levels.length);
    while (touch && levels[i]?.desktopOnly) i++;
    if (i >= levels.length) return LMO.go('end');
    session.set('playing', true);
    store.set('level', i);
    store.set('max', Math.max(i, store.get('max', 0)));
    closeHints(); shown = -1;
    new LMO.Room(levels[i], { color: colors[i], next: colors[i + 1], index: i, ...opts });
    drawMap(i);
  };
  LMO.advance = i => LMO.enter(i + 1);
  LMO.go = (name, opts = {}) => {
    closeHints();
    const room = rooms[name], color = opts.color || (name === 'end' ? colors.at(-1) : name === 'start' ? '#FFD21F' : name === 'phone' ? '#5BE3A6' : '#6CC7FF');
    new LMO.Room({ ...room, unit: opts.unit }, { color, next: '#fff', ...opts });
    drawMap(-1);
  };
  LMO.finish = () => { store.set('max', levels.length); store.set('level', 0); session.drop('playing'); };
  LMO.reset = () => { ['level', 'pokes', 'hints', 'skips'].forEach(store.drop); ['stuck', 'code'].forEach(session.drop); };

  const drawMap = here => {
    const max = store.get('max', 0);
    map.replaceChildren(...levels.map((l, i) => {
      const off = touch && l.desktopOnly, b = h('button' + (i === here ? '.here' : ''), { type: 'button', title: i <= max ? `${i + 1}. ${l.name}` : 'locked', disabled: i > max || off, ariaLabel: `Level ${i + 1}${i <= max ? ', ' + l.name : ', locked'}` });
      if (i === here) b.setAttribute('aria-current', 'step');
      b.style.setProperty('--c', colors[i]);
      b.addEventListener('click', () => { b.blur(); LMO.enter(i); });
      return b;
    }));
    hintBtn.hidden = here < 0;
  };

  /* ---------- hints ---------- */

  let shown = -1;
  const closeHints = () => { panel.hidden = true; hintBtn.setAttribute('aria-expanded', 'false'); };
  const showHint = n => {
    const all = LMO.room.def.hints || [];
    if (n > shown) { LMO.count('hints'); shown = n; }
    $('hint-text').textContent = all[n];
    $('hint-more').hidden = n >= all.length - 1;
    $('hint-skip').hidden = n < 1 && all.length > 1;
    panel.hidden = false; hintBtn.setAttribute('aria-expanded', 'true');
  };
  hintBtn.addEventListener('click', () => { sound.click(); panel.hidden ? showHint(Math.max(0, shown)) : closeHints(); hintBtn.blur(); });
  $('hint-more').addEventListener('click', () => { sound.click(); showHint(shown + 1); });
  $('hint-close').addEventListener('click', closeHints);
  $('hint-skip').addEventListener('click', () => { LMO.count('skips'); closeHints(); skip(); });
  const skip = () => { if (LMO.room.index === levels.length - 1) LMO.finish(); LMO.room.win(null); };

  /* ---------- sound ---------- */

  const label = () => { soundBtn.textContent = sound.on ? 'sound on' : 'sound off'; soundBtn.setAttribute('aria-pressed', sound.on); };
  soundBtn.addEventListener('click', () => { sound.toggle(); label(); sound.click(); soundBtn.blur(); });
  label();
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, sound.wake, { capture: true });

  /* ---------- manners ---------- */

  // Dropping a file on a page normally throws the page away.
  for (const type of ['dragover', 'drop']) addEventListener(type, e => e.preventDefault());
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); LMO.install = e; });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // Hand the worker everything this page is made of, so a refresh survives having no Wi-Fi.
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
      const files = [...document.querySelectorAll('script[src], link[href]')].map(el => el.src || el.href).filter(u => u.startsWith(location.origin));
      reg.active.postMessage({ keep: ['./', ...new Set(files)] });
    }).catch(() => {});
  }

  console.log('%c  psst. in here.  ', 'font: 24px monospace; background: #FFD21F; color: #000; padding: 8px');
  console.log('you opened the console. i like you already.\nif you ever get stuck, type  letHimOut()  and i’ll pretend i didn’t see it.\n  — fav');
  window.letHimOut = () => {
    if (LMO.room.index < 0) return 'i’m not in a level right now.';
    LMO.count('skips'); skip();
    return 'i saw nothing.';
  };

  /* ---------- which room are we in? ---------- */

  const query = new URLSearchParams(location.search), jump = location.hash.match(/^#level=([\w-]+)/);
  const appy = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const resume = () => LMO.enter(store.get('level', 0), { fresh: true });

  const boot = () => {
    if (query.has('plank')) return LMO.go('plank', { unit: LMO.clamp(+query.get('plank') || 5, 3, 7), color: colors[levels.findIndex(l => l.id === 'bridge')] });
    if (/^#phone/.test(location.hash)) return LMO.go('phone');
    if (/^#race/i.test(location.hash) && LMO.race.can) return LMO.race.open();
    if (appy && query.has('home')) return LMO.go('home');
    if (jump) {
      history.replaceState(null, '', location.pathname);
      const i = /^\d+$/.test(jump[1]) ? jump[1] - 1 : levels.findIndex(l => l.id === jump[1]);
      if (levels[i]) return LMO.enter(i, { fresh: true });
    }
    if (!session.get('playing')) return LMO.go('start');

    // A second window, opened by hand on the bridge level, becomes the bridge.
    if (levels[store.get('level', 0)]?.id !== 'bridge' || !('BroadcastChannel' in window)) return resume();
    const bc = new BroadcastChannel('let-me-out'), timer = setTimeout(() => { bc.close(); resume(); }, 250);
    bc.onmessage = e => { if (e.data?.lmo?.kind === 'here') { clearTimeout(timer); bc.close(); location.replace('?plank=' + e.data.lmo.unit); } };
    bc.postMessage({ lmo: { kind: 'anyone' } });
  };
  addEventListener('hashchange', () => { if (/^#(phone|race)/i.test(location.hash)) location.reload(); });

  // Wait for the font so the first words aren't in the wrong voice.
  Promise.race([document.fonts?.load('24px "Jersey 10"'), new Promise(r => setTimeout(r, 1200))]).then(boot, boot);
}
