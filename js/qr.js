'use strict';

/* A small QR encoder: byte mode, error correction level Q, versions 1 to 10.
   Level Q survives 25% damage, which leaves room for Fav's face in the middle.
   LMO.qr(text) returns a square array of rows of booleans (true = black). */
LMO.qr = (() => {
  const ECC = [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24];
  const BLOCKS = [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8];

  const rawModules = v => {
    let n = (16 * v + 128) * v + 64;
    if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
    return n;
  };
  const dataWords = v => Math.floor(rawModules(v) / 8) - ECC[v] * BLOCKS[v];

  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
  const divisor = degree => {
    const r = Array(degree).fill(0); r[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < degree; j++) { r[j] = mul(r[j], root); if (j + 1 < degree) r[j] ^= r[j + 1]; }
      root = mul(root, 2);
    }
    return r;
  };
  const remainder = (data, div) => {
    const r = div.map(() => 0);
    for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); }
    return r;
  };

  const MASKS = [
    (x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3,
    (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2,
  ];

  return text => {
    const bytes = [...new TextEncoder().encode(text)];
    let v = 1;
    while (v <= 10 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > dataWords(v) * 8) v++;
    if (v > 10) throw new RangeError('too long for a QR code this small');

    // bits -> data codewords
    const bits = [], push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(4, 4); push(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => push(b, 8));
    const cap = dataWords(v) * 8;
    push(0, Math.min(4, cap - bits.length)); push(0, (8 - bits.length % 8) % 8);
    for (let pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) push(pad, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

    // error correction + interleaving
    const nb = BLOCKS[v], el = ECC[v], raw = Math.floor(rawModules(v) / 8), shorts = nb - raw % nb, len = Math.floor(raw / nb);
    const div = divisor(el), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const d = data.slice(k, k += len - el + (i < shorts ? 0 : 1)), e = remainder(d, div);
      if (i < shorts) d.push(null);
      blocks.push(d.concat(e));
    }
    const words = [];
    for (let i = 0; i < blocks[0].length; i++) for (const b of blocks) if (b[i] !== null) words.push(b[i]);

    // the fixed patterns
    const n = v * 4 + 17, grid = Array.from({ length: n }, () => Array(n).fill(false)), fixed = grid.map(r => r.slice());
    const set = (x, y, on) => { grid[y][x] = !!on; fixed[y][x] = true; };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
    }
    if (v > 1) {
      const a = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + a * 3 + 5) / (a * 4 - 4)) * 2, pos = [6];
      for (let p = n - 7; pos.length < a; p -= step) pos.splice(1, 0, p);
      pos.forEach((x, i) => pos.forEach((y, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === a - 1) || (i === a - 1 && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }));
    }
    const format = mask => {
      const d = 3 << 3 | mask; let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const f = (d << 10 | r) ^ 0x5412, bit = i => (f >>> i) & 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
      set(8, n - 8, true);
    };
    format(0);
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const f = v << 12 | r;
      for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, b = Math.floor(i / 3), on = (f >>> i) & 1; set(a, b, on); set(b, a, on); }
    }

    // zigzag the data in
    let i = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert;
        if (!fixed[y][x] && i < words.length * 8) { grid[y][x] = !!((words[i >>> 3] >>> (7 - (i & 7))) & 1); i++; }
      }
    }

    // pick the least confusing mask
    const flip = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASKS[m](x, y) === 0) grid[y][x] = !grid[y][x]; };
    const penalty = () => {
      let p = 0, dark = 0;
      const line = get => {
        let run = 1, s = get(0) ? '1' : '0';
        for (let k = 1; k < n; k++) {
          s += get(k) ? '1' : '0';
          if (get(k) === get(k - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1;
        }
        for (const pat of ['10111010000', '00001011101']) for (let at = s.indexOf(pat); at >= 0; at = s.indexOf(pat, at + 1)) p += 40;
      };
      for (let k = 0; k < n; k++) { line(q => grid[k][q]); line(q => grid[q][k]); }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (grid[y][x]) dark++;
        if (x && y && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x - 1]) p += 3;
      }
      return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    };
    let best = 0, low = Infinity;
    for (let m = 0; m < 8; m++) { flip(m); format(m); const p = penalty(); if (p < low) { low = p; best = m; } flip(m); }
    flip(best); format(best);
    return grid;
  };
})();
