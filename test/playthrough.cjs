/* Plays the whole game in a real Chromium, solving each level the way a person would.
     npm install && npx playwright install chromium && npm test
     npm test wall bridge        just those levels
   Every level runs in its own browser profile, all at once. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { chromium, devices } = require('playwright');
const { PNG } = require('pngjs');
const jsQR = require('jsqr');

const root = path.join(__dirname, '..');
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f).slice(1)] || 'text/plain', 'cache-control': 'no-store' }); s.end(e ? '' : d); });
});

const assert = (ok, why) => { if (!ok) throw new Error(why); };
const index = p => p.evaluate(() => LMO.room.index);
const idle = p => p.waitForFunction(() => LMO.room && !LMO.room.busy, null, { timeout: 15000 });
const favAt = p => p.evaluate(() => { const r = LMO.room.fav.el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const says = (p, text) => p.waitForFunction(t => (LMO.heard || []).some(l => l.includes(t)), text, { timeout: 10000 });
const hide = (p, on) => p.evaluate(v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, on);

const solve = {
  async wide(p) {
    await p.setViewportSize({ width: 1400, height: 720 }); await says(p, 'other way');
    await p.setViewportSize({ width: 1100, height: 720 }); await p.waitForTimeout(600);
    assert(await index(p) === 0, 'solved too early');
    await p.setViewportSize({ width: 900, height: 720 });
  },
  async shy(p) {
    const x = (await favAt(p)).x;
    await p.waitForTimeout(800); assert(Math.abs((await favAt(p)).x - x) < 1, 'he moved while being watched');
    await hide(p, true); await p.waitForTimeout(700); await hide(p, false); await says(p, 'too soon'); await idle(p);
    for (let trip = 0; trip < 2; trip++) {
      await hide(p, true); await p.waitForFunction(() => document.title === 'ok, look!', null, { timeout: 9000 }); await hide(p, false);
      if (!trip) { await says(p, 'distracted'); await idle(p); }
    }
  },
  async locked(p, url) {
    assert(p.url().endsWith('#door=locked'), 'the address should say so: ' + p.url());
    await p.goto(url + '#door=banana'); await says(p, '“banana”');
    await p.goto(url + '#door=open');
  },
  async heavy(p) {
    const cdp = await p.context().newCDPSession(p);
    const zoom = z => cdp.send('Emulation.setDeviceMetricsOverride', { width: Math.round(1280 / z), height: Math.round(720 / z), deviceScaleFactor: z, mobile: false });
    await zoom(1.1); await says(p, 'more.');
    await zoom(1.5); await says(p, 'don’t fit'); await p.screenshot({ path: `${out}/heavy-big.png` }); await idle(p);
    assert(await index(p) === 3, 'he fitted while huge');
    await zoom(1);
  },
  async loading(p) {
    await says(p, 'it’s stuck'); await p.reload(); await says(p, 'off and on again');
  },
  async router(p) {
    await p.context().setOffline(true); await says(p, 'dinosaur');
    await p.context().setOffline(false); await says(p, 'i’m a lamp'); await idle(p);
    await p.context().setOffline(true);
    await p.waitForFunction(() => LMO.room.index === 6, null, { timeout: 20000 });
    await p.reload(); assert(await index(p) === 6, 'a refresh with no Wi-Fi should still work');
  },
  async crowd(p) {
    const n = await p.evaluate(() => { let n = 0; getSelection().removeAllRanges(); while (n < 9 && window.find('fav', false, false, false)) n++; return n; });
    assert(n === 1, `find in page should match exactly once, matched ${n}`);
    const r = await p.evaluate(() => { const r = getSelection().getRangeAt(0).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.locator('.crowd span', { hasText: /^fax$/ }).first().click(); await says(p, 'beep');
    await p.mouse.click(r.x, r.y);
  },
  async wall(p) {
    const f = await favAt(p); await p.mouse.click(f.x, f.y); await says(p, 'selected');
    await p.keyboard.press('Control+x'); await p.waitForFunction(() => LMO.room.fav.hidden);
    await p.mouse.move(200, 200); await p.keyboard.press('Control+v'); await says(p, 'wrong side'); await idle(p);
    const g = await favAt(p); await p.mouse.click(g.x, g.y); await p.keyboard.press('Control+x'); await p.waitForFunction(() => LMO.room.fav.hidden);
    await p.mouse.move(1000, 200); await p.keyboard.press('Control+v');
  },
  async blank(p) {
    await p.keyboard.type('1234'); await says(p, 'lazy'); await idle(p);
    await p.pdf({ path: `${out}/blank.pdf` });
    await p.emulateMedia({ media: 'print' });
    assert(!(await p.locator('#game').isVisible()), 'the game should not print');
    const code = await p.locator('#paper strong').innerText();
    await p.emulateMedia({ media: 'screen' });
    for (const d of code) await p.locator('.pad button', { hasText: d }).click();
  },
  async button(p) {
    await p.locator('.world > .btn').click(); await p.waitForSelector('.over'); await p.screenshot({ path: `${out}/button-over.png` });
    await p.goBack(); await says(p, 'whoa');
  },
  async ceiling(p) {
    await p.waitForFunction(() => document.title.includes('ö'));
    for (let i = 0; i < 400 && (await p.title()).includes('_'); i++) {
      const [t, seen] = await p.evaluate(() => [document.title, performance.now()]); const at = t.indexOf('ö');
      if (at < 0) { await p.waitForTimeout(100); continue; }
      if (t[at + 1] === '^') await p.keyboard.press('Space');
      else if (at >= 7 && at < 12) { // wait for the bug to be at the far end, then run under it
        if (t[at + 1] === '*') await p.keyboard.press('Space'); else if (t[at + 2] !== '*') await p.keyboard.press('ArrowRight'); else await p.waitForTimeout(60);
      } else await p.keyboard.press('ArrowRight');
      await p.waitForTimeout(40);
    }
  },
  async scanner(p) {
    const f = await favAt(p), got = p.waitForEvent('download'); await p.mouse.click(f.x, f.y);
    const file = path.join(os.tmpdir(), `lmo-${process.pid} (2).png`); await (await got).saveAs(file);
    await says(p, 'it worked'); await idle(p);
    await p.setInputFiles('.tray input', path.join(root, 'icons/icon-192.png')); await says(p, '“icon-192”'); await idle(p);
    await p.setInputFiles('.tray input', file); await says(p, 'other 2'); fs.unlinkSync(file);
  },
  async bridge(p) {
    const popped = p.waitForEvent('popup'); await p.locator('.plank').click(); const w = await popped; await w.waitForFunction(() => window.LMO?.room?.def.id === 'plank');
    await says(p, 'came OFF'); await p.waitForTimeout(700);
    const cdp = await p.context().newCDPSession(w), { windowId } = await cdp.send('Browser.getWindowForTarget');
    const nudge = async down => {
      const d = await p.evaluate(() => { const m = LMO.where(), g = LMO.room, r = document.querySelectorAll('.ground')[0].getBoundingClientRect(); return { left: m.x + r.right, floor: m.y + g.G }; });
      const o = await w.evaluate(() => { const m = LMO.where(); return { dx: m.x - screenX, dy: m.y - screenY, floor: LMO.room.G }; });
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { left: Math.round(d.left - 70 - o.dx), top: Math.round(d.floor - o.floor - o.dy + down) } });
    };
    await nudge(90); await p.waitForTimeout(900); assert((await w.locator('.note').innerText()) === 'higher', 'the plank should give directions, said: ' + await w.locator('.note').innerText());
    await nudge(6); await says(p, 'DON’T move it');
    await w.waitForFunction(() => !LMO.room.fav.hidden, null, { timeout: 9000 }); await p.waitForTimeout(900);
    await w.screenshot({ path: `${out}/bridge-window.png` });
    await nudge(200); await says(p, 'you MOVED it'); await p.waitForTimeout(200);
    await nudge(0);
  },
  async ugly(p, url, browser) {
    await p.waitForSelector('.ticket', { state: 'visible' }); await idle(p);
    const shot = PNG.sync.read(await p.screenshot({ path: `${out}/ugly.png` })), qr = jsQR(new Uint8ClampedArray(shot.data), shot.width, shot.height);
    assert(qr, 'the QR code does not scan');
    assert(/^https:\/\/.+#phone=\d+$/.test(qr.data), 'odd link in the QR code: ' + qr.data);
    const phone = await (await browser.newContext(devices['iPhone 14'])).newPage();
    await phone.goto(url + new URL(qr.data).hash); const word = await phone.locator('.word').innerText({ timeout: 9000 });
    await phone.screenshot({ path: `${out}/phone.png` });
    await p.fill('.ticket input', 'nonsense'); await p.keyboard.press('Enter'); await says(p, 'not the word');
    await p.fill('.ticket input', ` ${word.toUpperCase()} `); await p.keyboard.press('Enter');
    await p.waitForFunction(() => LMO.room.def.id === 'end', null, { timeout: 15000 }); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/end.png` });
  },
};

const out = path.join(__dirname, 'out');
(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`, browser = await chromium.launch({ headless: !process.env.HEADED });
  const names = Object.keys(solve), only = process.argv.slice(2);
  const run = async (name, i) => {
    const errors = [], context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
    // Skip through the chatter, and remember what was said.
    await context.addInitScript(() => addEventListener('DOMContentLoaded', () => {
      LMO.heard = [];
      setInterval(() => { const s = LMO.room?.speech; if (s?.text && LMO.heard.at(-1) !== s.text) LMO.heard.push(s.text); s?.hurry(); }, 60);
    }));
    const p = await context.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|vibrate/.test(m.text())) errors.push(m.text()); });
    try {
      await p.goto(`${url}#level=${name}`); await p.waitForFunction(() => window.LMO?.room);
      if (name !== 'loading' && name !== 'ceiling' && name !== 'ugly') await idle(p);
      if (name !== 'ugly') assert(await index(p) === i, 'started on the wrong level');
      await solve[name](p, url, browser);
      if (name !== 'ugly') await p.waitForFunction(n => LMO.room.index === n, i + 1, { timeout: 12000 });
      assert(!errors.length, errors.join('; '));
      return `ok    ${name}`;
    } catch (e) {
      await p.screenshot({ path: `${out}/failed-${name}.png` }).catch(() => {});
      return `FAIL  ${name}: ${e.message.split('\n')[0]} ${errors.join('; ')} | heard: ${(await p.evaluate(() => LMO.heard).catch(() => [])).slice(-4).join(' / ')}`;
    } finally { await context.close(); }
  };
  const picked = names.filter(n => !only.length || only.includes(n)), results = [];
  const queue = picked.slice(), workers = Math.min(queue.length, Math.max(4, os.cpus().length));
  await Promise.all(Array.from({ length: workers }, async () => { while (queue.length) { const n = queue.shift(), r = await run(n, names.indexOf(n)); results.push(r); console.log(r); } }));
  await browser.close(); server.close();
  const bad = results.filter(r => r.startsWith('FAIL')).length;
  console.log(bad ? `\n${bad} of ${results.length} levels failed` : `\nall ${results.length} levels can be escaped`);
  process.exit(bad ? 1 : 0);
})();
