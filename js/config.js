'use strict';

/* Everything hangs off one global so the game runs straight from disk, with no build step. */
window.LMO = {
  levels: [],
  rooms: {},

  /* Where the game is hosted. Only used for the last level's QR code when you
     are playing on localhost or from a file, because a phone can't reach those. */
  home: 'https://aayush0966.github.io/let-me-out/',

  /* Where the races are run: see server/. Leave it empty when the game and the server share an
     address, which is how `npm start` and `npm run deploy` do it. Fill it in when the game is on a
     static host and the server is somewhere else, like 'https://let-me-out.you.workers.dev'. */
  server: '',

  /* The colour behind each level, in order. The last one is the ending. */
  colors: [
    '#FF6B57', '#FF9CCB', '#5BE3A6', '#6CC7FF', '#FF9E2C', '#C6EE3E', '#B9A3FF',
    '#FFD21F', '#4FE0DC', '#FF6B57', '#8FB4FF', '#FF9CCB', '#5BE3A6', '#FFD21F', '#FFFFFF',
  ],

  touch: matchMedia('(hover: none) and (pointer: coarse)').matches,
  calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  mod: /Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd+' : 'Ctrl+',

  /* Levels go in the order their script tags appear in index.html. */
  level(def) { this.levels.push(def); },
};

/* Storage that shrugs when storage is blocked. */
{
  const box = kind => ({
    get(key, otherwise = null) {
      try { const v = window[kind].getItem('lmo.' + key); return v === null ? otherwise : JSON.parse(v); }
      catch { return otherwise; }
    },
    set(key, value) { try { window[kind].setItem('lmo.' + key, JSON.stringify(value)); } catch { /* fine */ } },
    drop(key) { try { window[kind].removeItem('lmo.' + key); } catch { /* fine */ } },
  });
  LMO.store = box('localStorage');
  LMO.session = box('sessionStorage');
}

LMO.count = (what, by = 1) => LMO.store.set(what, LMO.store.get(what, 0) + by);
