import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { box, c, disc, grad, TAU } from '@watchface/render/paint';
import { etching } from './etching.ts';

const palettes = {
  magma: { bright: '#ffb632', mid: '#ff4720', light: '#ffe7a7', shadow: '#b61b1c', digits: '#ff7b26' },
  glacier: { bright: '#25eaff', mid: '#2561ff', light: '#d7ffff', shadow: '#143bb7', digits: '#27abff' },
  heather: { bright: '#d856ff', mid: '#7945ff', light: '#fad6ff', shadow: '#551cad', digits: '#ac43ff' },
} as const;
type Palette = (typeof palettes)[keyof typeof palettes];
type Point = [number, number];
type Canvas = CanvasRenderingContext2D;

// Two diagonal cuts and two radiused shoulders on each figure.
const glyphs = [
  'M26 0H63L86 23V110Q86 136 60 136H23L0 113V26Q0 0 26 0ZM30 27V101L38 109H56V35L48 27Z',
  'M3 25L35 0H63V109H83V136H3V109H32V37L3 58Z',
  'M26 0H63L86 23V53Q86 63 78 71L32 109H86V136H0V109Q0 98 9 90L56 50V35L48 27H30V46H0V26Q0 0 26 0Z',
  'M0 0H63L86 23V50Q86 62 71 67Q86 72 86 86V110Q86 136 60 136H4L0 109H49L56 102V86L51 81H20V54H49L56 47V35L48 27H0Z',
  'M37 0H68L27 80H48V51H75V80H86V106H75V136H45V106H0V79Z',
  'M0 0H86V27H29V51H63L86 74V110Q86 136 60 136H0V109H49L56 102V84L49 77H0Z',
  'M26 0H84L79 27H37L30 34V51H63L86 74V110Q86 136 60 136H23L0 113V26Q0 0 26 0ZM30 77V101L38 109H56V84L49 77Z',
  'M0 0H86V27L44 136H11L53 27H0Z',
  'M26 0H63L86 23V51L71 67L86 82V110Q86 136 60 136H23L0 113V83L15 68L0 53V26Q0 0 26 0ZM30 26V50L36 56H56V33L49 26ZM30 80V103L37 110H56V86L50 80Z',
  'M26 0H63L86 23V110Q86 136 60 136H2L7 109H49L56 102V85H23L0 62V26Q0 0 26 0ZM30 27V52L37 59H56V35L48 27Z',
].map((q) => new Path2D(q));

const heart = new Path2D('M0 15L-14 1C-24 -10 -10 -22 0 -12C10 -22 24 -10 14 1Z');
const shoe = new Path2D(
  'M-16 2L-12 -10L-8 -9Q-4 -1 0 -7L4 -11L10 -3L15 0Q18 1 17 6L5 6L0 4L-6 6L-16 5ZM-16 8L-5 9L0 7L5 9H17Q17 12 13 12H5L0 10L-6 12L-16 11ZM5 -7L1 -3L3 -1L7 -5ZM9 -3L6 0L8 2L11 -1Z',
);
const flag = new Path2D('M-12 16V-16H-8V-14L1 -16L7 -13L15 -15V3L7 5L1 2L-8 4V16Z');
const { min, max, sin, cos } = Math;

const smooth = (x: number) => {
  x = max(0, min(1, x));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const alpha = (col: string, k: number) =>
  `${col}${Math.round(max(0, min(1, k)) * 255)
    .toString(16)
    .padStart(2, '0')}`;
const crest: Point[] = [
  [-6, 347],
  [16, 333],
  [27, 326],
  [41, 331],
  [55, 315],
  [63, 319],
  [80, 305],
  [93, 311],
  [104, 305],
  [114, 311],
  [127, 302],
  [135, 306],
  [148, 320],
  [159, 316],
  [168, 328],
  [178, 325],
  [188, 317],
  [197, 302],
  [203, 304],
  [218, 291],
  [232, 310],
  [241, 306],
  [251, 315],
  [264, 304],
  [272, 287],
  [279, 292],
  [291, 281],
  [302, 289],
  [312, 282],
  [324, 269],
  [331, 277],
  [342, 284],
  [353, 298],
  [362, 295],
  [375, 307],
  [379, 302],
  [393, 313],
  [411, 300],
  [425, 316],
  [431, 314],
  [454, 335],
  [464, 326],
  [486, 342],
];
const start = 135,
  peak = 324;
function ridgeY(x: number) {
  for (let i = 1; i < crest.length; i++) {
    const [x0, y0] = crest[i - 1] as Point,
      [x1, y1] = crest[i] as Point;
    if (x <= x1) return mix(y0, y1, (x - x0) / (x1 - x0));
  }
  throw new RangeError('Marker outside the ridge');
}
function polyline(ctx: Canvas, pts: Point[]) {
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(x, y);
}
function paint(ctx: Canvas, fill: string | CanvasGradient | null, line?: string, width = 1) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (line) {
    ctx.lineWidth = width;
    ctx.strokeStyle = line;
    ctx.stroke();
  }
}

