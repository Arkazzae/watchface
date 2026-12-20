// Orbit: a planet in a night sky with a satellite that circles it once a minute.

import type { FaceArt } from '@watchface/render';
import {
  arc,
  arcText,
  at,
  axis,
  box,
  c,
  clearShadow,
  compassStar,
  curves,
  dial,
  disc,
  draw,
  ff,
  grit,
  label,
  line,
  pixels,
  poly,
  radial,
  rng,
  shine,
  TAU,
} from '@watchface/render/paint';

const ivory = '#f3f1e5';
const spectrum = ['#4f91bb', '#f0b547', '#eb692f', '#c63732'];

let planetTexture: HTMLCanvasElement | undefined;
/** A lit globe with land, sea and cloud, from fractal noise. */
function planet() {
  if (planetTexture) return planetTexture;
  const rand = rng(5093);
  const field = Float32Array.from({ length: 65536 }, rand);
  const at2 = (i: number) => field[i] as number;
  function noise(x: number, y: number) {
    let i = Math.floor(x);
    let j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    i &= 255;
    j &= 255;
    const p = j * 256;
    const q = ((j + 1) & 255) * 256;
    const I = (i + 1) & 255;
    return (at2(p + i) * (1 - u) + at2(p + I) * u) * (1 - v) + (at2(q + i) * (1 - u) + at2(q + I) * u) * v;
  }
  function fractal(x0: number, y0: number, n = 7) {
    let x = x0;
    let y = y0;
    let q = 0;
    let r = 0.52;
    for (let i = 0; i < n; i++) {
      q += r * noise(x, y);
      const t = 1.77 * x - 1.026 * y + 28.6;
      y = 1.026 * x + 1.77 * y + 75.7;
      x = t;
      r *= 0.52;
    }
    return q;
  }
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const size = 480;
  planetTexture = pixels(size, (data) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const X = ((x + 0.5) / size) * 2 - 1;
        const Y = ((y + 0.5) / size) * 2 - 1;
        const Z = 1 - X * X - Y * Y;
        if (Z < 0) continue;
        const z = Math.sqrt(Z);
        const p = (y * size + x) * 4;
        const u = 6 * Math.atan2(X, z) + 27;
        const v = 6 * Math.asin(Y) + 77;
        const H = fractal(u, v, 8);
        const a = fractal(u * 0.52, v * 0.63, 4) * 2;
        const clouds = clamp((fractal(u * 1.72 + a, v * 2.9 + H * 1.8, 7) - 0.46) * 4.5);
        const land = clamp((H - 0.51) * 35);
        const L = fractal(u * 5 + 12, v * 4, 5);
        const lum = -0.87 * X - 0.48 * Y + 0.13 * z;
        const light = clamp(1.34 * lum + 0.12) ** 0.72;
        const fog = (1 - z) ** 3.6 * (0.13 + 0.87 * light);
        const blue = clamp(0.65 - (lum + 0.13) ** 2 * 2) * 0.22;
        const rgb = [12 + L * 42 + land * (55 + 91 * L), 55 + L * 70 + land * (39 + 38 * L), 100 + L * 79 - land * 27];
        for (let j = 0; j < 3; j++) {
          const col = (rgb[j] as number) * (1 - clouds) + clouds * ([238, 244, 249][j] as number);
          data[p + j] =
            ([3, 8, 15][j] as number) +
            col * light +
            ([40, 124, 255][j] as number) * blue +
            fog * ([162, 198, 254][j] as number) +
            (rand() - 0.5) * 8;
        }
        data[p + 3] = 255;
      }
    }
  });
  return planetTexture;
}

function stars(x: number, y: number, w: number, h: number, n: number) {
  const rand = rng(24717);
  c.save();
  for (let i = 0; i < n; i++) {
    const a = x + rand() * w;
    const b = y + rand() * h;
    const r = rand() ** 7 * 1.4 + 0.22;
    c.globalAlpha = 0.16 + rand() * 0.84;
    disc(a, b, r, rand() > 0.25 ? '#eff4ee' : '#a0c8ff');
    if (i % 41 === 0) {
      line(a - 3, b, a + 3, b, '#def5ff', 0.6);
      line(a, b - 3, a, b + 3, '#def5ff', 0.6);
    }
  }
  c.restore();
}

