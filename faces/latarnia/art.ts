import { at, c, disc, grad, line, poly, rng, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { colon, cycle, figures, glow, painting, star } from '../shared/illustration.ts';

const print = await painting('latarnia');
const sand = '#ffe4b2';
export const art = {
  etch: etching(
    [
      '#928565',
      'M205 361 L220 263 H260 L275 362 M207 261 H273 V253 H207 Z M220 251 V225 L240 210 L260 225 V251 M221 226 H259 M240 210 V200 M216 289 L264 279 M211 321 L268 309 M233 357 V344 Q240 331 247 344 V358 M121 376 L165 358 L195 364 L222 355 L265 362 L284 355 L330 376',
      2.4,
    ],
    ['#b28743', 'M239 235 V243 M271 232 L382 209 M271 242 L406 269 M208 238 L122 232', 3],
    [
      '#547f8c',
      'M90 364 Q104 368 118 360 T146 360 M313 348 H387 L371 360 H334 Z M351 338 V289 L379 338 Z M345 338 H327 L345 309 Z M150 388 H276 M287 388 H332 M221 402 H298',
    ],
  ),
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
  dim() {
    colon(234, 118, 6, 20, '#a7936d');
  },
};
export const fonts = { time: figures(63, 105, sand, 'print'), dim: figures(63, 105, '#b3a68a', 'outline') };
