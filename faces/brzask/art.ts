import type { FaceArt } from '@watchface/render';
import {
  arc,
  box,
  c,
  clearShadow,
  curves,
  disc,
  grad,
  grit,
  line,
  poly,
  radial,
  rng,
  shine,
  TAU,
} from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { alpha, battery, clamp, colon, feet, figures, flock, type Point } from '../shared/teren.ts';
import { ridgeLine } from '../shared/teren-mountains.ts';

const gold = '#ffbe53';
const horizon: Point[] = [
  [-15, 162],
  [61, 160],
  [124, 155],
  [191, 139],
  [233, 121],
  [255, 127],
  [288, 132],
  [328, 146],
  [361, 158],
  [415, 152],
  [488, 151],
];
const valley: Point[] = [
  [-12, 168],
  [34, 155],
  [139, 182],
  [172, 176],
  [196, 180],
  [240, 169],
  [275, 167],
  [318, 177],
  [438, 161],
  [490, 170],
];
const mist: Point[] = [
  [-10, 209],
  [100, 204],
  [143, 202],
  [181, 212],
  [205, 202],
  [265, 195],
  [319, 177],
  [390, 161],
  [470, 168],
];
const grove: Point[] = [
  [0, 244],
  [80, 220],
  [159, 238],
  [207, 228],
  [257, 216],
  [321, 202],
  [359, 205],
  [394, 196],
  [480, 182],
];
const outcrop: Point[] = [
  [-4, 263],
  [70, 248],
  [117, 253],
  [173, 247],
  [210, 231],
  [235, 233],
  [273, 226],
  [339, 244],
  [371, 236],
  [430, 228],
  [489, 236],
];

function forest(points: Point[], seed: number, top: string, low: string, trees: number) {
  const n = rng(seed);
  const height = ridgeLine(points, seed, 0.38);
  c.fillStyle = grad(0, 129, 0, 254, top, low);
  c.beginPath();
  c.moveTo(0, 310);
  for (let x = 0; x <= 480; x += 0.6) c.lineTo(x, height(x) - trees * n() ** 2);
  c.lineTo(480, 310);
  c.fill();
}

function fir(x: number, y: number, h: number, ink: string, seed: number) {
  const r = rng(seed);
  poly([x - 1.6, y, x, y - h, x + 1.6, y], ink);
  for (let j = 1; j <= 23; j++) {
    const t = j / 24;
    for (const sign of [-1, 1]) {
      const root = y - (1 - t) * h,
        tipX = x + sign * t * h * (0.13 + r() * 0.16),
        tipY = root + h * (0.07 + r() * 0.06);
      poly([x, root - h * 0.03, tipX, tipY, x, root + h * 0.046], ink);
      for (let k = 0; k < 8; k++) {
        const s = r();
        const X = x + (tipX - x) * s,
          Y = root + (tipY - root) * s;
        line(X, Y, X + sign * h * (0.015 + 0.043 * r()), Y - h * 0.055 * r(), ink, h * (0.003 + r() * 0.018));
      }
    }
  }
}

