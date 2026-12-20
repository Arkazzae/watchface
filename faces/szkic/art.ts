import { at, box, c, curves, disc, line, poly, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { cycle } from '../shared/illustration.ts';
import { hatch, heart, ink, marker, notebook, paper, scribble, tangerine } from '../shared/notebook.ts';

export const art = {
  etch: etching(
    [
      '#7789b8',
      'M227 346 L319 313 L297 378 L267 356 L249 370 L251 352 L310 319 M251 352 L227 346 M267 356 L311 319 M212 353 Q203 365 187 371 M181 374 C159 387 145 360 163 352 C184 342 185 383 159 386 M150 388 L132 386',
      2.8,
    ],
    ['#be773b', 'M310 301 L312 290 M331 308 L344 299 M334 325 L344 326'],
  ),
  page() {
    notebook(false);
    marker(320, 108, 160, 40, '#9bff24');
    marker(219, 318, 117, 34, '#a0ff2c');
    for (const y of [202, 245]) {
      box(209, y - 12, 24, 24, 2, tangerine, ink, 2.4);
      for (let i = 0; i < 3; i++) line(214 + 5 * i, y + 9, 221 + 4 * i, y - 9, '#b6510c', 1);
    }
    line(403, 219, 447, 214, tangerine, 2.7);
    line(411, 225, 444, 220, tangerine, 1.7);
    heart(350, 319, 0.82, ink);
    box(150, 354, 168, 18, 9, paper, ink, 2.3);
    disc(174, 414, 39, paper, ink, 1.9);
    box(162, 393, 21, 11, 1, paper, ink, 1.9);
    box(184, 396, 3, 5, 1, ink);
    box(164, 395, 14, 7, 1, ink);
    c.setLineDash([4, 6]);
    curves('M222 438C266 459 290 383 258 396C227 410 269 465 340 402', ink, 2.2);
    c.setLineDash([]);
  },
  sky: cycle(32, (t) => {
    at(167, 103, t * 30, () => {
      for (let j = 0; j < 12; j++) {
        c.rotate(TAU / 12);
        line(0, 41, 0, 59, ink, 2.6);
      }
    });
    const sun = new Path2D();
    sun.arc(167, 103, 34, 0, TAU);
    hatch(sun, tangerine, 2.4);
    disc(167, 103, 35, null, ink, 2.5);
    at(12 * Math.cos(t * TAU), 0, 0, () => {
      curves(
        'M93 146C78 145 79 122 95 122Q101 103 119 111C129 83 165 91 166 112C182 100 195 113 193 124C210 121 213 144 199 146Z',
        ink,
        3,
        paper,
      );
      for (let i = 91; i < 191; i += 9) line(i, 144, i + 8, 137, ink, 1.3);
    });
  }),
  run: cycle(16, (t) => {
    const k = Math.cos(t * TAU);
    at(123, 327 - 3 * Math.abs(k), 0, () => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      disc(9, -23, 6, ink);
      line(6, -12, -4, 4, ink, 5);
      for (const s of [-1, 1]) {
        const p = s * k;
        const x = -5 + 12 * p;
        line(-4, 4, x, 13 + 2 * p, ink, 3.8);
        line(x, 13 + 2 * p, x - 8 + 9 * p, 21 + 9 * p, ink, 3.5);
        line(5, -11, 5 - 13 * p, -6, ink, 3.3);
        line(5 - 13 * p, -6, 11 - 12 * p, -7 + 8 * p, ink, 3);
      }
      for (let j = 0; j < 3; j++) line(-38 + j * 4, j * 8 - 12, -19, j * 8 - 12, ink, 1.7);
    });
  }),
  goal: {
    frames: 21,
    draw(i: number) {
      if (!i) return;
      const w = Math.min(162, 8.1 * i);
      box(153, 357, w, 12, 6, tangerine);
      c.clip();
      for (let x = 149; x < 315; x += 6) line(x, 370, x + 9, 357, '#ffe7a4', 1.8);
    },
  },
  flight: cycle(36, (t) => {
    const k = TAU * t;
    at(337 + 22 * Math.cos(k), 394 - 12 * Math.cos(k), -29 + 12 * Math.sin(k), () => {
      poly([-24, -14, 33, 0, -24, 14, -14, 0], paper, ink, 2.7);
      poly([-14, 0, 33, 0, -9, 4, -21, 16], '#a0bdd7', ink, 2.3);
      line(-21, 16, -14, 0, ink, 1.6);
    });
  }),
  dim() {
    disc(221, 202, 5, '#ca8d51');
    disc(221, 245, 5, '#ca8d51');
  },
};
export const fonts = { time: scribble(false), dim: scribble(false, true) };
