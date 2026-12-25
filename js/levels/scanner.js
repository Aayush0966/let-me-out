'use strict';

/* Trick: save him as a file, then drag the file back in on the other side. */
{
  const MARK = 'LETMEOUT'; // hidden after the end of the PNG, so he is recognised whatever you rename him

  LMO.level({
    id: 'scanner', name: 'the scanner',
    hints: [
      'No icons past the scanner. But nobody said anything about files.',
      'Click Fav to save him to your Downloads folder. Then drag that file back into the dashed box (or click the box and pick it).',
    ],

    start(g) {
      const { h, art, sound } = LMO, fav = g.fav;
      let state = 'here';
      this.idle = () => (state === 'here'
        ? ['save me. no, really. save me. as a file.', 'click me. i’ve got a plan.', 'nobody ever checks the downloads folder. nobody.']
        : ['(there are nine copies of the same invoice in here.)', '(drag me out. i’m the good-looking file.)', '(something called “final_FINAL_v3” is staring at me.)']);

      const gate = () => g.W * .46, slim = g.W < 620;
      const beam = h('div.ink');
      for (const side of [-1, 1]) g.put(h('div.ink'), () => ({ x: gate() + side * 11 * g.S - 1.5 * g.S, y: g.G - 30 * g.S, w: 3 * g.S, h: 30 * g.S }));
      g.put(h('div.ink'), () => ({ x: gate() - 12.5 * g.S, y: g.G - 32 * g.S, w: 25 * g.S, h: 4 * g.S }));
      g.put(beam, () => ({ x: gate() - 10 * g.S, w: 20 * g.S, h: g.S }));
      g.put(h('div.note', {}, 'no icons past this point'), () => ({ x: gate() - 24 * g.S, w: 48 * g.S, y: g.G - 32 * g.S - 40 }));
      let t = 0; g.tick(dt => { t += dt; beam.style.top = g.G - (15 + Math.round(Math.sin(t * 3) * 11)) * g.S + 'px'; });
      const machine = { pitch: .5, anchor: () => ({ x: gate(), y: g.G - 32 * g.S - 44 }) };

      const door = g.door({ x: () => g.W * .89 });
      const file = h('input', { type: 'file', accept: 'image/png,.png', ariaLabel: 'Lost property: choose a file' });
      const tray = g.put(h('label.tray', {}, h('span', {}, 'lost property'), file), () => { const w = (slim ? 17 : 24) * g.S; return { x: g.W * .7 - w / 2, y: g.G - 17 * g.S, w, h: 17 * g.S }; });

      /* Fav.png: a real picture of him, with a note tucked in the back. */
      let blob = null;
      art.icon(256, g.color, {}).toBlob(b => { blob = new Blob([b, MARK], { type: 'image/png' }); }, 'image/png');

      this.poke = () => {
        if (state !== 'here' || !blob) return false;
        state = 'saving';
        const url = URL.createObjectURL(blob), a = h('a', { href: url, download: 'fav.png' });
        document.body.append(a); a.click(); a.remove();
        g.after(4000, () => URL.revokeObjectURL(url));
        g.scene(async s => {
          s.mood('wide');
          await s.say('wheeeee');
          sound.fall();
          fav.perched = true;
          await s.tween({ size: .15, alt: -20 * g.S }, 500);
          fav.hidden = true; fav.size = 1; fav.alt = 0; fav.perched = false;
          s.mood();
          state = 'saved';
          g.title('(in your downloads)'); LMO.tab.face = null; LMO.tab.paint(null);
          tray.classList.add('pulse');
          await s.as(machine, 'SCANNING.', 'NO ICONS HERE. CARRY ON.');
          await s.as(g.narrator, '(it worked! i’m in your downloads folder!)', '(now drag me into that box.)');
          tray.classList.remove('pulse');
        });
        return true;
      };

      const receive = async f => {
        if (!f || g.won || state === 'back') return;
        const tail = await f.slice(-MARK.length).text().catch(() => '');
        const base = f.name.replace(/\.\w+$/, ''), speaker = fav.hidden ? { ...g.narrator, pitch: 1.2 } : fav;
        const tell = (...l) => g.scene(s => (fav.hidden ? s.as(speaker, ...l) : s.say(...l)));
        if (tail !== MARK) { sound.bad(); return tell(`${fav.hidden ? '(' : ''}that’s “${base.slice(0, 28)}”. i’m better looking than that.${fav.hidden ? ')' : ''}`); }
        state = 'back';
        fav.hidden = false; fav.x = g.W * .7; fav.alt = 0; fav.size = 1;
        tray.style.visibility = 'hidden';
        LMO.tab.face = {}; g.title('let me out');
        sound.pop();
        const copy = base.match(/\((\d+)\)$/);
        g.scene(async s => {
          await s.jump(); s.mood('wide');
          await s.say('i’m a PNG!'); s.mood();
          if (copy) await s.say(`“fav (${copy[1]})”? what happened to the other ${copy[1] === '1' ? 'one' : copy[1]}?`);
          else if (!/fav/i.test(base)) await s.say(`you renamed me “${base.slice(0, 24)}”?`, 'i like it, actually.');
          else await s.say('transparent? no. brave? yes.');
          await s.leave(door);
        });
      };
      g.on(file, 'change', () => { receive(file.files[0]); file.value = ''; });
      g.on(window, 'dragover', () => tray.classList.add('hot'));
      g.on(window, 'dragleave', () => tray.classList.remove('hot'));
      g.on(window, 'drop', e => { tray.classList.remove('hot'); receive(e.dataTransfer?.files[0]); });

      g.scene(async s => {
        await s.drop(() => g.W * .14);
        await s.walk(() => gate() - 22 * g.S);
        await s.as(machine, 'BEEP. ICON DETECTED.');
        await s.say('icon? where? i don’t see any icon.');
        await s.as(machine, 'BEEP.');
        await s.walk(() => g.W * .17);
        await s.say('ok. i need to hide somewhere nobody ever looks.', '…have you got a downloads folder?');
      });
    },
  });
}
