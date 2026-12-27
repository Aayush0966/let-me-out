'use strict';

/* Prove you're not a robot. Pick out the right Favs. */
{
  const moods = { shut: 'asleep', happy: 'happy', dead: 'dizzy', wide: 'shocked' };
  const hats = ['in a propeller hat', 'in a top hat', 'with ears', 'in a party hat'];

  LMO.race.room({
    id: 'captcha', name: 'the captcha', color: '#5BE3A6', how: 'pick everyone who matches. prove you’re not a robot.',

    deal(t) {
      const { h, art, sound, race } = LMO, crowd = 12, faces = Object.keys(moods);
      const everyone = Array.from({ length: crowd }, () => ({ mood: t.pick(faces), hat: t.int(0, 3) }));
      // Mood, hat, not-mood, then both at once.
      const rule = () => {
        const mood = t.pick(faces), hat = t.int(0, 3);
        return [
          { says: 'everyone who’s ' + moods[mood], fits: f => f.mood === mood },
          { says: 'everyone ' + hats[hat], fits: f => f.hat === hat },
          { says: `everyone who is NOT ${moods[mood]}`, fits: f => f.mood !== mood },
          { says: `everyone ${moods[mood]} ${hats[hat]}`, fits: f => f.mood === mood && f.hat === hat, plant: { mood, hat } },
        ][t.step];
      };
      const real = rule(); let fake = rule(); while (fake.says === real.says) fake = rule();
      for (let i = 0; i < 3; i++) if (real.plant) everyone[i] = { ...real.plant };
      if (!everyone.some(real.fits)) { const f = everyone[0]; t.step === 1 ? (f.hat = [0, 1, 2, 3].find(n => real.fits({ hat: n }))) : (f.mood = faces.find(m => real.fits({ mood: m }))); }
      const card = r => [h('small', {}, 'pick'), h('em', {}, r.says)];
      t.clue(card(real), card(fake));

      let left = everyone.filter(real.fits).length;
      const grid = h('div.wall.faces'); grid.style.setProperty('--n', t.slim ? 4 : 6);
      for (const f of t.shuffle(everyone)) {
        const c = art.canvas(16, 23), x = c.getContext('2d'), body = art.canvas(16, 16), hat = art.hat(f.hat, race.colors[f.hat]);
        art.fav(body.getContext('2d'), { eyes: f.mood }); x.drawImage(body, 0, 7); x.drawImage(hat, 0, 9 - hat.height);
        const b = h('button', { type: 'button', ariaLabel: `Fav, ${moods[f.mood]}, ${hats[f.hat]}` }, c);
        b.addEventListener('click', () => {
          if (!real.fits(f)) return t.wrong('that is something a robot would do.');
          b.disabled = true; sound.pop();
          if (!--left) t.right();
        });
        grid.append(b);
      }
      t.work.append(grid);
    },
  });
}
