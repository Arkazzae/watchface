import { at, box, c, curves, disc, grad } from '@watchface/render/paint';
import { colon, cycle, figures, painting } from '../shared/illustration.ts';
import { affection, blink, lights } from '../shared/pets.ts';

const scene = await painting('panda');
export const art = {
  portrait() {
    scene();
    box(186, 65, 108, 32, 16, '#052629bb');
    colon(240, 341, 10, 17, '#ffdc4f');
  },
  blink: blink(
    [
      [209, 190, 17, 17, -16],
      [295, 169, 17, 17, -11],
    ],
    '#a74119',
    '#542517',
  ),
  fireflies: lights(
    [
      [135, 158],
      [358, 112],
      [368, 218],
      [125, 209],
    ],
    '#fff9a7',
  ),
  // A little moth settles above the tail; the two wings close on alternate strokes.
  moth: cycle(40, (t) => {
    const a = 2 * Math.PI * t;
    at(240 + 77 * Math.sin(a), 419 + 10 * Math.sin(2 * a), -18 * Math.cos(a), () => {
      const stretch = 0.27 + 0.73 * Math.abs(Math.cos(a * 4));
      for (const side of [-1, 1])
        at(0, 0, 0, () => {
          c.scale(side * stretch, 1);
          curves(
            'M0 1 Q-10 -25 -19 -15 Q-22 -8 -12 0 Q-16 8 -8 8 Q-2 8 0 1Z',
            '#43200e',
            1.5,
            grad(0, -18, 0, 8, '#ffef9f', '#ffb43d'),
          );
          disc(-13, -10, 2.4, '#a54525');
        });
      box(-1.6, -7, 3.2, 15, 2, '#462119');
    });
  }),
  love: affection(248, 168, 108),
  dots() {
    colon(240, 341, 6, 16, '#805d21');
  },
};
export const fonts = { time: figures(83, 95, '#ffdc4f'), dim: figures(83, 95, '#b3a27c', 'outline') };