/** An ellipse round the planet, tilted like the satellite's path. */
function path(a: number, b: number, color: string, from = 0, to = TAU) {
  at(240, 121, -13, () => {
    c.beginPath();
    c.ellipse(0, 0, a, b, 0, from, to);
    draw(null, color, 0.95);
  });
}

/** Marks round the edge: colour bands, minute ticks and the tracks of the two side gauges. */
function rim() {
  for (const d of [0, 180]) {
    arc(240, 240, 217, d - 57, d - 30, '#b2c5d3', 1.65);
    arc(240, 240, 217, d + 30, d + 57, '#b2c5d3', 1.65);
    spectrum.forEach((v, i) => {
      arc(240, 240, 227, d - 21 + i * 10.6, d - 10.65 + i * 10.6, v, 7);
    });
  }
  for (let i = 0; i < 120; i++) {
    if (i % 60 < 9 || i % 60 > 51) continue;
    axis(i * 3, () => line(0, -231, 0, i % 5 ? -225 : -219, i % 5 ? '#91a7b5' : '#e3eaed', i % 5 ? 1.3 : 2.4));
  }
  // The tracks of the two side gauges; their fill is drawn from data.
  for (const a of [90, 270]) {
    arc(240, 240, 212, a - 26, a + 26, '#a5bac655', 5);
    axis(a, () => poly([0, -198, -5, -205, 5, -205], ivory));
  }
}

function sky() {
  dial(240, '#000');
  disc(240, 123, 238, radial(230, 110, 224, '#21466b70', '#08132233', '#05090e00'));
  stars(0, 0, 480, 215, 335);
  stars(0, 330, 480, 150, 92);
  path(137, 39, '#9cc7de66');
  path(104, 59, '#81b5ccaf');
  path(111, 63, '#7cabc84d');
  line(72, 121, 408, 121, '#8abae93d', 0.7);
  disc(240, 121, 88, radial(240, 121, 88, '#22578a00', '#2c668855', [0.74, '#5ea4db95'], '#428add00'));
  c.drawImage(planet(), 176, 57, 128, 128);
  arc(240, 121, 64, 200, 371, '#c7e9ffac', 1.4);
  path(137, 39, '#d7e4f893', 1.14, 2.1);
  // A small research station sits on the outer orbit. Leave the bright
  // orange moving satellite alone on the inner ellipse.
  at(111, 137, -26, () => {
    line(-20, 0, 20, 0, '#c4d6e4', 1.8);
    for (const sign of [-1, 1]) {
      box(sign * 14.5 - 6, -4.5, 12, 9, 1, '#235172', '#a3ccdd', 1.1);
      for (const n of [-2, 2]) line(sign * 14.5 + n, -4, sign * 14.5 + n, 4, '#7cabc9', 0.85);
      line(sign * 14.5 - 5, 0, sign * 14.5 + 5, 0, '#8eb6cb', 0.8);
    }
    disc(0, 0, 5.6, '#162a46', '#b2cfe7', 1.35);
    disc(-1, -1, 2.7, '#e1ebee');
  });
  arcText('CONSTELLATION', 204, 4.41, 0, ivory, 14);
  for (const x of [65, 415]) {
    line(x - 7, 169, x + 7, 169, '#e1eaf2', 1.5);
    line(x, 162, x, 176, '#e1eaf2', 1.5);
  }
  for (const x of [62, 352]) {
    line(x, 311, x + 66, 311, '#91a1ac', 1.25);
    line(x + 6, 315, x + 66, 315, '#506676', 0.8);
  }
  compassStar(240, 437, 14, ivory);
  line(158, 424, 210, 424, '#9cb4c6', 1);
  line(270, 424, 322, 424, '#9cb4c6', 1);
  grit(0.06);
}

