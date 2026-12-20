import { at, c, disc, line, rng, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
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
  etch: etching(
    [
      '#7390a5',
      'M69 345 Q113 334 171 356 Q244 391 322 357 Q365 337 419 349 M129 383 Q202 364 266 396 M165 354 V296 L230 242 L302 297 V361 M151 302 L230 232 L315 301 M262 255 V236 H279 V269 M193 364 V311 H224 V370 M311 337 H354 L337 306 H348 L332 280 H342 L323 239 L306 276 M116 345 V330 H98 L110 307 H102 L120 264 L138 307 H130 L146 330 H126 V345',
      2.4,
    ],
    [
      '#b68853',
      'M246 305 H279 V335 H246 Z M262 305 V335 M246 320 H279 M270 225 Q286 212 265 204 Q254 198 263 186',
      2.6,
    ],
    ['#647a90', 'M144 228 H160 M152 220 V236 M353 228 H365 M359 222 V234 M186 211 H192 M324 382 H361'],
  ),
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
  dim() {
    colon(240, 153, 6, 19, '#719dbd');
  },
};
export const fonts = { time: figures(74, 95, '#f4fcff'), dim: figures(74, 95, '#a2b3c1', 'outline') };
