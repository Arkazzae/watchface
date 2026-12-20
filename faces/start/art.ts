import { at, c, curves, disc, line, poly, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { cycle, star } from '../shared/illustration.ts';
import {
  battery,
  hatch,
  heart,
  ink,
  marker,
  notebook,
  paper,
  scribble,
  tangerine,
  vermilion,
} from '../shared/notebook.ts';

function planet() {
  at(337, 79, 20, () => {
    disc(0, 0, 21, paper, ink, 2.4);
    const p = new Path2D();
    p.arc(0, 0, 18, 0, TAU);
    hatch(p, ink, 1, 5);
    c.beginPath();
    c.ellipse(0, 0, 41, 7, 0, 0, TAU);
    c.strokeStyle = paper;
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.stroke();
  });
}

function rocket(flame: number) {
  c.lineWidth = 2;
  c.lineJoin = 'round';
  curves('M-25 -14Q-39 -34 -64 -25L-41 -11M-25 14Q-40 34 -64 25L-41 11', ink, 2.5, vermilion);
  curves('M-37 -12Q-2 -30 51 0Q-1 29 -37 12Z', ink, 2.5, paper);
  curves('M24 -12L51 0L24 12Q30 0 24 -12Z', ink, 2.2, vermilion);
  curves('M-36 11L-42 9V-9L-36 -11Z', ink, 2, ink);
  curves('M-43 8Q-55 12 -69 8L-62 4L-80 2L-64 -1L-77 -7L-67 -6L-70 -11Q-54 -12 -43 -6Z', vermilion, 1.8, tangerine);
  poly([-43, -5, -43, 6, -74 - flame, 1], '#ffe557');
  disc(6, 0, 10, '#c4e0ea', ink, 2);
  disc(6, 0, 6, paper, ink, 1.5);
  curves('M-18 2L-52 3L-29 -4Z', ink, 1.7, vermilion);
  for (let i = 0; i < 6; i++) line(-31 + 4 * i, 9, -27 + 4 * i, 13, ink, 1);
}
export const art = {
  etch: etching(
    [
      '#838fa8',
      'M214 124 Q232 78 290 68 Q284 116 236 145 Z M220 111 L198 113 L181 135 L211 130 M254 137 L253 155 L229 168 L231 146 M267 97 A10 10 0 1 1 247 97 A10 10 0 1 1 267 97 M163 86 H179 M171 78 V94 M315 132 H331 M323 124 V140',
      2.6,
    ],
    ['#a6863b', 'M206 137 L181 158 M219 145 L202 163 M261 79 L281 98', 3],
  ),
  page() {
    notebook(true);
    planet();
    for (const [x, y] of [
      [109, 97],
      [156, 50],
      [286, 60],
      [200, 152],
      [253, 114],
      [74, 143],
    ] as const)
      star(x, y, 7, ink);
    marker(329, 144, 167, 40, '#ffec21');
    for (const y of [225, 280]) {
      disc(242, y + 5, 13, vermilion);
      disc(239, y, 13, '#ffe637', ink, 3);
    }
    for (const x of [193, 282]) line(x, 343, x + 1, 428, ink, 2);
    marker(339, 401, 106, 32, '#60efc8');
    line(214, 428, 264, 424, vermilion, 4);
    at(329, 363, -9, () => {
      curves('M-32 0L-10 -5L-2 -19L11 -11Q18 0 24 -11L30 -6L32 10L-27 12Q-39 11 -32 0Z', ink, 2.8, paper);
      curves('M-33 6L30 5M-13 -6L-6 0M-5 -9L2 -3M2 -11L9 -6M38 -8L52 -10M38 3L47 2', ink, 2);
    });
  },
  launch: cycle(32, (t) => {
    const a = t * TAU;
    at(202 + 10 * Math.sin(a), 94 - 6 * Math.sin(a), -34 + 4 * Math.cos(a), () => {
      for (let i = 0; i < 8; i++) {
        const u = (i / 8 + t * 2) % 1;
        disc(-69 - u * 68, -15 * u * u + 4 * Math.sin(u * 6), 3 + 8 * u, paper, ink, 1.7);
      }
      rocket(8 * Math.cos(4 * a));
    });
  }),
  battery: {
    frames: 6,
    draw(i: number) {
      battery(139, 364, i, '#69b64c');
    },
  },
  beat: cycle(18, (t) => heart(238, 365, 1 + 0.11 * Math.cos(t * TAU), vermilion)),
  dim() {
    for (const y of [225, 280]) disc(239, y, 8, '#a89b53');
  },
};
export const fonts = { time: scribble(true), dim: scribble(true, true) };
