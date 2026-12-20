import type { BitmapFontArt } from '@watchface/render';
import { at, c, curves, disc, ff, line, poly, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { cycle, figures, painting, star } from '../shared/illustration.ts';

const page = await painting('cios');
const black = '#17151a';
const red = '#e43225';
const yellow = '#ffdc1d';
const type: BitmapFontArt = {
  cell: [126, 154],
  chars: '0123456789',
  draw(ch) {
    c.save();
    c.font = `900 150px ${ff}`;
    const m = c.measureText(ch);
    c.translate(60, 73);
    c.transform(1, -0.055, -0.23, 1, 0, 0);
    c.scale(
      (ch === '1' ? 49 : 58) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
      123 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    );
    c.translate(
      (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    );
    c.lineJoin = 'round';
    for (const [x, y, col] of [
      [15, 9, red],
      [0, 0, yellow],
    ] as const) {
      c.strokeStyle = black;
      c.lineWidth = 21;
      c.strokeText(ch, x, y);
      c.fillStyle = col;
      c.strokeStyle = col;
      c.lineWidth = 8;
      c.strokeText(ch, x, y);
      c.fillText(ch, x, y);
    }
    c.restore();
  },
};
export const art = {
  etch: etching(
    [
      '#a0853d',
      'M195 154 L231 78 L275 78 L244 120 H278 L210 182 L227 145 H200 M155 89 L185 111 M292 151 L326 170 M144 146 L174 140 M287 108 L325 81',
      3,
    ],
    ['#8b4e35', 'M176 76 L192 93 M293 128 L349 124 M154 168 L184 157 M211 90 L203 110', 2.6],
  ),
  cover() {
    page();
    for (const y of [236, 283]) {
      const x = 241 - (y - 260) * 0.23;
      disc(x + 5, y + 7, 13, red, black, 4);
      disc(x, y, 13, yellow, black, 4);
    }
    poly([129, 387, 361, 387, 352, 442, 119, 442], '#ffedca', black, 5);
    line(242, 394, 236, 434, black, 2.7);
    curves('M263 397L278 397L268 411L278 411L257 432L263 416L253 416Z', null, 0, black);
  },
  heart: cycle(16, (t) => {
    at(158, 418, -6, () => {
      const k = 1 + 0.13 * Math.cos(TAU * t) * Math.cos(TAU * t * 2);
      c.scale(k, k);
      curves('M0 12L-14 -1C-20 -13 -6 -20 0 -11C5 -20 19 -13 14 -1Z', null, 0, red);
    });
  }),
  // Alternate short and long lines of action around the impact point.
  impact: cycle(18, (t) => {
    for (let i = 0; i < 13; i++) {
      const a = -163 + 13 * i;
      const u = (t + (i % 3) * 0.07) % 1;
      at(236, 120, a, () => {
        const r = 86 + 74 * u;
        c.globalAlpha = Math.sin(Math.PI * u);
        poly([r - 21, 0, r + 8, -4, r + 12, 1], i % 2 ? '#fff5b4' : yellow, black, 2);
      });
    }
  }),
  flash: cycle(17, (t) => {
    for (const [i, x] of [74, 183, 254, 334, 413].entries()) {
      const k = (i * 0.35 + t) % 1;
      star(x, 135 + 36 * Math.sin(i * 1.7) - k * 20, 13 * Math.sin(k * Math.PI), '#ffffff');
    }
  }),
  dim() {
    disc(245, 236, 7, '#ad8928');
    disc(236, 283, 7, '#ad8928');
  },
};
export const fonts = { time: type, dim: figures(83, 126, '#b7a256', 'outline') };
