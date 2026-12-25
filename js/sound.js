'use strict';

/* Little square-wave noises. No audio files, so nothing breaks when the Wi-Fi goes. */
LMO.sound = (() => {
  let ctx = null, out = null;
  const s = { on: LMO.store.get('sound', true) };

  s.wake = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = s.on ? 1 : 0;
      out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  };

  s.toggle = () => {
    s.on = !s.on;
    LMO.store.set('sound', s.on);
    if (out) out.gain.value = s.on ? 1 : 0;
    return s.on;
  };

  const tone = (freq, dur, { to = freq, vol = .05, type = 'square', at = 0 } = {}) => {
    if (!ctx || !s.on || ctx.state !== 'running') return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    v.gain.setValueAtTime(vol, t);
    v.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(v).connect(out);
    o.start(t);
    o.stop(t + dur + .02);
  };

  const hiss = (dur, vol = .12, at = 0) => {
    if (!ctx || !s.on || ctx.state !== 'running') return;
    const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0, hold = 0; i < n; i++) { if (i % 9 === 0) hold = Math.random() * 2 - 1; d[i] = hold * (1 - i / n) ** 2; }
    const src = ctx.createBufferSource(), v = ctx.createGain();
    src.buffer = buf; v.gain.value = vol;
    src.connect(v).connect(out);
    src.start(ctx.currentTime + at);
  };

  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33];
  const note = i => 262 * 2 ** (scale[Math.max(0, Math.min(i, scale.length - 1))] / 12);

  Object.assign(s, {
    tone, hiss,
    talk: (pitch = 1) => tone((400 + Math.random() * 110) * pitch, .05, { vol: .028 }),
    step: () => tone(170, .03, { vol: .02, type: 'triangle' }),
    jump: () => tone(260, .16, { to: 620, vol: .045 }),
    land: () => { tone(130, .09, { to: 60, vol: .1, type: 'triangle' }); hiss(.05, .05); },
    bump: () => tone(120, .12, { to: 70, vol: .08 }),
    bad: () => { tone(190, .14, { vol: .05 }); tone(140, .22, { vol: .05, at: .13 }); },
    good: () => { tone(660, .08, { vol: .04 }); tone(990, .14, { vol: .04, at: .08 }); },
    click: () => tone(900, .03, { vol: .03 }),
    pop: () => tone(300, .1, { to: 1100, vol: .05 }),
    snip: () => { hiss(.04, .16); hiss(.05, .16, .09); },
    fall: () => tone(900, .8, { to: 90, vol: .04 }),
    boom: () => { hiss(.5, .4); tone(90, .5, { to: 30, vol: .2, type: 'triangle' }); },
    /* Each door is one step further up the same scale, so the game slowly plays a tune. */
    door: i => [0, 1, 2, 4].forEach((n, k) => tone(note(Math.max(0, i) % 11 + n), .13, { vol: .045, at: k * .075 })),
  });
  return s;
})();
