'use strict';

/* The whole engine: a room, a ground line, a door, and someone who won't stop talking. */
{
  const { art, sound } = LMO;
  const game = document.getElementById('game');
  const stage = document.getElementById('stage');
  const paper = document.getElementById('paper');
  const flood = document.getElementById('flood');

  const val = v => (typeof v === 'function' ? v() : v);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* h('div.door', { title: 'x' }, child, 'text') */
  const h = (spec, props = {}, ...kids) => {
    const [tag, ...cls] = spec.split('.');
    const el = document.createElement(tag || 'div');
    if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(props)) k in el ? (el[k] = v) : el.setAttribute(k, v);
    el.append(...kids);
    return el;
  };

  /* ------------------------------------------------ the tab itself */

  const tab = {
    title: 'let me out', override: null, face: {}, color: '#FFD21F', link: document.querySelector('link[rel=icon]'),
    /* What the tab says. Levels borrow it with room.title(). */
    write(text) { document.title = text; },
    paint(face = this.face) { this.link.href = art.icon(64, this.color, face).toDataURL(); },
  };

  /* When you wander off, he calls after you. */
  const calls = ['hey', 'come back', 'where did you go', 'hello?', 'i can’t reach the handle', 'let me out'];
  let calling = 0;
  document.addEventListener('visibilitychange', () => {
    clearInterval(calling);
    const r = LMO.room;
    if (!r || r.def.ownTab) return;
    if (!document.hidden) { tab.write(tab.title); tab.paint(); return; }
    let i = 0;
    calling = setInterval(() => {
      if (!LMO.room.fav.hidden) { tab.write(calls[(i >> 1) % calls.length]); tab.paint({ ...tab.face, px: i % 2, py: .5 }); }
      i++;
    }, 1000);
  });

  /* ------------------------------------------------ Fav */

  class Fav {
    constructor(room, { ink } = {}) {
      this.room = room; this.ink = ink;
      this.cv = art.canvas(16, 16); this.c = this.cv.getContext('2d');
      this.el = h('div.fav', {}, this.cv);
      room.world.append(this.el);
      Object.assign(this, { x: 0, alt: 0, size: 1, sx: 1, sy: 1, rot: 0, dir: 1, mood: 'open', look: null, talking: false, walking: false, air: false, pitch: 1, motion: 0, blinkAt: 2 });
      this.t = Math.random() * 9;
    }
    get hidden() { return this.el.hidden; }
    set hidden(on) { this.el.hidden = on; }

    /* Where speech should point. */
    anchor() { const s = this.room.S * this.size; return { x: this.x, y: this.room.G - this.alt - (this.rot ? 17 : 15) * s }; }

    /* Run something every frame until it says it's done. Starting another motion abandons this one for good. */
    run(step) {
      const id = ++this.motion;
      return new Promise(done => {
        const off = this.room.tick((dt, t) => {
          if (this.motion !== id) return off();
          if (step(dt, t)) { off(); done(); }
        });
      });
    }
    stop() { this.motion++; this.walking = false; }

    async walk(to, speed = 46) {
      this.air = false;
      let odo = 0;
      await this.run(dt => {
        const d = val(to) - this.x, go = speed * this.room.S * Math.sqrt(this.size) * dt;
        this.walking = true;
        if (Math.abs(d) <= go) { this.x = val(to); this.walking = false; return true; }
        this.dir = Math.sign(d);
        this.x += this.dir * go;
        odo += go / this.room.S;
        const s = Math.floor(odo / 5) % 2;
        if (s !== this.step) { this.step = s; if (speed > 20) sound.step(); }
      });
    }

    /* An arc to somewhere. `alt` is how high the landing spot is, in pixels. */
    async jump(to = null, { alt = 0, h: high = this.room.S * 14, ms = 460, quiet = false } = {}) {
      const x0 = this.x, a0 = this.alt; let p = 0;
      if (!quiet) sound.jump();
      this.air = true;
      this.squash(.82, 1.2);
      await this.run(dt => {
        p = Math.min(1, p + dt * 1000 / ms);
        const x1 = to === null ? x0 : val(to), a1 = val(alt);
        if (x1 !== x0) this.dir = Math.sign(x1 - x0);
        this.x = lerp(x0, x1, p);
        this.alt = lerp(a0, a1, p) + 4 * high * p * (1 - p);
        return p === 1;
      });
      this.air = false;
      if (!quiet) sound.land();
      this.squash(1.25, .72);
    }

    /* Gravity, down to `floor`. */
    async fall(floor = 0) {
      let v = 0; this.air = true;
      await this.run(dt => {
        v += 620 * this.room.S * dt;
        this.alt -= v * dt;
        if (this.alt <= val(floor)) { this.alt = val(floor); return true; }
      });
      this.air = false;
      if (val(floor) >= 0) { sound.land(); this.squash(1.4, .55); }
    }

    async tween(props, ms = 300) {
      const from = {}; for (const k in props) from[k] = this[k];
      let p = 0;
      await this.run(dt => {
        p = Math.min(1, p + dt * 1000 / ms);
        const e = p * p * (3 - 2 * p);
        for (const k in props) this[k] = lerp(from[k], props[k], e);
        return p === 1;
      });
    }

    squash(sx, sy) { this.sx = sx; this.sy = sy; }

    frame(dt) {
      this.t += dt;
      const { room } = this, s = room.S;
      this.sx += (1 - this.sx) * Math.min(1, dt * 14);
      this.sy += (1 - this.sy) * Math.min(1, dt * 14);
      if (this.hidden) return;

      // eyes: look where he's told, or where he's going, or at your cursor
      let px = .5, py = .5;
      const l = val(this.look);
      if (l) { px = (l.x + 1) / 2; py = (l.y + 1) / 2; }
      else if (this.walking) { px = this.dir > 0 ? 1 : 0; }
      else if (room.mouse) {
        const a = this.anchor(), dx = room.mouse.x - a.x, dy = room.mouse.y - a.y - 5 * s, d = Math.hypot(dx, dy) || 1;
        px = dx / d > 0 ? 1 : 0; py = (dy / d + 1) / 2;
      } else px = this.dir > 0 ? 1 : 0;

      let eyes = this.mood;
      if (eyes === 'open') {
        if (this.t > this.blinkAt + .12) this.blinkAt = this.t + 1.5 + Math.random() * 4;
        else if (this.t > this.blinkAt) eyes = 'shut';
      }
      art.fav(this.c, {
        eyes, px, py, ink: this.ink,
        mouth: this.talking ? (Math.floor(this.t * 11) % 3 === 0 ? 0 : 1 + Math.floor(this.t * 7) % 2) : 0,
        legs: this.air ? 'air' : this.walking ? 'walk' : 'stand', step: this.step,
      });

      const w = 16 * s, bob = this.walking && this.step ? s : 0, k = this.size;
      this.el.style.width = this.el.style.height = w + 'px';
      this.el.style.transformOrigin = this.rot ? '50% 50%' : '50% 100%';
      this.el.style.transform = `translate(${this.x - w / 2}px, ${room.G - this.alt - w - bob}px) rotate(${this.rot}deg) scale(${this.sx * k}, ${this.sy * k})`;
    }
  }

  /* ------------------------------------------------ speech */

  class Speech {
    constructor(room) {
      this.room = room;
      this.shown = document.createTextNode(''); this.rest = h('i'); this.tail = h('b');
      this.el = h('div.say', { hidden: true, role: 'status' }, this.shown, this.rest, this.tail);
      room.world.append(this.el);
      this.off = room.tick(dt => this.frame(dt));
    }
    clear() { if (this.who) this.who.talking = false; this.el.hidden = true; this.done = null; this.who = null; this.text = ''; }

    say(text, who, { hold } = {}) {
      const { room } = this;
      this.clear();
      Object.assign(this, { text, who, n: 0, clock: 0, hold: hold ?? 650 + text.length * 34 });
      this.el.className = 'say' + (who instanceof Fav ? '' : who.quiet ? ' quiet' : ' other');
      this.el.hidden = false;
      this.el.style.width = '';
      this.write();
      this.hug();
      this.w = this.el.getBoundingClientRect().width / (room.zoomed ? 1 / val(room.zoom) : 1); this.h = this.el.offsetHeight; this.font = getComputedStyle(this.el).fontSize;
      this.place();
      return new Promise(r => { this.done = r; });
    }
    /* Balanced text leaves the box wider than the words. Take it in. */
    hug() {
      const lines = [...this.rest.getClientRects()];
      if (lines.length < 2) return;
      const z = this.room.zoomed ? val(this.room.zoom) : 1, words = Math.max(...lines.map(l => l.width)) * z;
      const css = getComputedStyle(this.el);
      this.el.style.width = Math.ceil(words + parseFloat(css.paddingLeft) + parseFloat(css.paddingRight)) + 1 + 'px';
    }
    /* A click finishes the line; another click moves on. */
    hurry() {
      if (!this.done) return false;
      if (this.n < this.text.length) { this.n = this.text.length; this.write(); } else this.clock = this.hold;
      return true;
    }
    write() { this.shown.data = this.text.slice(0, this.n); this.rest.textContent = this.text.slice(this.n); }

    frame(dt) {
      if (!this.who) return;
      this.clock += dt * 1000;
      if (this.n < this.text.length) {
        while (this.clock > 27 && this.n < this.text.length) {
          const ch = this.text[this.n++];
          this.clock -= /[.!?…]/.test(ch) ? 130 : ch === ',' ? 90 : 27;
          if (/\w/.test(ch) && this.n % 2) sound.talk(val(this.who.pitch) || 1);
        }
        this.who.talking = this.n < this.text.length;
        this.write();
      } else {
        this.who.talking = false;
        if (this.clock >= this.hold && this.done) { const d = this.done; this.done = null; d(); }
      }
      this.place();
    }
    place() {
      const { room } = this, a = this.who.anchor(), s = room.S;
      if (room.zoomed) { this.w = this.el.offsetWidth; this.h = this.el.offsetHeight; }
      const x = clamp(a.x - this.w / 2, 12, Math.max(12, room.W - this.w - 12));
      const y = clamp(a.y - this.h - 2 * s, 10, room.G + 200);
      this.x = Math.round(x); this.y = Math.round(y);
      this.el.style.transform = `translate(${this.x}px, ${this.y}px)`;
      this.tail.style.left = clamp(a.x - x, s, this.w - s) + 'px';
    }
  }

  /* ------------------------------------------------ scenes

     A scene is an async script. Only one runs at a time: starting a new one leaves the
     old one waiting forever, so the player can solve a level halfway through a sentence. */

  class Scene {
    constructor(room) { this.room = room; this.id = ++room.sceneId; }
    get live() { return this.room.sceneId === this.id && this.room.alive; }
    hold(p) { return new Promise(r => { p.then(v => { if (this.live) r(v); }); }); }

    wait(ms) { return this.hold(new Promise(r => { this.room.after(ms, r); })); }
    async say(...lines) { for (const l of lines) await this.hold(this.room.speech.say(l, this.room.fav)); }
    async as(who, ...lines) { for (const l of lines) await this.hold(this.room.speech.say(l, who)); }
    hush() { this.room.speech.clear(); }

    walk(...a) { return this.hold(this.room.fav.walk(...a)); }
    jump(...a) { return this.hold(this.room.fav.jump(...a)); }
    fall(...a) { return this.hold(this.room.fav.fall(...a)); }
    tween(...a) { return this.hold(this.room.fav.tween(...a)); }
    look(x, y) { this.room.fav.look = x === undefined ? null : { x, y }; }
    mood(m = 'open') { this.room.fav.mood = m; }

    /* Fall in from the top of the screen. */
    async drop(x) {
      const { fav } = this.room;
      fav.x = val(x); fav.alt = this.room.G + fav.room.S * 4; fav.hidden = false;
      await this.fall();
      await this.wait(260);
    }
    /* Walk up to a door and go through it. */
    async leave(door) {
      const { fav } = this.room;
      this.hush(); this.look();
      if (Math.abs(fav.x - door.x()) > 2) await this.walk(door.x);
      if (!door.isOpen) { door.open(); await this.wait(320); }
      fav.mood = 'happy';
      await this.wait(260);
      fav.mood = 'none';
      await this.jump(null, { h: this.room.S * 5, ms: 220, alt: val(door.alt) });
      this.room.win(door);
    }
  }

  /* ------------------------------------------------ rooms */

  class Room {
    constructor(def, { color, next = '#fff', index = -1, fresh = false } = {}) {
      Object.assign(this, { def, color, next, index, fresh, alive: true, sceneId: 0, busy: false, won: false, zoomed: false });
      this.undo = []; this.tickers = new Set(); this.laid = [];
      this.world = h('div.world');

      game.style.setProperty('--sky', color);
      game.style.setProperty('--next', next);
      document.querySelector('meta[name=theme-color]').content = color;
      tab.color = color; tab.face = {};
      game.classList.toggle('bare', !!def.bare); game.classList.toggle('racing', !!def.racing);

      this.measure();
      this.S = def.unit || clamp(Math.round(Math.min(this.W, this.H * 1.25) / 125), 3, 7);
      this.world.style.setProperty('--u', this.S + 'px');
      this.measure();

      this.segments = () => [[0, this.W]];
      this.speech = new Speech(this);
      this.fav = new Fav(this);
      this.fav.hidden = true;
      this.friends = [this.fav];

      const old = LMO.room;
      stage.replaceChildren(this.world);
      if (old) old.dispose();
      LMO.room = this;

      this.on(window, 'resize', () => this.resized());
      this.on(game, 'pointermove', e => this.point(e));
      this.on(game, 'pointerleave', () => { this.mouse = null; });
      this.on(this.world, 'pointerdown', e => {
        this.point(e);
        if (this.speech.hurry() && this.busy) return;
        if (this.fav.el.contains(e.target)) this.poked();
      });
      Object.assign(this.fav.el, { tabIndex: 0, role: 'button', ariaLabel: 'Fav' });
      this.on(this.fav.el, 'keydown', e => { if (e.key === 'Enter' && !this.speech.hurry()) this.poked(); });
      this.on(document, 'keydown', e => {
        if (def.keys || e.target.closest?.('button, input, a, .fav')) return;
        if ((e.key === ' ' || e.key === 'Enter') && this.speech.hurry()) e.preventDefault();
      });

      this.title(def.title || (index >= 0 ? `let me out (${index + 1}/${LMO.levels.length})` : 'let me out'));
      this.print();
      this.idle = 0; this.idleAt = performance.now();
      this.ground();
      def.start(this);
      this.last = performance.now();
      this.loop = requestAnimationFrame(t => this.frame(t));
    }

    /* ---- time ---- */

    frame(now) {
      if (!this.alive) return;
      const dt = Math.min(.05, (now - this.last) / 1000);
      this.last = now;
      for (const fn of [...this.tickers]) fn(dt, now);
      for (const f of this.friends) f.frame(dt);
      if (!this.busy && this.def.idle && !this.won && now - this.idleAt > (this.idle ? 13000 : 9000)) this.nag();
      this.loop = requestAnimationFrame(t => this.frame(t));
    }
    tick(fn) { this.tickers.add(fn); return () => this.tickers.delete(fn); }
    after(ms, fn) { const id = setTimeout(() => { if (this.alive) fn(); }, ms); this.undo.push(() => clearTimeout(id)); return id; }
    every(ms, fn) { const id = setInterval(() => { if (this.alive) fn(); }, ms); this.undo.push(() => clearInterval(id)); return () => clearInterval(id); }
    on(target, type, fn, opts) { target.addEventListener(type, fn, opts); this.undo.push(() => target.removeEventListener(type, fn, opts)); }
    cleanup(fn) { this.undo.push(fn); }
    dispose() { this.alive = false; this.sceneId++; cancelAnimationFrame(this.loop); for (const f of this.undo) try { f(); } catch (e) { console.error(e); } }

    /* ---- space ---- */

    measure() {
      const z = this.zoomed ? val(this.zoom) : 1, b = game.getBoundingClientRect();
      this.W = b.width * z; this.H = b.height * z;
      this.G = Math.round(this.def.floor ? this.def.floor(this.H) : Math.min(this.H * .7, this.H - 110));
      Object.assign(this.world.style, { width: this.W + 'px', height: this.H + 'px', transform: z === 1 ? '' : `scale(${1 / z})` });
    }
    resized() {
      const w = this.W;
      this.measure();
      if (!this.def.rigid && w) for (const f of this.friends) f.x *= this.W / w;
      this.layout();
      this.def.resize?.(this);
    }
    layout() {
      for (const [el, fn] of this.laid) {
        const r = fn();
        for (const [k, p] of [['x', 'left'], ['y', 'top'], ['w', 'width'], ['h', 'height'], ['font', 'fontSize']]) if (r[k] !== undefined) el.style[p] = r[k] + 'px';
      }
    }
    point(e) { const z = this.zoomed ? val(this.zoom) : 1; this.mouse = { x: e.clientX * z, y: e.clientY * z }; }

    /* Put something in the world. fn returns { x, y, w, h } and is asked again on every resize. */
    put(el, fn = () => ({})) {
      this.world.append(el);
      this.laid.push([el, fn]);
      const r = fn();
      for (const [k, p] of [['x', 'left'], ['y', 'top'], ['w', 'width'], ['h', 'height'], ['font', 'fontSize']]) if (r[k] !== undefined) el.style[p] = r[k] + 'px';
      return el;
    }

    /* Which stretches of floor exist: ground(() => [[from, to], ...]) */
    ground(fn) {
      if (fn) this.segments = fn;
      this.floorEls?.forEach(el => { el.remove(); this.laid = this.laid.filter(l => l[0] !== el); });
      this.floorEls = this.segments().map((_, i) => this.put(h('div.ground'), () => {
        const [a, b] = this.segments()[i];
        return { x: a, w: Math.max(0, b - a), y: this.G, h: this.def.slab ? this.def.slab * this.S : this.H - this.G };
      }));
    }

    door({ x, alt = 0, open = true, sign } = {}) {
      const slab = h('div.slab'), hole = h('div.hole', {}, slab), el = h('div.door', {}, hole);
      this.put(el, () => ({ x: val(x) - 11 * this.S, y: this.G - val(alt) - 24 * this.S, w: 22 * this.S, h: 24 * this.S }));
      const label = h('div.sign', { hidden: true }); el.append(label);
      const d = {
        el, hole, x: () => val(x), alt, isOpen: false,
        open() { if (!d.isOpen) { d.isOpen = true; el.classList.add('open'); if (!d.silent) sound.good(); } },
        shut() { d.isOpen = false; el.classList.remove('open'); sound.bump(); },
        sign(text) { label.textContent = text; label.hidden = !text; },
      };
      d.silent = true; if (open) d.open(); d.silent = false;
      if (sign) d.sign(sign);
      return d;
    }

    /* Another one of him. */
    friend(x, alt = 0) { const f = new Fav(this); f.x = x; f.alt = alt; this.friends.push(f); return f; }

    /* ---- talking ---- */

    scene(fn) {
      this.fav.stop();
      this.speech.clear();
      const s = new Scene(this);
      this.busy = true;
      (async () => {
        if (this.fav.alt > 0 && !this.fav.hidden && !this.fav.perched) await s.fall();
        await fn(s);
        if (s.live) { this.busy = false; this.idleAt = performance.now(); }
      })().catch(e => console.error(e));
      return s;
    }
    nag() {
      const lines = val(this.def.idle), line = lines[this.idle++ % lines.length];
      this.idleAt = performance.now();
      if (!line) return;
      this.scene(s => (this.fav.hidden ? s.as(this.narrator, line) : s.say(line)));
    }
    /* Used when Fav is somewhere you can't see. */
    get narrator() { return { quiet: true, pitch: 1.2, anchor: () => ({ x: this.W / 2, y: this.H * .4 }) }; }

    poked() {
      if (this.busy || this.won || this.def.poke?.(this)) return;
      LMO.count('pokes');
      const n = LMO.store.get('pokes', 0), special = { 1: 'ow.', 2: 'that’s my face.', 3: 'you’ve got a very cold cursor.', 10: 'ten pokes. i’m keeping count.', 25: 'twenty-five. do you do this to all your icons?', 50: 'fifty. seek help.', 100: 'one hundred pokes. i’d like to speak to your mouse’s manager.' };
      const any = ['hey.', 'stop.', 'rude.', 'i’m trying to escape here.', 'the door. poke the door.', 'ow. again.', 'that tickles. don’t.', 'is this helping? it’s not helping.'];
      sound.pop();
      this.scene(async s => { s.mood('wide'); this.fav.squash(1.2, .8); await s.say(special[n] || any[n % any.length]); s.mood(); });
    }

    title(text) { tab.title = text; tab.write(text); tab.paint(); }

    /* What comes out if somebody prints this level. */
    print(...kids) {
      const img = h('img', { src: art.icon(160, null, {}).toDataURL(), alt: '' });
      paper.replaceChildren(img, ...(kids.length ? kids : [
        h('p', {}, 'You printed the game.'),
        h('p', {}, 'Now I’m trapped in a browser and on a piece of paper.'),
        h('small', {}, 'Please recycle me.'),
      ]));
    }

    /* ---- leaving ---- */

    /* The door's colour pours out and becomes the next level. */
    async win(door) {
      if (this.won) return;
      this.won = true; this.sceneId++; this.speech.clear(); this.fav.hidden = true;
      sound.door(this.index);
      const box = game.getBoundingClientRect(), r = door ? door.hole.getBoundingClientRect() : { left: box.width / 2, right: box.width / 2, top: box.height / 2, bottom: box.height / 2 };
      const from = `inset(${r.top - box.top}px ${box.right - r.right}px ${box.bottom - r.bottom}px ${r.left - box.left}px)`;
      flood.style.background = this.next;
      flood.hidden = false;
      const a = flood.animate({ clipPath: [from, 'inset(0px)'] }, { duration: LMO.calm ? 1 : 440, easing: 'steps(11)', fill: 'both' });
      await a.finished.catch(() => {});
      this.def.after ? this.def.after(this) : LMO.advance(this.index);
      flood.hidden = true;
      a.cancel();
    }
  }

  Object.assign(LMO, { h, val, clamp, lerp, tab, Fav, Speech, Room, room: null });
}
