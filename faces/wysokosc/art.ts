import type { FaceArt } from '@watchface/render';
import {
  axis,
  box,
  c,
  clearShadow,
  curves,
  disc,
  grad,
  label,
  line,
  poly,
  radial,
  shine,
  tech,
} from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { battery, clamp, feet, figures, forecast, heart, type Point } from '../shared/teren.ts';
import { mountains, ridgeLine } from '../shared/teren-mountains.ts';

const orange = '#ff990e';
const knots: Point[] = [
  [-10, 397],
  [35, 399],
  [61, 384],
  [95, 369],
  [117, 363],
  [149, 345],
  [171, 354],
  [191, 362],
  [216, 351],
  [245, 334],
  [258, 339],
  [272, 325],
  [291, 336],
  [305, 341],
  [327, 325],
  [344, 318],
  [364, 301],
  [381, 295],
  [399, 306],
  [426, 326],
  [453, 320],
  [490, 339],
];
const ridge = ridgeLine(knots, 753);

function face() {
  mountains(knots, 753, 116, -0.68, 'fire');
  box(0, 346, 480, 134, 0, grad(0, 346, 0, 421, '#00000000', '#0006', '#000'));
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    axis(i * 6, () => line(0, -232, 0, major ? -218 : -224, major ? orange : '#fff', major ? 5 : 2.6));
    if (major) {
      const x = 240 + 199 * Math.sin(a),
        y = 240 - 199 * Math.cos(a);
      label(String(i || 60).padStart(2, '0'), x, y, 18, '#fff', 700, tech);
    }
  }
  poly([230, 69, 240, 54, 250, 69, 240, 64], orange);
  line(288, 121, 288, 295, '#fff', 1.8);
  battery(329, 132, orange);
  heart(324, 211, '#ff7607', 1.15);
  curves('M305 210H319L323 204L327 217L331 210H343', '#090705', 2.4);
  feet(193, 398, orange);
}

// Grazing light over the crest, aligned with the same seeded terrain as the still.
function sunrise(frame: number) {
  const u = frame / 82;
  const x = 73 + 348 * u,
    y = ridge(x);
  c.globalAlpha = clamp(7 * Math.min(u, 1 - u));
  c.beginPath();
  for (let i = x - 88; i <= x + 8; i += 0.75) c.lineTo(i, ridge(i));
  c.strokeStyle = grad(x - 88, y, x + 8, y, '#ff820000', '#ffad31', '#fff9d6');
  c.lineWidth = 2.1;
  c.stroke();
  const r = 18 + 13 * Math.sin(Math.PI * u) ** 4;
  disc(x, y, r, radial(x, y, r, '#fff', '#ff9d2199', '#ff330000'));
  shine('#fff1aa', 6);
  curves(`M${x - 13} ${y}h26M${x} ${y - 8}v16`, '#fffeef', 1.5);
  disc(x, y, 3, '#fff');
  clearShadow();
}

export const { art, fonts }: FaceArt = {
  art: {
    etch: etching(
      ['#a86238', 'M380 293 V244 L414 253 L380 265 M355 316 L361 316 M340 328 L345 329 M323 341 H328', 2.6],
      ['#727984', 'M309 344 A5 5 0 1 1 299 344 A5 5 0 1 1 309 344'],
    ),
    face,
    sunrise: { frames: 82, draw: sunrise },
    sky: { frames: 16, draw: (i) => forecast(i, 322, 269, orange) },
    ambient() {
      c.beginPath();
      for (let x = 28; x < 458; x++) c.lineTo(x, ridge(x));
      c.lineWidth = 2;
      c.strokeStyle = '#c45d24';
      c.stroke();
      for (let i = 0; i < 12; i++) axis(i * 30, () => line(0, -231, 0, -222, '#af5a1a', 2.8));
    },
  },
  fonts: { time: figures(88, 93, 'block'), dim: figures(88, 93, 'block', '#c7d0df', true) },
};
