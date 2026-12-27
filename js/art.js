'use strict';

/* Every picture in the game is drawn here, one rectangle at a time. */
LMO.art = (() => {
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  /* Fav, on a 16 x 16 grid. He is the silhouette of a browser tab with legs.
     px and py run from 0 to 1 and slide his whole eyes around his head, so his pupils never
     touch the black of his body. */
  const fav = (c, { eyes = 'open', px = 0, py = .5, mouth = 0, legs = 'stand', step = 0, ink = '#000', white = '#fff' } = {}) => {
    const r = (x, y, w, h, col = ink) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    c.clearRect(0, 0, 16, 16);

    r(3, 2, 10, 1); r(2, 3, 12, 8); r(1, 11, 14, 1); r(0, 12, 16, 2);
    if (legs === 'walk') { r(4, 14, 2, step ? 2 : 1); r(10, 14, 2, step ? 1 : 2); }
    else if (legs === 'air') { r(3, 14, 2, 1); r(11, 14, 2, 1); }
    else { r(4, 14, 2, 2); r(10, 14, 2, 2); }

    if (eyes === 'none') return;
    const right = px > .5 ? 1 : 0, down = Math.round(py * 2) - 1;
    for (const x of [3 + right, 8 + right]) {
      if (eyes === 'open') { r(x, 4 + down, 4, 5, white); r(x + 1, 4 + down + (down < 0 ? 1 : 2), 2, 2); }
      else if (eyes === 'wide') { r(x, 3, 4, 6, white); r(x + 1 + right, 5, 1, 2); }
      else if (eyes === 'happy') { r(x, 6, 1, 2, white); r(x + 1, 5, 2, 1, white); r(x + 3, 6, 1, 2, white); }
      else if (eyes === 'dead') for (let i = 0; i < 4; i++) { r(x + i, 4 + i, 1, 1, white); r(x + 3 - i, 4 + i, 1, 1, white); }
      else r(x, 7, 4, 1, white); // a blink
    }
    if (mouth) r(7 + right, 10, 2, mouth, white);
  };

  /* The router. 20 x 24, with a mood. */
  const router = (c, { on = true, scan = 0, arcs = 0 } = {}) => {
    const r = (x, y, w, h, col = '#000') => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    c.clearRect(0, 0, 32, 32);
    if (on) {
      r(8, 8, 1, 12); r(23, 8, 1, 12); r(7, 7, 3, 2); r(22, 7, 3, 2);
      if (arcs > 0) { r(14, 9, 4, 1); r(13, 10, 1, 1); r(18, 10, 1, 1); }
      if (arcs > 1) { r(13, 6, 6, 1); r(12, 7, 1, 1); r(19, 7, 1, 1); }
      if (arcs > 2) { r(12, 3, 8, 1); r(11, 4, 1, 1); r(20, 4, 1, 1); }
    } else {
      r(4, 17, 5, 1); r(3, 18, 2, 2); r(23, 17, 5, 1); r(27, 18, 2, 2);
    }
    r(6, 17, 20, 12); r(5, 18, 22, 10); r(8, 29, 3, 3); r(21, 29, 3, 3);
    if (on) {
      r(10, 20, 4, 4, '#fff'); r(18, 20, 4, 4, '#fff');
      r(10 + scan, 21, 2, 2); r(18 + scan, 21, 2, 2);
      r(13, 26, 6, 1, '#fff');
    } else { r(10, 23, 4, 1, '#fff'); r(18, 23, 4, 1, '#fff'); }
  };

  /* A picture typed out: # is ink, o is the second colour. */
  const rows = (lines, col = '#000', other = '#fff') => {
    const c = canvas(Math.max(...lines.map(l => l.length)), lines.length), x = c.getContext('2d');
    lines.forEach((l, y) => [...l].forEach((ch, i) => { if (ch === '#' || ch === 'o') { x.fillStyle = ch === 'o' ? other : col; x.fillRect(i, y, 1, 1); } }));
    return c;
  };

  /* You know who. He only turns up when the internet doesn't. */
  const dino = step => rows([
    '.........#####..',
    '........#######.',
    '........##.####.',
    '........#######.',
    '........####....',
    '#.......######..',
    '##.....#####....',
    '###..########...',
    '############.#..',
    '.###########....',
    '..#########.....',
    '...#######......',
    '....#####.......',
    ...(step ? ['....##..#.......', '....#...##......'] : ['....#..##.......', '....##..#.......']),
  ]);

  /* Fav as a picture. `tile` is the colour behind him; leave `face` out and he isn't home. */
  const icon = (size, tile, face = {}) => {
    const c = canvas(size, size), x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    if (tile) { x.fillStyle = tile; x.fillRect(0, 0, size, size); }
    if (face) { const f = canvas(16, 16); fav(f.getContext('2d'), face); x.drawImage(f, 0, 0, size, size); }
    return c;
  };

  /* ---- for races ---- */

  /* One hat per seat, so you can tell who's who without the colour. 16 wide, and it sits on his head. */
  const hats = [
    ['..ooooo.ooooo...', '.......##.......', '.......##.......', '.....######.....', '....#oo##oo#....', '...#ooo##ooo#...'],   // propeller
    ['.....######.....', '.....######.....', '.....######.....', '.....oooooo.....', '.....oooooo.....', '..############..'],   // top hat
    ['..##........##..', '..###......###..', '..#o##....##o#..', '..#oo##..##oo#..', '..#oo######oo#..', '..############..'],   // ears
    ['.......##.......', '......#oo#......', '......####......', '.....#oooo#.....', '.....######.....', '....#oooooo#....', '...##########...'],   // party
  ];
  const hat = (seat, col) => rows(hats[seat], '#000', col);
  const crown = () => rows(['...#...##...#...', '...##.####.##...', '...#o##oo##o#...', '...#oooooooo#...', '...##########...'], '#000', '#FFD21F');

  /* What you throw at people. 12 x 12. */
  const trick = {
    lie: ['############', '#oooooooooo#', '#ooo####ooo#', '#oo##oo##oo#', '#ooooo##ooo#', '#oooo##oooo#', '#oooo##oooo#', '#oooooooooo#', '#oooo##oooo#', '#oooooooooo#', '############', '.....##.....'],
    swap: ['.......##...', '.......###..', '###########.', '############', '.......###..', '.......##...', '...##.......', '..###.......', '############', '.###########', '..###.......', '...##.......'],
    lock: ['...######...', '..##....##..', '..#......#..', '..#......#..', '.##########.', '.##########.', '.####oo####.', '.####oo####.', '.#####o####.', '.####oo####.', '.##########.', '.##########.'],
  };

  /* A key with five teeth. `bits` says how long each one is, from 0 to 3. */
  const key = (bits, col = '#000') => {
    const c = canvas(24, 9), x = c.getContext('2d'), r = (...a) => x.fillRect(...a);
    x.fillStyle = col;
    r(1, 0, 6, 1); r(0, 1, 8, 6); r(1, 7, 6, 1); x.clearRect(2, 2, 3, 4);
    r(8, 3, 16, 2);
    bits.forEach((n, i) => r(9 + i * 3, 5, 2, n));
    return c;
  };

  /* Things you find in the dark. */
  const things = {
    key: ['.####.......', '######......', '##..##......', '##..########', '##..########', '######..#.##', '.####...#.##', '..........##'],
    sock: ['...######.', '...oooooo.', '...######.', '...######.', '...######.', '..#######.', '.########.', '########..', 'oo#####...', 'oo###.....'],
    fish: ['....####....', '#..######...', '##.#######..', '########o##.', '###########.', '##.#######..', '#..######...', '....####....'],
    mug: ['.########...', '.########...', '.##########.', '.########.##', '.########.##', '.########.##', '.##########.', '.########...', '.########...', '..######....'],
    bone: ['.##......##.', '####....####', '.##########.', '.##########.', '####....####', '.##......##.'],
    cactus: ['....###....', '....###....', '##..###....', '##..###..##', '##..###..##', '#######..##', '.##########', '....#####..', '....###....', '....###....', '..#######..', '..ooooooo..', '...#####...'],
    bulb: ['..######..', '.########.', '####oo####', '###o######', '##########', '.########.', '..######..', '...####...', '...oooo...', '...####...', '....##....'],
    mushroom: ['...######...', '.##oo######.', '###oo###oo##', '########oo##', '############', '....####....', '....####....', '....####....', '...######...'],
  };

  return { canvas, fav, router, rows, dino, icon, hat, crown, trick, key, things };
})();
