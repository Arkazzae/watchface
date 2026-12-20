import type { FaceArt } from '@watchface/render';
import { at, axis, c, clearShadow, disc, label, line, poly, shine, tech } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { alpha, clamp, feet, figures, mix, track } from '../shared/teren.ts';

const lime = '#c8ff00';
const { sin, cos } = Math;
const route = track([
  [277, 344],
  [290, 327],
  [336, 316],
  [361, 300],
  [372, 276],
  [367, 260],
  [323, 243],
  [318, 232],
  [329, 216],
  [381, 188],
  [400, 166],
  [398, 156],
  [375, 134],
  [376, 123],
  [386, 103],
]);

// Continuous height field with two differently warped river valleys. Split
// each square along its diagonal so crossings at saddle points stay paired.
function topography() {
  const elevation = (x: number, y: number) => {
    const u = x + 9 * sin(0.038 * y) + 4 * cos(0.06 * x - 0.03 * y);
    const v = y + 12 * cos(0.047 * x) + 7 * sin(0.05 * y + 0.022 * x);
    return (
      3 * sin(0.025 * u - 0.01 * v) +
      1.2 * sin(0.032 * v + 0.012 * u) +
      2 * cos(0.019 * u + 0.032 * v) +
      0.55 * cos(0.047 * v + 0.05 * u)
    );
  };
  const path = new Path2D();
  function triangle(x: number, y: number, s: number, a: number, b: number, d: number) {
    for (let n = Math.ceil(Math.min(a, b, d)); n <= Math.max(a, b, d); n++) {
      let first = true;
      const point = (xx: number, yy: number) => {
        if (first) path.moveTo(xx, yy);
        else path.lineTo(xx, yy);
        first = false;
      };
      if (a < n !== b < n) point(x + (s * (n - a)) / (b - a), y);
      if (a < n !== d < n) point(x, y + (s * (n - a)) / (d - a));
      if (d < n !== b < n) {
        const t = (n - d) / (b - d);
        point(x + s * t, y + s * (1 - t));
      }
    }
  }
  for (let y = 0; y < 480; y += 3) {
    for (let x = 0; x < 480; x += 3) {
      const a = elevation(x, y),
        b = elevation(x + 3, y),
        d = elevation(x, y + 3),
        e = elevation(x + 3, y + 3);
      triangle(x, y, 3, a, b, d);
      triangle(x + 3, y + 3, -3, e, d, b);
    }
  }
  c.save();
  c.beginPath();
  c.arc(240, 240, 217, 0, Math.PI * 2);
  c.clip();
  c.lineWidth = 1.3;
  c.lineCap = 'round';
  c.strokeStyle = '#779400';
  c.stroke(path);
  shine('#000', 10);
  c.fillStyle = '#000';
  c.beginPath();
  c.roundRect(45, 99, 199, 276, 24);
  c.fill();
  c.fillRect(152, 380, 176, 44);
  clearShadow();
  c.restore();
}

function chart() {
  topography();
  for (let i = 0; i < 24; i++) {
    axis(i * 15, () => line(0, -232, 0, -222, '#ffffff', 3));
  }
  poly([239, 6, 229, 27, 249, 27], lime);
  for (const [t, x, y] of [
    ['N', 240, 45],
    ['S', 240, 448],
    ['W', 37, 240],
    ['E', 443, 240],
  ] as const) {
    disc(x, y, 20, '#000');
    label(t, x, y, 31, '#fff', 700, tech);
  }
  route.lineTo(1, '#000', 13);
  route.lineTo(1, '#637d10', 4.3);
  feet(192, 402, lime, 0.99);
}

function hike(i: number) {
  const u = i / 90;
  const t = clamp((u - 0.04) / 0.86);
  const [x, y] = route.sample(t);
  const [x1, y1] = route.sample(t - 0.025),
    [x2, y2] = route.sample(t + 0.025);
  const opacity = clamp(Math.min(u, 1 - u) * 12);
  c.save();
  c.globalAlpha = opacity;
  route.lineTo(t, lime, 6.2);
  route.lineTo(t, '#f7ffce', 3.3, Math.max(0, t - 0.11));
  at(x, y, (Math.atan2(x2 - x1, y1 - y2) * 180) / Math.PI, () => {
    c.lineJoin = 'round';
    poly([0, -19, -14, 13, 0, 7, 14, 13], lime, '#000', 7);
    poly([0, -19, -14, 13, 0, 7, 14, 13], lime, '#fff', 3.8);
  });
  c.restore();
  disc(277, 344, mix(8, 15, (u % 0.5) * 2), null, alpha(lime, 0.78 * (1 - (u % 0.5) * 2)), 1.6);
  disc(277, 344, 7.8, '#080d00', '#ffffff', 4);
}
export const { art, fonts }: FaceArt = {
  art: {
    etch: etching([
      '#646f34',
      'M311 87 C270 123 362 118 319 157 S261 180 272 244 M332 82 C286 122 389 124 330 173 S278 202 292 249 M314 198 C290 220 306 247 326 254',
    ]),
    chart,
    hike: { frames: 90, draw: hike },
    ambient() {
      route.lineTo(1, '#758c13', 1.8);
      disc(277, 344, 5, null, '#adb989', 1.8);
      poly([386, 97, 380, 110, 391, 110], '#b3d72e');
    },
  },
  fonts: {
    time: figures(83, 116, 'block'),
    minutes: figures(83, 116, 'block', lime),
    dim: figures(83, 116, 'block', '#c7d39b', true),
  },
};
