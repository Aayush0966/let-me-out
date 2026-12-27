/* The rules of a race. Everything that decides who wins happens here, so nobody's browser gets a vote.
   It knows nothing about sockets or files: node.mjs and worker.mjs do that part. */

/* The rooms, by the id each one has in js/race/. */
export const ROOMS = ['code', 'keys', 'terms', 'dark', 'cookies', 'captcha'];

export const RULES = {
  seats: 4,
  steps: 4,        // locks between you and the door. js/race.js says the same.
  wins: 3,         // doors you need to win the match
  ready: 4200,     // from "here's the room" to "go"
  lock: 5000,      // how long a cage lasts
  shield: 3000,    // how long you can't be caged again afterwards
  limit: 150000,   // nobody got out. next room.
  rest: 7500,      // gloating
  hold: 20000,     // how long a seat is kept for somebody who drops out
  silent: 70000,   // how long before a quiet connection is a dead one
};
const TRICKS = ['lie', 'swap', 'lock'], LINES = 12;

const roll = n => Math.floor(Math.random() * n);
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = roll(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tidy = name => [...String(name ?? '').normalize('NFC')].filter(c => /[\p{L}\p{N}\p{P}\p{S} ]/u.test(c)).slice(0, 12).join('').trim() || 'fav';

export class Race {
  constructor({ rooms = ROOMS, rules = {}, empty = () => {} } = {}) {
    Object.assign(this, { rooms, rules: { ...RULES, ...rules }, empty, players: [], phase: 'lobby', round: null, winner: -1, order: [], n: 0 });
    this.sweep = setInterval(() => { for (const p of this.players) if (p.socket && Date.now() - p.heard > this.rules.silent) p.socket.close(4000, 'quiet'); }, 10000);
    this.sweep.unref?.();
  }

  /* ---- coming and going ---- */

  /* Works with anything shaped like a WebSocket. */
  connect(socket, query) {
    const token = String(query.get('token') || '').slice(0, 40);
    let p = token && this.players.find(q => q.token === token);
    if (!p && query.has('new') && this.players.length) return socket.close(4002, 'taken');
    if (!p && this.players.length >= this.rules.seats) return socket.close(4001, 'full');
    if (p) {
      clearTimeout(p.leaving);
      const old = p.socket; p.socket = null; old?.close(4003, 'elsewhere');
    } else {
      p = { token, seat: [0, 1, 2, 3].find(i => !this.players.some(q => q.seat === i)), wins: 0 };
      this.call(p, query.get('name'));
      this.clean(p);
      this.players.push(p); this.players.sort((a, b) => a.seat - b.seat);
    }
    p.socket = socket; p.heard = Date.now();
    socket.addEventListener('message', e => { if (p.socket === socket) this.hear(p, e.data); });
    socket.addEventListener('close', e => { if (p.socket === socket) this.lost(p, e.code === 4004); });   // 4004: they pressed leave
    socket.addEventListener('error', () => {});
    this.tell({ k: 'join', who: p.seat });
  }
  lost(p, onPurpose) {
    p.socket = null;
    if (onPurpose || this.phase === 'lobby') return this.drop(p);
    p.leaving = setTimeout(() => this.drop(p), this.rules.hold);
    this.tell({ k: 'lost', who: p.seat });
  }
  drop(p) {
    clearTimeout(p.leaving);
    this.players = this.players.filter(q => q !== p);
    if (!this.players.length) { clearTimeout(this.timer); clearInterval(this.sweep); return this.empty(); }
    if (this.players.length < 2 && this.phase !== 'lobby') { clearTimeout(this.timer); this.phase = 'lobby'; return this.tell({ k: 'alone' }); }
    this.tell({ k: 'left', who: p.seat });
  }

  /* ---- talking ---- */

  /* Everyone always gets the whole picture plus the thing that just changed, so a dropped connection
     only ever costs you the animation. Times are "from now", because clocks disagree. */
  picture(ev) {
    const now = Date.now(), left = t => Math.max(0, t - now);
    return {
      ev, phase: this.phase, winner: this.winner, goal: this.rules.wins,
      round: this.round && { n: this.n, room: this.round.room, seed: this.round.seed, in: this.round.start - now },
      players: this.players.map(p => ({ seat: p.seat, name: p.name, here: !!p.socket, wins: p.wins, step: p.step, swaps: p.swaps, used: p.used, locked: left(p.locked), safe: left(p.safe) })),
    };
  }
  tell(ev) { const all = this.picture(ev); for (const p of this.players) this.send(p, { ...all, you: p.seat }); }
  no(p) { this.send(p, { ...this.picture({ k: 'no' }), you: p.seat }); }
  send(p, msg) { try { p.socket?.send(JSON.stringify(msg)); } catch { /* it'll close by itself */ } }

  hear(p, raw) {
    const now = Date.now();
    p.heard = now;
    if (now - p.since > 1000) { p.since = now; p.count = 0; }
    if (++p.count > 30 || typeof raw !== 'string' || raw.length > 500) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    const racing = this.phase === 'race' && now >= this.round.start, { steps } = this.rules;

    if (m?.t === 'name') { this.call(p, m.name); this.tell({ k: 'name', who: p.seat }); }
    else if (m?.t === 'start') this.start(p);
    else if (m?.t === 'say') {
      if (now - p.said < 900 || !(m.n >= 0 && m.n < LINES)) return;
      p.said = now; this.tell({ k: 'say', who: p.seat, n: Math.floor(m.n) });
    } else if (m?.t === 'step') {
      // A cage that was still in the post when you solved it doesn't count against you.
      if (!racing || m.step !== p.step + 1 || m.step > steps || (p.locked > now && now - p.caged > 400)) return this.no(p);
      p.step++; this.tell({ k: 'step', who: p.seat });
    } else if (m?.t === 'out') {
      if (!racing || p.step !== steps || p.locked > now) return this.no(p);
      this.finish(p);
    } else if (m?.t === 'zap') {
      const to = this.players.find(q => q.seat === m.to), kind = m.kind;
      if (!racing || !to || to === p || !TRICKS.includes(kind) || p.used[kind]) return this.no(p);
      if (kind === 'lock' ? to.safe > now : kind === 'lie' && to.step === steps) return this.no(p);
      p.used[kind] = true;
      if (kind === 'lock') { to.caged = now; to.locked = now + this.rules.lock; to.safe = to.locked + this.rules.shield; }
      if (kind === 'swap') { to.swaps++; to.step = Math.min(to.step, steps - 1); }   // even at the door, a new key means one more lock
      this.tell({ k: 'zap', kind, who: p.seat, to: to.seat });
    }
  }

  /* ---- the match ---- */

  /* Two biscuits in one room is confusing, so the second one is "biscuit 2". */
  call(p, name) {
    const want = tidy(name), taken = n => this.players.some(q => q !== p && q.name === n);
    p.name = want;
    for (let i = 2; taken(p.name); i++) p.name = [...want].slice(0, 10).join('') + ' ' + i;
  }
  clean(p) { Object.assign(p, { step: 0, swaps: 0, used: {}, locked: 0, safe: 0, caged: 0, said: p.said || 0, since: p.since || 0, count: p.count || 0 }); }

  start(p) {
    if (!['lobby', 'over'].includes(this.phase) || this.players.filter(q => q.socket).length < 2) return this.no(p);
    for (const q of this.players) q.wins = 0;
    this.n = 0; this.order = [];
    this.next();
  }
  next() {
    if (!this.order.length) {
      const last = this.round?.room;
      this.order = shuffle(this.rooms);
      if (this.order.length > 1 && this.order[0] === last) this.order.push(this.order.shift());
    }
    this.n++; this.winner = -1; this.phase = 'race';
    this.round = { room: this.order.shift(), seed: roll(2 ** 31), start: Date.now() + this.rules.ready };
    this.players.forEach(p => this.clean(p));
    this.wait(this.rules.ready + this.rules.limit, () => this.finish(null));
    this.tell({ k: 'round' });
  }
  finish(p) {
    if (p) p.wins++;
    this.winner = p ? p.seat : -1;
    this.phase = p && p.wins >= this.rules.wins ? 'over' : 'won';
    clearTimeout(this.timer);
    if (this.phase === 'won') this.wait(this.rules.rest, () => this.next());
    this.tell({ k: 'out', who: this.winner });
  }
  wait(ms, then) { clearTimeout(this.timer); this.timer = setTimeout(then, ms); }
}