// Digit outlines 0–9 in a 60 by 72 box.
const digital = [
  'M17 0H43Q60 0 60 17V55Q60 72 43 72H17Q0 72 0 55V17Q0 0 17 0Z',
  'M8 16L26 0H36V72 M14 72H58',
  'M0 17Q0 0 17 0H43Q60 0 60 16V21Q60 36 42 36H18Q0 36 0 52V72H60',
  'M0 14Q0 0 16 0H43Q60 0 60 16V21Q60 35 45 35H16M45 35Q60 35 60 50V56Q60 72 43 72H16Q0 72 0 58',
  'M48 72V0H39L-1 43V49H62',
  'M58 0H3L1 34H43Q60 34 60 50V56Q60 72 43 72H17Q0 72 0 58',
  'M58 11Q57 0 42 0H17Q0 0 0 17V55Q0 72 17 72H43Q60 72 60 55V50Q60 33 43 33H16Q0 33 0 48',
  'M0 16V0H60V7L24 72',
  'M17 35Q0 35 0 19V16Q0 0 17 0H43Q60 0 60 16V19Q60 35 43 35H17Q0 35 0 51V56Q0 72 17 72H43Q60 72 60 56V51Q60 35 43 35Z',
  'M2 61Q3 72 18 72H43Q60 72 60 55V17Q60 0 43 0H17Q0 0 0 17V22Q0 39 17 39H44Q60 39 60 24',
];
const CELL: [number, number] = [80, 92];
function digit(col: string, width: number) {
  return (ch: string) =>
    at(CELL[0] / 2 - 30, CELL[1] / 2 - 36, 0, () => {
      c.lineCap = 'square';
      c.lineJoin = 'round';
      curves(digital[Number(ch)] as string, col, width);
    });
}
const colon = (col: string) => {
  for (const b of [219, 257]) box(234, b - 6, 12, 12, 2, col);
};

export const art: FaceArt['art'] = {
  sky,
  rim,
  colon: () => colon('#f6f7ef'),
  satellite: () => {
    shine('#ef7028', 8);
    disc(240, 121, 5.6, '#ffb544', '#3d2712', 1);
    clearShadow();
    disc(240, 121, 2, '#fff8d5');
  },
  star: () => compassStar(240, 373, 23, '#a7c7da'),
  captionsWeather: () => {
    line(240, 348, 240, 397, '#597080', 1);
    label('TEMP.', 170, 353, 15, '#a1bccd', 600, ff, 1.65);
    label('BATTERY', 310, 353, 15, '#a1bccd', 600, ff, 1.65);
  },
  captionsBody: () => {
    line(240, 348, 240, 397, '#597080', 1);
    label('STEPS', 170, 353, 15, '#a1bccd', 600, ff, 1.65);
    label('PULSE', 310, 353, 15, '#a1bccd', 600, ff, 1.65);
  },
  ambientSky: () => {
    colon('#9aa7ad');
    path(104, 59, '#3f596a');
    disc(240, 121, 63, '#000', '#374f67', 1.35);
    arc(240, 121, 63, 208, 382, '#86a3bd', 2.5);
    arc(240, 121, 57, 236, 346, '#486f91', 1.2);
    // Only the front leg of the orbit crosses the dark hemisphere.
    path(104, 59, '#7d97ac', 1.04, 2.1);
    for (const [x, y] of [
      [121, 159],
      [347, 92],
      [364, 103],
    ] as const) {
      line(x - 3, y, x + 3, y, '#86949f', 1.3);
      line(x, y - 3, x, y + 3, '#86949f', 1.3);
    }
  },
  minuteSatellite: () => disc(240, 121, 5, '#c88a50', '#000', 1.4),
};

export const fonts: FaceArt['fonts'] = {
  digital: { cell: CELL, chars: '0123456789', draw: digit('#f6f7ef', 12.6) },
  digital_thin: { cell: CELL, chars: '0123456789', draw: digit('#9aa7ad', 5.8) },
};
