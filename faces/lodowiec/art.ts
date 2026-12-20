import type { FaceArt } from '@watchface/render';
import { arc, c, clearShadow, dial, grad, line, radial, rng, shine, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { alpha, clamp, figures, forecast, type Point } from '../shared/teren.ts';
import { mountains, ridgeLine } from '../shared/teren-mountains.ts';
import { plume, skier } from '../shared/teren-skier.ts';

const peaks: Point[] = [
  [-15, 281],
  [19, 265],
  [48, 236],
  [58, 244],
  [87, 249],
  [119, 282],
  [138, 275],
  [164, 305],
  [218, 311],
  [261, 311],
  [300, 300],
  [320, 280],
  [337, 260],
  [376, 250],
  [407, 221],
  [416, 231],
  [431, 232],
  [457, 251],
  [488, 283],
];
const foot: Point[] = [
  [-16, 317],
  [49, 290],
  [104, 266],
  [131, 270],
  [191, 316],
  [260, 318],
  [327, 275],
  [359, 267],
  [400, 295],
  [470, 311],
  [512, 338],
];
const moraine: Point[] = [
  [-20, 360],
  [67, 369],
  [118, 347],
  [156, 338],
  [206, 314],
  [219, 316],
  [245, 306],
  [265, 314],
  [287, 310],
  [326, 331],
  [421, 353],
  [490, 375],
];
const navy = '#052659';

function glacier() {
  dial(240, grad(0, 0, 0, 304, '#a5d7ff', '#d1edff', '#f9fdff'));
  const r = rng(6894);
  for (let i = 0; i < 48; i++) {
    c.beginPath();
    c.ellipse(240 + r() * 500 - 250, 216 + r() * 68, 15 + r() * 73, 2 + r() * 13, -0.08, 0, TAU);
    c.fillStyle = alpha('#ffffff', 0.12 + r() * 0.21);
    c.fill();
  }
  mountains(peaks, 7, 179, 0.32, 'sun', 0.26);
  mountains(foot, 23, 176, 0.38, 'sun', 0.1);
  mountains(moraine, 625, 254, -0.74, 'sun');
  // The unbroken blue shadow is reserved for the skier and step count.
  dial(240, grad(0, 331, 0, 471, '#011e4100', '#003374ca', '#001b3f'));
  c.lineCap = 'round';
  line(145, 154, 145, 212, navy, 1.8);
  line(332, 154, 332, 212, navy, 1.8);
  arc(240, 240, 222, 274, 344, '#ffffff90', 9);
  arc(240, 240, 222, 16, 86, '#ffffff90', 9);
}

function powder(i: number) {
  const u = i / 90;
  c.globalAlpha = clamp(Math.min(u, 1 - u) * 7);
  const x = 52 + 376 * u,
    y = 361 + 25 * u + Math.sin(2 * TAU * u) * 5;
  c.strokeStyle = radial(x, y, 97, '#ffffffce', '#b4f7ff00');
  c.lineWidth = 2;
  c.beginPath();
  for (let t = Math.max(0, u - 0.25); t < u; t += 0.005)
    c.lineTo(52 + 376 * t, 361 + 25 * t + Math.sin(2 * TAU * t) * 5);
  c.stroke();
  plume(x, y, u, true);
  shine('#00306d', 4);
  skier(x, y, 1.03, Math.sin(3 * u * TAU), true, 4 + 10 * Math.cos(2 * TAU * u));
  clearShadow();
}

export const { art, fonts }: FaceArt = {
  art: {
    etch: etching([
      '#55768b',
      'M85 148 L116 179 M116 148 L85 179 M100 140 V187 M78 163 H123 M128 121 L142 135 M142 121 L128 135 M135 118 V139 M125 128 H145 M164 356 H202 M181 366 H211 M193 347 H215',
      2.5,
    ]),
    glacier,
    weather: { frames: 16, draw: (i) => forecast(i, 387, 163, navy, 1.16, '#d4eeff') },
    powder: { frames: 90, draw: powder },
    ambient() {
      const ridge = ridgeLine(peaks, 7);
      c.beginPath();
      for (let x = 0; x < 480; x++) c.lineTo(x, ridge(x));
      c.strokeStyle = '#4b8db9';
      c.lineWidth = 1.5;
      c.stroke();
      skier(240, 374, 0.95, 0, true, 9);
    },
  },
  fonts: { time: figures(67, 106, 'slant', navy), dim: figures(67, 106, 'slant', '#9cd8ff', true) },
};