function trail(ctx: Canvas, p: Palette, x: number, dim = false) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  polyline(ctx, crest);
  paint(ctx, null, dim ? `${p.bright}85` : p.bright, dim ? 1.48 : 3.1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 261, x, 210);
  ctx.clip();
  polyline(ctx, crest);
  paint(ctx, null, dim ? p.light : '#fff9f2', dim ? 1.62 : 3.5);
  ctx.restore();
}

// Bake the same terrain behind the stationary marker and the travelling light.
// The opaque sky lets a tap cover the idle pulse without stopping its loop.
function landscape(p: Palette) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 960;
  const ctx = canvas.getContext('2d') as Canvas;
  ctx.scale(2, 2);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 480, 480);
  ctx.translate(0, 12);
  ctx.save();
  const { bright, mid, shadow: low } = p;
  let rnd = 234;
  function random() {
    rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0;
    return rnd / 4294967296;
  }
  // Each ridge has a distinct declining axis. Descending contour lines
  // stretch across faces and gather at the intersecting gullies.
  const axes = crest.map(([x, y]) => {
    const lean = 0.27 * sin((x + 38) * 0.033) + 0.13 * sin(x * 0.017) + (0.16 * (x - 240)) / 240 + random() * 0.08;
    const wind = random() * TAU;
    return { x, y, lean, wind, shade: random() };
  });
  function cross(i: number, z: number): Point {
    const a = axes[i] as (typeof axes)[number],
      k = z / 142;
    const drift = 3 * sin(a.wind + k * 4) * k;
    return [
      a.x + z * a.lean + drift,
      a.y + z * (0.66 + 0.36 * cos(a.x * 0.017) ** 2) + z * z * 0.001 + 4 * k * sin(a.wind + z * 0.13),
    ];
  }
  polyline(ctx, crest);
  ctx.lineTo(487, 483);
  ctx.lineTo(-8, 483);
  ctx.closePath();
  ctx.clip();
  const under = ctx.createLinearGradient(0, 272, 0, 410);
  under.addColorStop(0, bright);
  under.addColorStop(0.33, mid);
  under.addColorStop(0.77, low);
  under.addColorStop(1, '#000');
  ctx.fillStyle = under;
  ctx.fillRect(0, 262, 480, 218);
  for (let i = 0; i < axes.length - 1; i++) {
    const a = axes[i] as (typeof axes)[number],
      b = axes[i + 1] as (typeof axes)[number],
      lit = b.y > a.y;
    const tip = cross(i, 138);
    const ink = ctx.createLinearGradient(a.x, a.y, tip[0], tip[1]);
    ink.addColorStop(0, lit ? mid : bright);
    ink.addColorStop(0.32, lit ? low : mid);
    ink.addColorStop(1, '#000');
    const points: Point[] = [
      [a.x, a.y],
      [b.x, b.y],
    ];
    for (let j = 1; j <= 7; j++) points.push(cross(i + 1, j * 21));
    for (let j = 7; j >= 1; j--) points.push(cross(i, j * 21));
    polyline(ctx, points);
    ctx.closePath();
    paint(ctx, ink);
    ctx.fillStyle = alpha('#000', lit ? 0.38 + 0.15 * a.shade : 0.04 + 0.22 * a.shade);
    ctx.fill();
    for (let h = 0; h < 3; h++) {
      const d = 19 + random() * 84,
        t = random();
      polyline(ctx, [[mix(a.x, b.x, t), mix(a.y, b.y, t)], cross(i, d), cross(i, d * 0.8)]);
      paint(ctx, lit ? alpha(mid, 0.17) : alpha(p.light, 0.14));
    }
  }
  for (let j = 1; j <= 17; j++) {
    const z = 5.1 * j + j * j * 0.19;
    const line = axes.map((_, i) => cross(i, z));
    polyline(ctx, line);
    paint(ctx, null, alpha('#000', 0.71), 2.6);
    polyline(
      ctx,
      line.map(([x, y]) => [x, y + 1.4]),
    );
    paint(ctx, null, alpha(bright, 0.45 - 0.012 * j), 1.01);
  }
  // Reach black before the bottom complication can cover the count.
  const fade = ctx.createLinearGradient(0, 304, 0, 381);
  fade.addColorStop(0, '#00000000');
  fade.addColorStop(0.39, '#0000003a');
  fade.addColorStop(0.74, '#000000db');
  fade.addColorStop(1, '#000000ff');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 304, 480, 180);

  ctx.restore();
  trail(ctx, p, start);
  return canvas;
}

