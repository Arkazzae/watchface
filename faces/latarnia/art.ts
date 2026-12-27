import { at, c, disc, grad, line, poly, rng, TAU } from '@watchface/render/paint';
import { ambientColon, ambientDigits } from '../shared/ambient.ts';
import { colon, cycle, figures, glow, painting, star } from '../shared/illustration.ts';

const print = await painting('latarnia');
const sand = '#ffe4b2';
export const art = {
  coast() {
    print();
    colon(234, 118, 9, 20, sand);
  },
  // A fan of engraved rays sweeps the water. Its projection narrows near each turn.
  beam: cycle(40, (t) => {
    const a = TAU * t;
    const d = 0.5 - 0.5 * Math.cos(a);
    const length = 337 - 115 * d;
    const size = 38 - 21 * d;
    at(397, 165, -14 - 14 * d, () => {
      const gold = grad(0, 0, -length, 0, '#ffec9b', '#ffc349a3', '#fcaf3300');
      c.globalAlpha = 0.95 - 0.45 * d;
      poly([0, -3, -length, -size, -length, size, 0, 4], gold);
      const random = rng(14);
      for (let i = 0; i < 32; i++) line(0, 0, -length, (random() * 2 - 1) * size, gold, random() * 1.32);
    });
    glow(406, 161, 22 + 10 * Math.cos(a), '#ffd55aeb');
    disc(406, 161, 5, '#fff8dd');
  }),
  shimmer: cycle(28, (t) => {
    const rand = rng(11);
    for (let i = 0; i < 28; i++) {
      const a = rand() * TAU + TAU * t;
      const x = 184 + 71 * rand(),
        y = 304 + 67 * rand();
      c.globalAlpha = 0.38 + 0.36 * Math.sin(a);
      line(x + 6 * Math.cos(a), y, x + 19, y, '#ffe093', 1.8);
    }
  }),
  north: cycle(24, (t) => {
    for (const [i, x] of [162, 240, 303].entries()) {
      const r = 4 + 3 * Math.sin(TAU * (t + i * 0.38));
      star(x, i === 0 ? 36 : i === 1 ? 43 : 26, r, sand);
    }
  }),
  ambient: ambientColon('#d5964d', 19, 13),
};
export const fonts = { time: figures(63, 105, sand, 'print'), dim: ambientDigits('serif', 55, 96, '#dbc9a6') };
