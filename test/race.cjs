/* Races in real Chromiums: every room played to the door by reading the clue, and every way of cheating a friend.
     npm run test:race
     npm run test:race keys swap      just those */
const fs = require('node:fs'), path = require('node:path');
const { chromium, devices } = require('playwright');

const out = path.join(__dirname, 'out');
const assert = (ok, why) => { if (!ok) throw new Error(why); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let serve, Race, ROOMS, browser;

/* ---------------- the rules, with pretend sockets ---------------- */

const table = (options = {}) => {
  const race = new Race({ rooms: ['code'], ...options, rules: { ready: 0, rest: 30, hold: 60, lock: 150, shield: 100, ...options.rules } });
  const sit = (name, extra = '') => {
    const on = {}, me = {
      got: [], closed: 0, readyState: 1, send: m => me.got.push(JSON.parse(m)), close: code => { me.closed = code; on.close?.({ code }); },
      addEventListener: (type, fn) => { on[type] = fn; }, say: m => on.message({ data: typeof m === 'string' ? m : JSON.stringify(m) }),
      get last() { return me.got.at(-1); }, solve: n => { for (let i = 1; i <= n; i++) me.say({ t: 'step', step: i }); },
      me: () => me.last.players.find(p => p.seat === me.last.you),
    };
    race.connect(me, new URLSearchParams(`name=${name}&token=${name}${extra}`));
    return me;
  };
  return { race, sit };
};

const rules = {
  async match() {
    const { sit } = table(), a = sit('a'), b = sit('b');
    a.say({ t: 'start' }); assert(a.last.phase === 'race' && b.last.round.seed === a.last.round.seed, 'both should get the same room');
    for (let door = 1; door <= 3; door++) {
      a.solve(4); a.say({ t: 'out' }); b.solve(4); b.say({ t: 'out' });
      assert(b.last.winner === 0 && a.me().wins === door && b.me().wins === 0, 'first out should win, and only them');
      if (door < 3) { assert(a.last.phase === 'won', 'the match is not over yet'); await sleep(50); assert(a.last.phase === 'race' && a.me().step === 0, 'the next room should start by itself'); }
    }
    assert(a.last.phase === 'over', 'three doors wins'); await sleep(50); assert(a.last.phase === 'over', 'and then it stops');
    b.say({ t: 'start' }); assert(a.last.phase === 'race' && a.me().wins === 0, 'again');
  },
  async cheating() {
    const { sit } = table({ rules: { ready: 60 } }), a = sit('a'), b = sit('b');
    a.say({ t: 'out' }); a.say({ t: 'start' });
    a.say({ t: 'step', step: 1 }); assert(a.me().step === 0, 'no jumping the start');
    await sleep(80);
    a.say({ t: 'step', step: 4 }); a.say({ t: 'out' }); assert(a.last.phase === 'race' && a.me().step === 0, 'no skipping locks');
    for (const junk of ['', '{', 'null', '7', '[]', '{"t":"zap"}', '{"t":"zap","kind":"__proto__","to":1}', '{"t":"zap","kind":"lock","to":0}', '{"t":"say","n":"x"}', 'x'.repeat(900)]) a.say(junk);
    assert(!a.me().used.lock && b.me().locked === 0, 'junk should do nothing');
    a.say({ t: 'name', name: '\u202e<b>\n' + 'z'.repeat(99) }); assert(b.last.players[0].name === '<b>zzzzzzzzz', 'names should be tidied: ' + b.last.players[0].name);
    for (let i = 0; i < 100; i++) a.say({ t: 'name', name: 'n' + i }); assert(b.got.length < 60, 'one player should not be able to flood another');
  },
  async tricks() {
    const { sit } = table({ rules: { lock: 700 } }), a = sit('a'), b = sit('b'), c = sit('c'), zap = (from, kind, to) => from.say({ t: 'zap', kind, to });
    a.say({ t: 'start' });
    zap(a, 'lock', 1); assert(b.me().locked > 0, 'b should be in a cage');
    zap(c, 'lock', 1); assert(!c.me().used.lock && c.last.ev.k === 'no', 'no cage on top of a cage, and you keep yours');
    await sleep(450); b.say({ t: 'step', step: 1 }); assert(b.me().step === 0, 'no solving in a cage');
    await sleep(300); b.solve(4); assert(b.me().step === 4, 'and out again');
    zap(a, 'lie', 1); assert(!a.me().used.lie, 'too late to lie to somebody at the door');
    zap(a, 'swap', 1); assert(b.me().step === 3 && b.me().swaps === 1, 'a new key means one more lock');
    b.say({ t: 'out' }); assert(b.last.phase === 'race', 'so the door does not open');
    zap(a, 'swap', 2); assert(c.me().swaps === 0, 'one of each per room');
  },
  async seats() {
    const { race, sit } = table(), a = sit('a'); a.say({ t: 'start' }); assert(a.last.phase === 'lobby', 'no racing alone');
    const all = ['b', 'c', 'd'].map(n => sit(n)), e = sit('e'); assert(e.closed === 4001, 'four is plenty');
    assert(sit('f', '&new=1').closed === 4002, 'a new room should not land in an old one');
    all[1].close(); assert(a.last.players.length === 3, 'lobby seats free up at once'); assert(sit('g').last.you === 2, 'and get used again');
    a.say({ t: 'start' }); all[0].say({ t: 'step', step: 1 }); all[0].close(); assert(a.last.players[1].here === false, 'mid-race a seat is kept');
    const back = sit('b'); assert(back.last.you === 1 && back.me().step === 1, 'and you come back where you were');
    await sleep(80); assert(race.players.length === 4, 'and nobody throws you out later');
    const { sit: other } = table(); other('x'); const x2 = other('y'); x2.say({ t: 'name', name: 'x' }); assert(x2.me().name === 'x 2', 'no two people with the same name: ' + x2.me().name);
    back.close(4004); assert(a.last.players.length === 3, 'unless they left on purpose'); sit('b');
    const twin = sit('b'); assert(twin.last.you === 1 && a.last.players.length === 4, 'one tab each');
  },
  async leaving() {
    let empty = 0; const { sit } = table({ empty: () => empty++ }), a = sit('a'), b = sit('b');
    a.say({ t: 'start' }); b.close(); await sleep(90); assert(a.last.phase === 'lobby' && a.last.ev.k === 'alone', 'the last one standing goes back to the lobby');
    a.close(); assert(empty === 1, 'an empty room should be thrown away');
  },
  async bored() { const { sit } = table({ rules: { limit: 40 } }), a = sit('a'); sit('b'); a.say({ t: 'start' }); await sleep(55); assert(a.last.phase === 'won' && a.last.winner === -1, 'nobody got out'); await sleep(50); assert(a.last.phase === 'race', 'next room'); },
};

/* ---------------- playing like a person: read the poster, press the thing ---------------- */

const refuse = ['reject', 'no thanks', 'refuse', 'never', 'don’t accept', 'not yes', 'i’m allergic', 'anything but yes'];
const accept = ['accept', 'yes please', 'allow all', 'sure', 'fine, whatever', 'don’t refuse', 'i can’t say no', 'not no'];
const clue = '.clue:not(.falling)';
const solve = {
  async code(p) {
    let code = await p.locator(clue + ' strong').innerText();
    while (!/^\d+$/.test(code)) { await p.locator(clue).click(); code = await p.locator(clue + ' strong').innerText(); }
    for (const d of code) await p.locator('.pad button', { hasText: d }).click();
  },
  async keys(p) { const cut = await p.locator(clue + ' canvas').getAttribute('aria-label'); await p.locator(`.wall button[aria-label="Key ${cut.replace('A lock cut for ', '')}"]`).click(); },
  async terms(p) {
    const [a, op, b] = (await p.locator(clue + ' strong').innerText()).split(' '), n = op ? (op === '+' ? +a + +b : a - b) : +a;
    await p.locator(`button[aria-label="Agree to ${n}"]`).click();
  },
  async dark(p) {
    const kind = (await p.locator(clue + ' small').innerText()).replace('find the ', ''), r = await p.locator(`.thing[aria-label="${kind}"]`).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    await p.mouse.move(x - 9, y); await p.mouse.move(x, y); await sleep(260); await p.mouse.click(x, y);
  },
  async cookies(p) {
    const words = (await p.locator(clue + ' strong').innerText()) === 'say yes' ? accept : refuse;
    for (let i = 0; i < 2; i++) { const all = p.locator('.banner:not([inert])').first().locator('button'), texts = await all.allInnerTexts(); await all.nth(texts.findIndex(t => words.includes(t))).click(); }
  },
  async captcha(p) {
    const says = await p.locator(clue + ' em').innerText(), not = says.includes('NOT');
    const bits = ['asleep', 'happy', 'dizzy', 'shocked', 'in a propeller hat', 'in a top hat', 'with ears', 'in a party hat'].filter(w => says.includes(w));
    const tiles = await p.locator('.faces button').evaluateAll(all => all.map(b => b.ariaLabel));
    for (const [i, label] of tiles.entries()) if (bits.every(w => label.includes(w)) !== not) await p.locator('.faces button').nth(i).click();
  },
};
const mine = p => p.evaluate(() => { const s = LMO.race.state; return s.players.find(q => q.seat === s.you); });
const step = async (p, id) => {
  const before = (await mine(p)).step;
  await solve[id](p);
  await p.waitForFunction(n => { const s = LMO.race.state; return s.phase !== 'race' || s.players.find(q => q.seat === s.you).step > n; }, before, { timeout: 4000 }).catch(() => { throw new Error(`lock ${before + 1} of ${id} did not open`); });
};
const playing = p => p.waitForSelector('.work:not([hidden]) > *', { timeout: 9000 });
const trick = (p, name) => p.locator('.tricks button', { hasText: name }).click();

/* A server and some friends, all sitting in room TEST. */
const party = async (rooms, kinds, rules = {}) => {
  const srv = await serve({ port: 0, rooms, rules: { ready: 1300, rest: 1500, ...rules } }), url = `http://localhost:${srv.port}/`, errors = [], pages = [];
  const add = async (kind, hash = '#race=TEST') => {
    const ctx = await browser.newContext(kind === 'phone' ? devices['iPhone 14'] : { viewport: { width: 1280, height: 720 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(url + hash); return p;
  };
  for (const k of kinds) { const p = await add(k); pages.push(p); await p.waitForFunction(n => LMO.race.state?.players.length >= n, pages.length); }
  const go = async () => { await pages[0].locator('.row .btn', { hasText: /start|again/ }).click(); await Promise.all(pages.map(playing)); };
  const close = async () => { for (const p of pages) await p.context().close(); srv.close(); assert(!errors.length, errors.join('; ')); };
  return { srv, url, pages, add, go, close };
};

const scenes = {};
for (const id of Object.keys(solve)) scenes[id] = async () => {
  // Alternate who's on the phone, so every room gets won on both.
  const { pages: [a, b], go, close } = await party([id], ['desktop', 'phone'], { wins: 2 });
  await go();
  for (let i = 0; i < 4; i++) { await step(a, id); if (i < 2) await step(b, id); }
  await b.waitForSelector('.padlock', { timeout: 9000 }); await sleep(500); await b.screenshot({ path: `${out}/race-${id}-locked.png` });
  await a.waitForFunction(() => LMO.room.def.id === 'standings'); await sleep(1100); await a.screenshot({ path: `${out}/race-${id}-won.png` });
  await a.waitForFunction(() => LMO.room.def.id === 'racing'); await playing(b);
  for (let i = 0; i < 4; i++) await step(b, id);
  await a.waitForFunction(() => LMO.race.state.players[1].wins === 1, null, { timeout: 9000 });
  await close();
};
Object.assign(scenes, {
  async front() {
    const { pages: [a], add, close, url } = await party(['code'], ['desktop']);
    // The way in with buttons: make a room, and let somebody type the code.
    const b = await add('desktop', ''); await b.locator('.btn', { hasText: 'race a friend' }).click(); await b.waitForSelector('.code input'); await sleep(900); await b.screenshot({ path: `${out}/race-door.png` });
    await b.locator('.btn', { hasText: 'make a room' }).click(); const code = await b.locator('.word').innerText({ timeout: 5000 }); assert(/^[A-Z]{4}$/.test(code) && code !== 'TEST', 'odd code ' + code);
    assert(b.url() === `${url}#race=${code}`, 'the address should be the invitation: ' + b.url());
    const c = await add('phone', '#race'); await c.fill('.code input', code.toLowerCase()); await c.locator('.btn', { hasText: 'join' }).click(); await c.waitForFunction(() => LMO.race.state?.players.length === 2);
    await c.fill('.lobby input', 'zed'); await b.waitForFunction(() => document.querySelector('#score').innerText.includes('zed'));
    await c.locator('#leave').click(); await b.waitForFunction(() => LMO.race.state.players.length === 1); assert(await c.evaluate(() => LMO.room.def.id) === 'start', 'leave should go back to the start');
    await b.context().close(); await c.context().close(); assert(await a.evaluate(() => LMO.race.state.players.length) === 1, 'rooms should not leak into each other'); await close();
  },
  async lie() {
    const { pages: [a, b], go, close } = await party(['terms'], ['desktop', 'desktop']); await go();
    const truth = await b.locator(clue + ' strong').innerText(); await trick(a, 'fake clue');
    await b.waitForSelector('.clue.crooked'); assert(await b.locator(clue + ' strong').innerText() !== truth, 'the lie should be a lie'); assert(!(await b.locator('.toss').count()), 'you should not see it coming'); await b.screenshot({ path: `${out}/race-lie.png` });
    await solve.terms(b); await sleep(200); assert((await mine(b)).step === 0, 'believing it should not work'); assert(await b.locator('.clue.crooked:not(.falling)').count() === 0 && await b.locator(clue + ' strong').innerText() === truth, 'and then you find out');
    await sleep(900); await step(b, 'terms'); assert(await a.locator('.tricks button', { hasText: 'fake clue' }).isDisabled(), 'one each');
    await trick(b, 'fake clue'); await a.locator('.clue.crooked').click(); await a.waitForSelector('.clue.crooked:not(.falling)', { state: 'detached' }); await step(a, 'terms'); await close();
  },
  async swap() {
    const { pages: [a, b, c], go, close } = await party(['keys'], ['desktop', 'desktop', 'phone']); await go();
    const lock = p => p.locator(clue + ' canvas').getAttribute('aria-label'), was = await lock(b); assert(await lock(a) === was && await lock(c) === was, 'everyone should have the same puzzle');
    await trick(a, 'swap key'); await a.screenshot({ path: `${out}/race-aim.png` }); await a.locator('.tricks button').first().click();
    await b.waitForFunction(old => document.querySelector('.clue canvas').ariaLabel !== old, was); assert(await lock(c) === was, 'only the one you aimed at'); await step(b, 'keys');
    assert(await lock(a) === was, 'and not you');
    // Both have opened one lock now, b first, and c is still at the start: that's the order they should be standing in, on every screen.
    await step(a, 'keys'); await sleep(1500);
    for (const p of [a, c]) { const names = await p.evaluate(() => [...document.querySelectorAll('.tag')].sort((x, y) => parseFloat(y.style.left) - parseFloat(x.style.left)).map(t => t.style.color)); assert(names.map(n => ['rgb(255, 210, 31)', 'rgb(255, 156, 203)', 'rgb(91, 227, 166)'].indexOf(n)).join() === '1,0,2', 'being ahead should look like being ahead: ' + names); }
    await close();
  },
  async lock() {
    const { pages: [a, b], go, close } = await party(['code'], ['desktop', 'phone']); await go();
    for (let i = 0; i < 4; i++) await step(a, 'code');
    // The best moment there is: caged on the way to the door.
    await trick(b, 'lock 5s'); await a.waitForSelector('.bars'); await sleep(500); await a.screenshot({ path: `${out}/race-cage.png` }); await b.screenshot({ path: `${out}/race-cage-phone.png` });
    await sleep(2500); assert((await a.evaluate(() => LMO.race.state.phase)) === 'race', 'he should be stuck');
    await a.waitForFunction(() => LMO.race.state.players[0].wins === 1, null, { timeout: 8000 }); await close();
  },
  async refresh() {
    const { pages: [a, b], go, close } = await party(['captcha'], ['desktop', 'phone']); await go();
    await step(a, 'captcha'); await a.reload(); await playing(a); assert((await mine(a)).step === 1 && (await mine(a)).seat === 0, 'a refresh should keep your place');
    await step(a, 'captcha');
    await b.evaluate(() => { LMO.race.drop(); }); await b.waitForFunction(() => document.querySelector('#score').innerText.includes('reconnecting')); await b.waitForFunction(() => !document.querySelector('#score').innerText.includes('reconnecting'), null, { timeout: 5000 });
    await step(b, 'captcha'); await close();
  },
  async match() {
    const { pages, go, close } = await party(Object.keys(solve), ['desktop', 'phone', 'desktop', 'desktop'], { wins: 1 }), [a, b] = pages;
    const seen = []; for (let n = 0; n < 2; n++) {
      await go(); const id = await a.evaluate(() => LMO.race.state.round.room); seen.push(id); await a.waitForTimeout(400);
      for (let i = 0; i < 4; i++) await step(a, id);
      await b.waitForFunction(() => LMO.room.def.id === 'standings' && LMO.race.state.phase === 'over', null, { timeout: 12000 }); await a.waitForFunction(() => LMO.room.def.id === 'standings'); await sleep(1000);
      await a.screenshot({ path: `${out}/race-over.png` }); await b.screenshot({ path: `${out}/race-over-phone.png` });
    }
    await pages[2].locator('.row .btn', { hasText: 'leave' }).click(); await a.waitForFunction(() => LMO.race.state.players.length === 3); await close();
  },
});

(async () => {
  fs.mkdirSync(out, { recursive: true });
  ({ serve } = await import('../server/node.mjs')); ({ Race, ROOMS } = await import('../server/race.mjs'));
  assert(Object.keys(solve).join() === ROOMS.join(), 'server/race.mjs and this test disagree about the rooms');
  const only = process.argv.slice(2), jobs = [...Object.entries(rules).map(([n, f]) => ['rules/' + n, f]), ...Object.entries(scenes)].filter(([n]) => !only.length || only.includes(n));
  browser = await chromium.launch({ headless: !process.env.HEADED });
  let bad = 0; const queue = jobs.slice(), workers = Math.max(6, Math.min(8, require('node:os').cpus().length));
  await Promise.all(Array.from({ length: workers }, async () => {
    while (queue.length) { const [name, fn] = queue.shift(), from = Date.now(); try { await fn(); console.log(`ok    ${name}  ${((Date.now() - from) / 1000).toFixed(1)}s`); } catch (e) { bad++; console.log(`FAIL  ${name}: ${e.message.split('\n').slice(0, 3).join(' ')}`); } }
  }));
  await browser.close();
  console.log(bad ? `\n${bad} of ${jobs.length} failed` : `\nall ${jobs.length} good`);
  process.exit(bad ? 1 : 0);
})();