function forestDawn() {
  const r = rng(981);
  box(0, 0, 480, 311, 0, grad(0, 4, 0, 227, '#000', '#130e0c', '#513327', '#f79943', '#ffda7c'));
  disc(181, 196, 171, radial(181, 196, 171, '#ffe67f', '#fbab4c9f', '#ffaa6600'));
  for (let i = 0; i < 60; i++) {
    c.beginPath();
    c.ellipse(32 + 380 * r(), 75 + 108 * r(), 11 + 68 * r(), r() * 5, -0.06, 0, TAU);
    c.fillStyle = alpha('#ffe6af', r() * 0.07);
    c.fill();
  }
  forest(horizon, 923, '#4e3122', '#e29457', 0.4);
  forest(valley, 921, '#372216', '#dd9b62', 1);
  forest(mist, 100, '#181310', '#97663f', 3);
  forest(grove, 491, '#0e1114', '#77492d', 5);
  disc(180, 224, 205, radial(180, 224, 205, '#ffe19a', '#ffb76d83', '#fabb8400'));
  for (let i = 0; i < 26; i++) {
    const x = r() * 480;
    fir(x, 254, 21 + r() * 39, '#231410', i * 33);
  }
  for (const [x, h] of [
    [18, 116],
    [25, 98],
    [53, 79],
    [82, 103],
    [106, 63],
    [127, 85],
    [160, 73],
    [184, 52],
    [314, 56],
    [349, 76],
    [369, 65],
    [397, 70],
    [421, 91],
    [440, 104],
    [470, 130],
  ] as Point[]) {
    fir(x, 254, h, '#0f0d0e', x * 53);
  }
  forest(outcrop, 25, '#000', '#020204', 2);
  const ridge = ridgeLine(outcrop, 25);
  for (let i = 0; i < 1020; i++) {
    const x = 480 * r(),
      y = ridge(x) + r() * 21;
    const glow = x > 150 && x < 320;
    line(
      x,
      y,
      x - 5 * r(),
      y - 3 * r(),
      alpha(glow ? '#ffbd50' : '#e89628', r() * 0.66 * (1 - (y - ridge(x)) / 23)),
      0.4 + r() * 0.98,
    );
  }
  box(0, 240, 480, 240, 0, grad(0, 242, 0, 276, '#00000000', '#000'));
  c.save();
  c.beginPath();
  c.rect(0, 0, 480, 275);
  c.clip();
  grit(0.075);
  c.restore();
  c.setLineDash([6, 6]);
  arc(240, 219, 181, -45, 45, '#fffae8', 1.8);
  c.setLineDash([]);
  for (const [x, d] of [
    [94, 1],
    [386, -1],
  ] as Point[]) {
    shine('#160d08', 5);
    line(x, 77, x, 95, '#fff', 2.4);
    curves(`M${x - 6} ${86 + 3 * d}l6 ${6 * d} 6 ${-6 * d}`, '#fff', 2.4);
    clearShadow();
  }
}

function floatingMist(i: number) {
  const u = i / 62;
  for (let j = 0; j < 7; j++) {
    const t = (u + j * 0.323) % 1;
    c.save();
    c.globalAlpha = 0.47 * Math.sin(Math.PI * t);
    c.translate(123 + 166 * t, 194 + (j % 3) * 8 + 3 * Math.sin(TAU * t));
    c.rotate(-0.11);
    c.scale(1, 0.125);
    disc(0, 0, 68, radial(0, 0, 68, '#ffeab8', '#ffcb8700'));
    c.restore();
  }
}

function orb(day: boolean) {
  if (day) {
    disc(240, 38, 34, radial(240, 38, 34, '#fff', '#ff8e00a6', '#ec7e0000'));
    shine('#f88905', 15);
    disc(240, 38, 10.5, '#fff6a4', '#fff', 1.6);
    clearShadow();
  } else {
    disc(240, 38, 15, '#2b2a34');
    curves('M239 26A12 12 0 1 0 251 39Q236 41 239 26Z', null, 1, '#fffbdd');
  }
}

function gauges() {
  colon(326, 11, '#ffffff');
  battery(131, 406, gold);
  line(240, 391, 240, 421, '#ffffffad', 1.8);
  feet(267, 406, gold, 0.99);
  box(136, 439, 208, 5, 2.5, '#5d482b');
}

export const { art, fonts }: FaceArt = {
  art: {
    etch: etching(
      [
        '#aa7b50',
        'M242 88 A17 17 0 1 0 276 88 A17 17 0 1 0 242 88 M259 58 V63 M233 64 L238 69 M281 68 L286 63 M227 88 H232 M287 88 H293',
      ],
      ['#74583f', 'M149 107 Q159 103 166 112 Q171 102 182 103 M184 89 Q193 86 199 95 Q202 87 213 87'],
    ),
    forestDawn,
    mist: { frames: 62, draw: floatingMist },
    swifts: {
      frames: 96,
      draw(i) {
        const u = i / 96;
        c.globalAlpha = clamp(7 * Math.min(u, 1 - u));
        flock(u, 135 + 220 * u, 138 - 17 * Math.sin(Math.PI * u), 0.47, '#110e0c');
      },
    },
    sun: { pivot: [240, 219], draw: () => orb(true) },
    moon: { pivot: [240, 219], draw: () => orb(false) },
    gauges,
    ambient() {
      colon(326, 11, '#d7ae6f', false, true);
      const ridge = ridgeLine(horizon, 923);
      c.beginPath();
      for (let x = 0; x < 480; x++) c.lineTo(x, ridge(x));
      c.strokeStyle = '#a2724e';
      c.lineWidth = 1.6;
      c.stroke();
      arc(240, 219, 181, -45, 45, '#927858', 1.1);
      fir(140, 224, 68, '#725637', 55);
      fir(167, 224, 53, '#60462f', 51);
    },
  },
  fonts: { time: figures(77, 102, 'round'), dim: figures(77, 102, 'round', '#ded5c3', true) },
};
