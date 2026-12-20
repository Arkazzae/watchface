import { c, grad, line, TAU } from '@watchface/render/paint';
import { colon, cycle, figures, glow, painting } from '../shared/illustration.ts';
import { affection, blink } from '../shared/pets.ts';

const scene = await painting('szop');
export const art = {
  stall() {
    scene();
    colon(240, 112, 10, 19, '#fff4d2');
  },
  blink: blink(
    [
      [196, 269, 17, 21, 28],
      [273, 288, 19, 21, 4],
    ],
    '#4d3424',
    '#291811',
  ),
  lantern: cycle(20, (t) => {
    glow(52, 190, 43 + 5 * Math.sin(t * TAU), '#ffb72b90');
  }),
  night: cycle(20, (t) => {
    glow(441, 205, 44 - 6 * Math.sin(t * TAU), '#ffb72b90');
  }),
  // Meniscus, shadows and ripples travel upwards along each noodle from the bowl.
  noodles: cycle(24, (t) => {
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const phase = t * TAU + i;
      const x = 211 + 5 * i;
      c.beginPath();
      c.moveTo(x, 398);
      for (let y = 398; y >= 318; y -= 2) {
        const k = (398 - y) / 80;
        const u = (1 - k) * x + k * (216 + 3 * i) + 3 * Math.sin(phase + 9 * k) * Math.sin(Math.PI * k);
        c.lineTo(u, y);
      }
      c.lineWidth = 4.2;
      c.strokeStyle = '#c56415';
      c.stroke();
      c.lineWidth = 2.7;
      c.strokeStyle = grad(0, 318, 0, 398, '#f89816', '#fff283', '#ffb82a');
      c.stroke();
      const p = (t * 2 + i / 5) % 1;
      line(x + 1, 388 - 57 * p, x + 1, 385 - 57 * p, '#fff09cad', 1.3);
    }
  }),
  steam: cycle(32, (t) => {
    for (let i = 0; i < 2; i++) {
      const u = (t + i / 2) % 1;
      const y = 390 - 76 * u,
        x = 278 + 18 * i + 10 * Math.sin(5 * u + i);
      c.globalAlpha = 0.65 * Math.sin(Math.PI * u);
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 18, y - 12, x - 24, y - 18, x + 2, y - 36);
      c.strokeStyle = grad(x, y, x, y - 36, '#fff1c600', '#fff2c3dd', '#fff1c600');
      c.lineWidth = 4 + 3 * u;
      c.stroke();
    }
  }),
  love: affection(233, 201, 84),
  dim() {
    colon(240, 112, 6, 19, '#92886d');
  },
};
export const fonts = { time: figures(71, 94, '#fff4d2'), dim: figures(71, 94, '#afa790', 'outline') };
