// Draws the app icons from the same code that draws Fav in the game. No dependencies.
//   node tools/make-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import vm from 'node:vm';

const root = new URL('..', import.meta.url);
const ctx = vm.createContext({ LMO: {}, document: {} });
vm.runInContext(readFileSync(new URL('js/art.js', root), 'utf8'), ctx);

// A stand-in canvas: remembers which colour each of the 16 x 16 cells ended up.
const cells = Array.from({ length: 16 }, () => Array(16).fill(null));
let fill = null;
ctx.LMO.art.fav({
  set fillStyle(c) { fill = c; },
  clearRect() {},
  fillRect(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (cells[j]?.[i] !== undefined) cells[j][i] = fill; },
}, { px: 1, py: .5 });

const rgb = hex => { const h = hex.replace('#', ''), f = h.length === 3 ? [...h].map(c => c + c).join('') : h; return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16)); };
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1'); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};
const png = (size, share) => {
  const cell = Math.floor(size * share / 16), off = Math.floor((size - cell * 16) / 2), rows = Buffer.alloc((size * 3 + 1) * size), tile = rgb('#FFD21F');
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = cells[Math.floor((y - off) / cell)]?.[Math.floor((x - off) / cell)], p = c ? rgb(c) : tile;
    p.forEach((v, i) => { rows[y * (size * 3 + 1) + 1 + x * 3 + i] = v; });
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
};

for (const [name, size, share] of [['icon-180', 180, .8], ['icon-192', 192, 1], ['icon-512', 512, .8], ['icon-maskable-512', 512, .55]]) {
  writeFileSync(new URL(`icons/${name}.png`, root), png(size, share));
  console.log(`icons/${name}.png`);
}