function numerals(p: Palette, minutes: boolean, dim: boolean): BitmapFontArt {
  return {
    cell: [90, 130],
    chars: '0123456789',
    draw(ch) {
      const shape = glyphs[Number(ch)] as Path2D;
      c.translate(2, 3);
      c.scale(1, 0.917);
      if (dim) {
        c.lineWidth = 2.15;
        c.lineJoin = 'round';
        c.strokeStyle = minutes ? alpha(p.bright, 0.78) : '#d5dee3';
        c.stroke(shape);
      } else {
        c.fillStyle = minutes ? grad(0, 0, 0, 136, p.bright, [0.52, p.bright], p.digits) : '#fff';
        c.fill(shape, 'evenodd');
      }
    },
  };
}

function colon(dim: boolean) {
  for (const y of [157, 206]) box(231, y - 9, 18, 18, 3, dim ? null : '#fff', dim ? '#d5dee3' : null, 1.8);
}

function icon(path: Path2D, x: number, y: number, color: string, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = color;
  c.fill(path, 'evenodd');
  c.restore();
}

function ticks(p: Palette, dim: boolean) {
  c.save();
  c.translate(240, 420);
  if (dim) c.globalAlpha = 0.66;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      c.fillStyle = alpha(p.bright, (1 - i * 0.15) * 0.71);
      const h = i === 0 ? 17 : i === 2 ? 11 : 6;
      c.fillRect(sign * (92 + i * 9) - 1.5, -h / 2, 3, h);
    }
  }
  c.restore();
  icon(shoe, 184, 418, dim ? alpha(p.bright, 0.66) : p.bright, 1.09);
}

function beacon(p: Palette, x: number, pulse: number, summit = 0) {
  const y = ridgeY(x) + 12;
  const light = c.createRadialGradient(x, y, 0, x, y, 23 + pulse * 8);
  light.addColorStop(0, alpha(p.light, 0.8));
  light.addColorStop(1, alpha(p.bright, 0));
  c.fillStyle = light;
  c.fillRect(x - 32, y - 32, 64, 64);
  disc(x, y, 11.5 + pulse * 3, null, alpha('#ffffff', 0.4 + 0.22 * pulse), 1.38);
  disc(x, y, 8.6, '#fff', '#05080b', 3.2);
  if (summit > 0) {
    c.save();
    c.translate(x + 5, y - 16 * summit);
    c.scale(0.63, 0.63);
    c.globalAlpha = summit;
    c.strokeStyle = '#000';
    c.lineWidth = 3.5;
    c.lineJoin = 'round';
    c.stroke(flag);
    c.fillStyle = '#fff';
    c.fill(flag);
    c.restore();
  }
}

export function szczyt(color: keyof typeof palettes): FaceArt {
  const p = palettes[color];
  let ridge: HTMLCanvasElement | undefined;
  function patch(x: number, y: number, w: number, h: number) {
    ridge ??= landscape(p);
    c.drawImage(ridge, 2 * x, 2 * y, 2 * w, 2 * h, x, y, w, h);
  }

  // The goal is live WFF text. The resting frame covers it with the terrain;
  // the summit opens a window so no numbers are baked into the animation.
  function climb(frame: number) {
    const t = frame / 20;
    const u = smooth(t / 0.86) * smooth((4.3 - t) / 1.15);
    const summit = smooth((u - 0.8) / 0.2);
    if (summit < 1) {
      c.save();
      c.globalAlpha = 1 - summit;
      patch(218, 322, 195, 57);
      c.restore();
    }
    if (u <= 0) return;
    const x = mix(start, peak, u);
    patch(102, 285, 66, 66);
    c.save();
    c.translate(0, 12);
    trail(c, p, x);
    c.restore();
    beacon(p, x, 0.5 + 0.5 * sin(min(t, 0.86) * 3.1), summit);
  }

  return {
    art: {
      etch: etching([
        p.light,
        'M178 93 L212 64 L225 78 L249 53 L295 93 M209 94 L225 78 M240 64 L250 72 L257 66 L269 76 M249 53 V28 L270 34 L250 40',
        2.5,
      ]),
      ridge() {
        patch(0, 266, 480, 160);
      },
      colon: () => colon(false),
      outline() {
        c.save();
        c.translate(0, 12);
        trail(c, p, start, true);
        disc(start, ridgeY(start), 4.7, '#fff', '#05080b', 1.7);
        c.restore();
        colon(true);
        ticks(p, true);
      },
      gauges() {
        icon(heart, 117, 84, p.bright, 0.94);
        box(262, 74, 34, 21, 5, null, p.bright, 2.7);
        box(298.5, 80, 3.8, 9, 1.6, p.bright);
        ticks(p, false);
      },
      goal() {
        box(221, 325, 188, 51, 13, '#000000f5', p.bright, 1.8);
        icon(shoe, 246, 350, p.bright, 0.88);
      },
      pulse: { frames: 20, draw: (i) => beacon(p, start, 0.5 + 0.5 * sin((TAU * i) / 20)) },
      climb: { frames: 87, crop: [0, 114, 480, 276], draw: climb },
    },
    fonts: {
      hours: numerals(p, false, false),
      minutes: numerals(p, true, false),
      dimhours: numerals(p, false, true),
      dimminutes: numerals(p, true, true),
    },
  };
}
