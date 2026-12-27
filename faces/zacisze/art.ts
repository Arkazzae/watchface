import { at, c, disc, line, rng, TAU } from '@watchface/render/paint';
import { ambientColon, ambientDigits } from '../shared/ambient.ts';
import { colon, cycle, figures, glow, painting } from '../shared/illustration.ts';

const hills = await painting('zacisze');
// Two narrow banks keep the frame rectangles out of the clear sky behind the time.
function bank(x: number, width: number, seed: number) {
  return cycle(38, (t) => {
    const rand = rng(seed);
    for (let n = 0; n < 28; n++) {
      const p = (rand() + t * (n % 3 === 0 ? 2 : 1)) % 1;
      const x0 = x + width * rand(),
        y0 = 202 + 106 * rand();
      c.globalAlpha = 0.87 * Math.sin(p * Math.PI);
      disc(x0 + 9 * Math.sin(p * 4 + n), y0 + 95 * p, 1 + 1.6 * rand(), '#f9fcff');
    }
  });
}
export const art = {
  hills() {
    hills();
    colon(240, 153, 11, 19, '#f4fcff');
  },
  snowLeft: bank(27, 128, 45),
  snowRight: bank(319, 132, 81),
  hearth: cycle(24, (t) => {
    glow(234, 364, 27 + 7 * Math.cos(t * TAU), '#ffc142c4');
    glow(259, 360, 16 - 5 * Math.cos(t * TAU), '#ff9b37a0');
  }),
  crystal: cycle(30, (t) => {
    at(205, 83, 60 * t, () => {
      c.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        c.rotate(TAU / 6);
        for (const s of [-1, 1]) line(9, 0, 14, 5 * s, '#edffff', 2.8);
        line(0, 0, 17, 0, '#edffff', 3);
      }
    });
  }),
  ambient: ambientColon('#85b9d8', 17, 12),
};
export const fonts = { time: figures(74, 95, '#f4fcff'), dim: ambientDigits('soft', 58, 84, '#bed2df', 0, 14) };
