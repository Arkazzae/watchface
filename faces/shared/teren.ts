import type { BitmapFontArt } from '@watchface/render';
import {
  at,
  box,
  c,
  clearShadow,
  curves,
  disc,
  draw,
  ff,
  line,
  type Paint,
  poly,
  shine,
  TAU,
} from '@watchface/render/paint';

const { sin, cos, min, max } = Math;
export const clamp = (n: number) => min(1, max(0, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const alpha = (color: string, opacity: number) =>
  color +
  Math.round(255 * clamp(opacity))
    .toString(16)
    .padStart(2, '0');
export type Point = [number, number];

// A broad angular sports alphabet. Each path is its own filled silhouette so its
// two-pixel outline remains legible at night, including on the inner counters.
const numbers = [
  'M16 0 H64 L80 16 V104 L64 120 H16 L0 104 V16 Z M26 24 V96 H54 V24Z',
  'M6 19 L35 0 H58 V96 H77 V120 H3 V96 H30 V32 L6 46 Z',
  'M16 0 H64 L80 16 V53 L64 71 L26 84 V96 H80 V120 H0 V80 L16 64 L54 49 V24 H26 V40 H0 V16 Z',
  'M0 0 H64 L80 16 V46 L66 60 L80 74 V104 L64 120 H0 V96 H54 V72 H21 V48 H54 V24 H0Z',
  'M36 0 H65 L28 70 H45 V42 H70 V70 H80 V92 H70 V120 H45 V92 H0 V70Z',
  'M0 0 H80 V24 H26 V45 H64 L80 61 V104 L64 120 H0 V96 H54 V69 H0Z',
  'M16 0 H80 V24 H26 V45 H64 L80 61 V104 L64 120 H16 L0 104 V16Z M26 68 V96 H54 V68 Z',
  'M0 0 H80 V24 L42 120 H11 L52 24 H0Z',
  'M16 0 H64 L80 16 V46 L66 60 L80 74 V104 L64 120 H16 L0 104 V74 L14 60 L0 46 V16 Z M26 24 V49 H54 V24 Z M26 71 V96 H54 V71 Z',
  'M16 0 H64 L80 16 V104 L64 120 H0 V96 H54 V75 H16 L0 59 V16 Z M26 24 V52 H54 V24 Z',
];

// Different faces share metrics between their active and always-on clocks.
export function figures(
  width: number,
  height: number,
  style: 'round' | 'block' | 'slant' | 'squircle',
  color = '#ffffff',
  outline = false,
): BitmapFontArt {
  const lean = style === 'slant' ? 12 : 0;
  return {
    cell: [width + lean + 6, height + 6],
    chars: '0123456789',
    draw(ch) {
      c.translate(3 + lean, 3);
      c.transform(1, 0, -lean / height, 1, 0, 0);
      c.lineJoin = 'round';
      c.strokeStyle = color;
      c.fillStyle = color;
      if (style === 'round') {
        // Scale from actual ink bounds, including the ascender on a number one.
        c.font = `700 128px ${ff}`;
        const t = c.measureText(ch),
          w = t.actualBoundingBoxLeft + t.actualBoundingBoxRight,
          h = t.actualBoundingBoxAscent + t.actualBoundingBoxDescent;
        c.translate(width / 2, height / 2);
        c.scale((width - 6) / (ch === '1' ? w * 1.17 : w), (height - 5) / h);
        const x = t.actualBoundingBoxLeft - w / 2,
          y = t.actualBoundingBoxAscent - h / 2;
        if (!outline) {
          c.fillText(ch, x, y);
        }
        c.lineWidth = outline ? 1.65 : 5.5;
        c.strokeText(ch, x, y);
      } else {
        c.scale(width / 80, height / 120);
        const p = new Path2D(numbers[Number(ch)] as string);
        if (style === 'squircle') {
          // Rounded counters on the field compass.
          if (ch === '0' || ch === '8') {
            const shape = new Path2D();
            shape.roundRect(0, 0, 80, 120, 18);
            if (ch === '0') shape.roundRect(21, 19, 38, 82, 6);
            else {
              shape.roundRect(21, 19, 38, 31, 5);
              shape.roundRect(21, 70, 38, 31, 5);
            }
            if (!outline) c.fill(shape, 'evenodd');
            else {
              c.lineWidth = 2;
              c.stroke(shape);
            }
            return;
          }
        }
        if (outline) {
          c.lineWidth = 2;
          c.stroke(p);
        } else c.fill(p, 'evenodd');
      }
    },
  };
}

export function colon(y: number, r: number, ink: string, square = false, outline = false, x = 240) {
  const fill = outline ? null : ink,
    stroke = outline ? ink : null;
  for (const yy of [y - r * 1.95, y + r * 1.95]) {
    if (square) box(x - r, yy - r, 2 * r, 2 * r, 2, fill, stroke, 1.8);
    else disc(x, yy, r, fill, stroke, 1.8);
  }
}

export function feet(x: number, y: number, color: Paint, k = 1) {
  at(x, y, 0, () => {
    c.scale(k, k);
    curves(
      'M-5 5Q-11 5 -12 1C-14 -14 -1 -16 -2 0L-2 5ZM-10 7L-2 7Q-2 18 -8 14Q-10 13 -10 7ZM3 -1C1 -17 14 -21 13 -7Q13 -1 8 1L4 1ZM3 3L11 3C10 12 3 12 3 3Z',
      null,
      1,
      color,
    );
  });
}
export function battery(x: number, y: number, color: Paint) {
  box(x - 17, y - 9.5, 31, 19, 3, null, color, 3);
  box(x + 15.5, y - 4.5, 4, 9, 1.5, color);
}
export function heart(x: number, y: number, color: Paint, k = 1) {
  at(x, y, 0, () => {
    c.scale(k, k);
    curves('M0 13L-12 1C-22 -10 -8 -19 0 -11C8 -19 22 -10 12 1Z', null, 1, color);
  });
}

export function sun(x: number, y: number, color: Paint, k = 1) {
  at(x, y, 0, () => {
    c.scale(k, k);
    c.lineCap = 'round';
    disc(0, 0, 8, null, color, 3.2);
    for (let i = 0; i < 8; i++) {
      c.rotate(TAU / 8);
      line(0, 13, 0, 17, color, 2.4);
    }
  });
}

// WFF weather IDs 1–15. The unknown icon reads as a horizontal dash.
export function forecast(code: number, x: number, y: number, color: Paint, k = 1, back = '#000') {
  at(x, y, 0, () => {
    c.scale(k, k);
    c.lineCap = c.lineJoin = 'round';
    if (!code) {
      line(-7, 0, 7, 0, color, 3);
      return;
    }
    if (code === 1 || code === 8) {
      sun(0, 0, color);
      return;
    }
    if (code === 15) {
      curves('M-18 -3H9C20 -3 13 -18 6 -10M-17 4H12C19 4 18 12 13 12Q10 12 8 9M-14 11H-3', color, 3);
      return;
    }
    if (code === 14) sun(7, -7, color, 0.78);
    const rain = [4, 6, 12].includes(code),
      snow = [5, 7, 10, 11].includes(code),
      mist = code === 3 || code === 13;
    c.translate(code === 14 ? -4 : 0, code === 14 ? 4 : code === 2 ? 0 : -6);
    if (code === 14) c.scale(0.84, 0.84);
    curves('M-12 8A6 6 0 0 1 -12 -4Q-7 -18 5 -10Q8 -8 9 -5C19 -7 23 8 12 8Z', color, 3, back);
    if (rain || snow) {
      const n = code === 4 || code === 5 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const xx = (i - (n - 1) * 0.5) * 9;
        if (snow) disc(xx, 15, 2, color);
        else line(xx + 1, 13, xx - 1, 18, color, 3);
      }
    } else if (mist) {
      line(-10, 14, 10, 14, color, 2.8);
      line(-5, 19, 8, 19, color, 2.8);
    } else if (code === 9) poly([-0.5, 2, -7, 14, -1, 14, -4, 23, 7, 10, 1, 10, 6, 2], color, '#000', 1);
  });
}

// Three small gulls on individual wing beats, gliding over the horizon.
export function flock(t: number, x: number, y: number, scale: number, color: string) {
  const group: Point[] = [
    [-31, 5],
    [0, -12],
    [32, -2],
  ];
  group.forEach(([dx, dy], i) => {
    const phase = t * TAU * (3 + i) + i * 1.9;
    const k = scale * (i === 0 ? 0.83 : i === 1 ? 1 : 0.91);
    at(x + dx * k + sin(t * TAU + i) * 4, y + dy * k + 2.6 * sin(phase - 0.3), cos(phase) * 5, () => {
      c.scale(k, k);
      const tip = -6 * sin(phase) - 3;
      c.beginPath();
      c.moveTo(-17, tip);
      c.quadraticCurveTo(-8, -5, 0, 0);
      c.quadraticCurveTo(8, -5, 17, tip);
      c.quadraticCurveTo(6, -1, 2.2, 3);
      c.quadraticCurveTo(0, 6, -2.2, 3);
      c.quadraticCurveTo(-6, -1, -17, tip);
      draw(color);
    });
  });
}

export function glint(x: number, y: number, r: number, ink: string) {
  shine(ink, 8);
  disc(x, y, r, ink, '#fff', 1.8);
  clearShadow();
}

// Sample an open Catmull–Rom trail at uniform distances. A sliding marker
// keeps its speed through tight bends and over long straight sections.
export function track(knots: Point[]) {
  const points: Point[] = [knots[0] as Point],
    distances = [0];
  let length = 0;
  for (let i = 1; i < knots.length; i++) {
    const b = knots[i - 1] as Point,
      d = knots[i] as Point;
    const a = knots[i - 2] ?? b,
      e = knots[i + 1] ?? d;
    for (let j = 1; j <= 32; j++) {
      const t = j / 32,
        s = t * t;
      const value = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (d[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * s +
          (3 * b[k] - 3 * d[k] + e[k] - a[k]) * s * t);
      const q = points[points.length - 1] as Point,
        p: Point = [value(0), value(1)];
      length += Math.hypot(p[0] - q[0], p[1] - q[1]);
      distances.push(length);
      points.push(p);
    }
  }
  function sample(t: number): Point {
    const target = clamp(t) * length;
    let lo = 0,
      hi = distances.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if ((distances[mid] as number) < target) lo = mid;
      else hi = mid;
    }
    const a = points[lo] as Point,
      b = points[hi] as Point;
    const u = (target - (distances[lo] as number)) / ((distances[hi] as number) - (distances[lo] as number));
    return [mix(a[0], b[0], u), mix(a[1], b[1], u)];
  }
  function lineTo(t: number, color: Paint, width: number, start = 0) {
    c.beginPath();
    c.moveTo(...sample(start));
    for (let i = 1; i < points.length; i++) {
      const u = (distances[i] as number) / length;
      if (u > t) break;
      if (u > start) c.lineTo(...(points[i] as Point));
    }
    c.lineTo(...sample(t));
    c.lineCap = c.lineJoin = 'round';
    draw(null, color, width);
  }
  return { sample, lineTo };
}
