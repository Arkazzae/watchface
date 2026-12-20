import type { FaceArt } from '@watchface/render';
import { c, clearShadow, curves, disc, grad, line, pixels, radial, rng, shine } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { alpha, clamp, colon, figures, forecast, mix } from '../shared/teren.ts';
import { noise } from '../shared/teren-mountains.ts';

const violet = '#c693ff';
const graph = ['#0df7ff', '#2ddcfc', '#65adff', '#ac91ff', '#d778ff'];

// Illuminated cloud mass. Estimate the surface normal from the density
// gradient to pick out a thin silver lining around the lobes.
function thunderhead() {
  const n = noise(1023);
  const lobes = [
    [110, 98, 35, 18],
    [145, 75, 37, 29],
    [184, 69, 40, 33],
    [210, 54, 39, 34],
    [255, 60, 44, 31],
    [285, 74, 34, 27],
    [211, 86, 74, 24],
  ] as const;
  function field(x: number, y: number) {
    let d = -100;
    for (const [x0, y0, rx, ry] of lobes) {
      d = Math.max(d, 1 - Math.hypot((x - x0) / rx, (y - y0) / ry));
    }
    const a = 1 - Math.abs(n(x * 0.058, y * 0.058));
    return (
      d +
      0.35 * (a - 0.6) +
      0.19 * n(0.13 * x, 0.13 * y) +
      0.11 * n(0.3 * x, 0.3 * y) +
      0.06 * n(0.63 * x, 0.63 * y) +
      0.025 * n(x * 1.1, y * 1.1)
    );
  }
  const cover = pixels(960, (arr) => {
    for (let i = 118; i < 665; i++)
      for (let j = 12; j < 254; j++) {
        const x = i * 0.5,
          y = j * 0.5;
        const d = field(x, y);
        if (d < -0.12) continue;
        const lit = clamp(0.19 + (d - field(x - 2, y - 3)) * 0.94 + (d - field(x - 5, y - 7)) * 0.43);
        const rim = clamp(0.53 - d);
        const position = clamp(1.34 - x * 0.0026 - y * 0.0056);
        const b = clamp(0.09 + lit * 0.92 + rim * 0.27 + 0.15 * n(x * 0.054, y * 0.048)) * position;
        const idx = (j * 960 + i) * 4;
        arr[idx] = 189 * b;
        arr[idx + 1] = 205 * b;
        arr[idx + 2] = 255 * b + 44 * position;
        arr[idx + 3] = 255 * clamp((d + 0.12) * 7) * clamp((123 - y) / 24);
      }
  });
  c.drawImage(cover, 0, 0, 480, 480);
  colon(223, 11, '#ffffff');
}

function shower(frame: number) {
  const r = rng(981);
  for (let i = 0; i < 70; i++) {
    const u = (r() + (((i % 2) + 1) * frame) / 30) % 1;
    const x = 99 + r() * 178 - u * 14,
      y = 84 + r() * 17 + u * 64;
    const k = clamp(Math.sin(Math.PI * u) * (0.34 + r() * 0.65));
    const l = 7 + r() * 16;
    line(x + 3, y - l, x, y, grad(x, y - l, x, y, '#1752f900', alpha('#124cef', k), alpha('#71eaff', k)), 1 + r());
    if (i % 5 === 0) {
      shine('#278cff', 4);
      disc(x, y, 1.9, alpha('#8ad9ff', k));
      clearShadow();
    }
  }
}

function lightning(i: number) {
  const t = i / 20;
  const pulse = (p: number, w: number) => Math.exp(-(((t - p) / w) ** 2));
  const intensity = 0.05 + 0.91 * pulse(0.18, 0.086) + 0.87 * pulse(0.43, 0.16) + 0.69 * pulse(1.6, 0.125);
  const x = i < 22 ? 211 : 167,
    y = i < 22 ? 68 : 87;
  c.globalAlpha = intensity;
  disc(x, y, 86, radial(x, y, 86, '#fff', '#e3adffdf', '#8f36fa77', '#4014ce00'));
  const r = rng(i < 22 ? 74 : 112);
  function spark(x: number, y: number, dx: number, dy: number, w: number, level: number) {
    let a = x,
      b = y;
    for (let j = 1; j <= 16; j++) {
      const t = j / 16;
      const X = x + dx * t + 8 * (r() - 0.5),
        Y = y + dy * t + 6 * (r() - 0.5);
      if (level > 0 && j % 5 === 1) spark(X, Y, (r() - 0.6) * 68, r() * 37 + 13, w * 0.55, level - 1);
      const lw = w * (1 - 0.66 * t);
      shine('#853dff', 6);
      line(a, b, X, Y, '#9b4cffb0', 3 * lw);
      line(a, b, X, Y, '#fff', lw);
      clearShadow();
      a = X;
      b = Y;
    }
  }
  c.lineCap = 'round';
  spark(x, y, -65, 64, 2.75, 1);
  spark(x, y, 66, 34, 1.6, 1);
  spark(x, y, -94, 32, 1.2, 1);
  disc(x, y, 18, radial(x, y, 18, '#ffffff', '#d2a4ff99', '#b449f300'));
}

// The five points use integer offsets in [-3,3] relative to now. Only
// thirteen possible slopes are needed to join a pair of adjacent points.
function segment(index: number) {
  return {
    frames: 13,
    draw(frame: number) {
      const x = 92 + index * 74;
      const a = graph[index] as string,
        b = graph[index + 1] as string;
      const y = mix(367, 415, frame / 12);
      line(x, 391, x + 74, y, grad(x, 0, x + 74, 0, a, b), 3.2);
    },
  };
}
function drop() {
  curves(
    'M197 417C194 426 186 432 186 440A11 11 0 0 0 208 440C208 432 200 426 197 417Z',
    null,
    1,
    grad(187, 414, 205, 448, '#3181fd', '#69dbff'),
  );
}

export const { art, fonts }: FaceArt = {
  art: {
    etch: etching(
      ['#7463a0', 'M194 303 L171 345 M231 308 L197 369 M266 308 L249 337 M301 307 L270 363 M319 340 L308 358', 2.8],
      ['#555977', 'M151 383 H200 M211 383 H272 M221 396 H242 M291 373 H330'],
    ),
    thunderhead,
    shower: { frames: 30, draw: shower },
    lightning: { frames: 52, draw: lightning },
    drop,
    outlook: { frames: 16, draw: (i) => forecast(i, 240, 311, '#ffffff', 1.04) },
    first: segment(0),
    second: segment(1),
    third: segment(2),
    fourth: segment(3),
    dot: {
      frames: 5,
      draw(i) {
        const ink = graph[i] as string;
        shine(ink, 6);
        disc(240, 391, 6.6, ink);
        clearShadow();
      },
    },
    ambient() {
      colon(223, 11, '#b49dce', false, true);
      curves(
        'M172 125H169A19 19 0 0 1 173 87A36 36 0 0 1 238 76A43 43 0 0 1 306 88A21 21 0 0 1 303 125H268M172 125H213M245 96L221 134H240L230 161L263 118H244L255 96Z',
        violet,
        1.9,
      );
    },
  },
  fonts: { time: figures(85, 109, 'round'), dim: figures(85, 109, 'round', '#cbc9df', true) },
};
