import type { ArtEntry, BitmapFontArt, FaceArt } from '@watchface/render';
import { type Paint, c as target, TAU as tau } from '@watchface/render/paint';
import { etching } from './etching.ts';

// Hand-cut figures, 60 × 94 units. The counters stay open at wrist size.
const numbers = [
  'M30 -1C51 -1 60 17 60 46C60 77 50 95 30 95C9 95 0 77 0 47C0 17 10 -1 30 -1ZM29 5C20 5 18 21 18 45C18 72 21 89 31 89C40 89 42 73 42 49C42 23 39 5 29 5Z',
  'M4 20Q23 12 38 -1L43 0L42 73Q42 87 48 88L58 89L58 94H6V89L17 88Q24 87 24 77L24 19L5 25Z',
  'M1 22Q9 -1 32 -1Q57 -1 58 23Q59 40 36 58L14 76L42 76Q51 76 56 65L60 66L56 94H0V86L20 62Q40 38 39 24C39 6 16 6 6 24Z',
  'M2 18Q10 0 31 -1Q55 -1 55 18Q56 32 35 42Q59 42 59 64Q58 95 19 95Q1 95 1 84Q1 78 9 77C18 76 20 89 27 89Q41 89 41 70Q41 46 12 49L11 44Q37 35 37 22Q37 12 25 11Q12 10 5 21Z',
  'M39 -1H50V58H60V70H50V94H33V70H-1V60ZM7 58H33V17Z',
  'M14 1H56L52 16H17L13 34C39 24 60 36 59 58Q57 94 21 95Q1 96 1 84Q1 77 10 77C18 77 21 89 28 89Q41 88 41 67Q41 39 7 44L4 42Z',
  'M56 3Q28 8 20 40Q29 33 37 33Q59 33 60 61Q60 95 30 95Q0 95 0 55Q1 6 55 -1ZM18 49C16 65 21 89 32 89C46 89 45 42 31 42Q23 42 18 49Z',
  'M4 1H60V7Q29 68 29 94H9Q16 62 49 17H20Q9 17 5 30L0 29Z',
  'M17 47Q2 36 3 22Q4 -1 32 -1Q57 0 57 20Q57 33 40 42Q61 54 60 69Q59 95 29 95Q0 95 0 72Q0 57 17 47ZM34 38Q44 30 44 19Q42 5 29 5C11 6 12 24 34 38ZM23 51C9 65 13 89 31 89C51 89 49 68 23 51Z',
  'M5 91Q32 86 41 55Q33 61 23 61Q1 60 0 33Q0 -1 30 -1Q60 -1 60 39Q60 89 6 95ZM42 46C44 30 39 5 28 5C14 5 15 52 29 52Q37 52 42 46Z',
] as const;
const palettes = [
  {
    paper: '#eee0be',
    mist: '#fcf3dc',
    ink: '#161416',
    jet: '#0f1011',
    fold: '#393134',
    red: '#d52e26',
    top: '#ef442b',
    base: '#a31e25',
    thread: '#fa5337',
    letters: '#151418',
    ivory: '#fff0cc',
    slash: '#fff9d8',
  },
  {
    paper: '#152441',
    mist: '#46648b',
    ink: '#0b1428',
    jet: '#050b19',
    fold: '#21324d',
    red: '#92e6ff',
    top: '#ddfbff',
    base: '#478eda',
    thread: '#5bc7fe',
    letters: '#e0f6ff',
    ivory: '#d4f4ff',
    slash: '#f6ffff',
  },
  {
    paper: '#ffd3d6',
    mist: '#fff0e8',
    ink: '#251429',
    jet: '#1b1121',
    fold: '#54274a',
    red: '#a61650',
    top: '#e74877',
    base: '#95194d',
    thread: '#ff4b80',
    letters: '#311326',
    ivory: '#ffe8eb',
    slash: '#fffbe5',
  },
] as const;

const idleFrames = 72;
const grassFrames = 36;
const birdFrames = 60;
const cutFps = 24;
const cutFrames = 60;
const rest = 3;
const ease = (v: number) => {
  const x = Math.max(0, Math.min(v, 1));
  return x * x * (3 - 2 * x);
};
const windowed = (t: number, a: number, b: number, d: number, e: number) =>
  ease((t - a) / (b - a)) - ease((t - d) / (e - d));
function pose(a: number) {
  const crouch = windowed(a, 0, 0.37, 1.64, 2.4);
  const lean = windowed(a, 0.23, 0.69, 1.52, 2.33);
  const draw = windowed(a, 0.31, 0.64, 1.47, 2.08);
  const rise = windowed(a, 0.35, 0.64, 0.65, 1.03);
  const cut = windowed(a, 0.66, 1.01, 1.14, 1.55);
  const x = 233 - lean * 17 - draw * 44 + cut * 4;
  const y = 282 + crouch * 14 - rise * 40 - cut * 10;
  const turn =
    0.32 - 2.48 * ease((a - 0.4) / 0.27) - 1.78 * ease((a - 0.67) / 0.33) - (tau - 4.26) * ease((a - 1.24) / 0.42);
  return { x, y, crouch, lean, turn };
}

export function ronin(variant: 0 | 1 | 2): FaceArt {
  const p = palettes[variant];
  let c: CanvasRenderingContext2D;
  let seed = 0;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function layer(paint: (frame: number) => void, frames?: number): ArtEntry {
    return {
      frames,
      draw(frame) {
        c = target;
        paint(frame);
      },
    };
  }
  function board(size: number, paint: () => void) {
    const saved = c;
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    c = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    try {
      c.scale(size / 480, size / 480);
      paint();
    } finally {
      c = saved;
    }
    return canvas;
  }
  function trace(a: number[]) {
    c.beginPath();
    c.moveTo(a[0] as number, a[1] as number);
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i] as number, a[i + 1] as number);
  }
  function line(color: string, w: number, ...a: number[]) {
    c.strokeStyle = color;
    c.lineWidth = w;
    trace(a);
    c.stroke();
  }
  function poly(color: Paint, ...a: number[]) {
    c.fillStyle = color;
    trace(a);
    c.closePath();
    c.fill();
  }
  function path(color: string, s: string) {
    c.fillStyle = color;
    c.fill(new Path2D(s));
  }
  function rect(color: Paint, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function oval(color: Paint, x: number, y: number, w: number, h: number, ang = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, ang, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function wash(y: number, Y: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, y, 0, Y);
    for (const [i, color] of colors.entries()) g.addColorStop(i / (colors.length - 1), color);
    return g;
  }
  function conifer(x: number, y: number, h: number, col: string) {
    c.save();
    c.translate(x, y);
    c.scale(h / 36, h / 36);
    poly(
      col,
      0,
      -36,
      -2,
      -26,
      -1,
      -27,
      -5,
      -19,
      -3,
      -21,
      -8,
      -11,
      -5,
      -14,
      -9,
      -5,
      -6,
      -7,
      -12,
      -1,
      12,
      -1,
      7,
      -9,
      10,
      -7,
      4,
      -18,
      6,
      -17,
      2,
      -27,
      3,
      -26,
    );
    c.restore();
  }
  function seal() {
    c.save();
    c.translate(376, 166);
    c.scale(0.79, 0.79);
    c.rotate(0.035);
    c.strokeStyle = p.red;
    c.lineWidth = 1.5;
    c.strokeRect(-16, 0, 32, 58);
    poly(p.red, -13, 3, 14, 2, 13, 55, -13, 55);
    const k = p.paper;
    line(k, 2, -10, 8, -6, 11);
    line(k, 2, -10, 14, -7, 16);
    line(k, 2, -7, 20, -10, 26);
    line(k, 2, 1, 6, 3, 9);
    line(k, 2, -3, 26, -3, 10, 8, 10, 8, 18, -2, 18);
    line(k, 1.8, -3, 14, 8, 14);
    line(k, 2, -4, 26, 2, 24);
    line(k, 2, 1, 18, 4, 23, 10, 26);
    line(k, 2, 5, 22, 10, 18);
    path(k, 'M-2 31L2 32Q1 45 -11 51Q-3 43 -2 31M1 34Q4 44 12 48L8 51Q2 45 1 34');
    for (let i = 0; i < 36; i++) rect(k, random() * 24 - 12, random() * 51 + 3, 0.9, random() * 1.5);
    c.restore();
  }

  function backdrop() {
    seed = 91;
    rect(wash(0, 460, p.paper, p.mist, p.paper), 0, 0, 480, 480);
    const disk = wash(161, 357, p.top, p.red, p.base);
    oval(disk, 164, 265, 101, 101);
    for (let i = 0; i < 440; i++) {
      const a = random() * tau,
        r = 101 + random() * 1.2;
      oval(
        random() > 0.35 ? `${p.red}ae` : p.paper,
        164 + Math.sin(a) * r,
        265 + Math.cos(a) * r,
        random() * 1.4,
        random() * 0.8,
      );
    }
    for (let i = 0; i < 38; i++) {
      const x = random() * 510 - 15,
        y = 194 + random() * 147,
        len = 16 + random() * 124;
      poly(`${p.mist}41`, x - len, y, x - 13, y - 1, x + len, y - 1, x + 14, y + 1);
    }
    for (let j = 0; j < 3; j++) {
      const level = 277 + j * 27,
        points = [];
      let drift = 0;
      for (let x = -2; x < 486; x += 3) {
        drift = drift * 0.85 + random() * 5 - 2.5;
        const y =
          level +
          Math.sin(0.034 * x + j * 1.72) * 14 +
          Math.sin(0.107 * x) * 3 +
          drift +
          22 * Math.sin(x / 105) -
          Math.abs(x - 210) * 0.084;
        points.push(x, y);
      }
      poly(wash(level - 60, level + 51, p.ink + ['67', '8b', 'c0'][j], p.mist), ...points, 485, 398, -4, 398);
      for (let k = 0; k < points.length; k += 2) {
        if (random() > 0.64)
          conifer(
            points[k] as number,
            (points[k + 1] as number) + 4,
            random() * (5 + 6 * j) + 4,
            p.ink + ['33', '4b', '64'][j],
          );
      }
    }
    // A distant gate half lost in the valley mist.
    c.save();
    c.translate(97, 317);
    c.rotate(-0.021);
    c.globalAlpha = 0.72;
    const k = p.ink;
    path(k, 'M-29 -40Q-3 -35 29 -40L26 -35Q1 -31 -26 -35ZM-16 -35L-12 -35L-15 4L-19 4ZM16 -35L12 -35L15 4L19 4Z');
    rect(k, -23, -29, 46, 3);
    rect(k, -2, -37, 4, 9);
    c.restore();
    for (let i = 0; i < 96; i++) {
      const x = random() * 497 - 8;
      conifer(x, 363 + random() * 13, 20 + random() * 40 + Math.abs(219 - x) * 0.12, `${p.ink}70`);
    }
    rect(wash(274, 380, `${p.mist}00`, `${p.mist}9b`, `${p.mist}e6`), 0, 274, 480, 128);
    // Dry branches frame the empty paper without touching the time.
    for (const dir of [-1, 1]) {
      c.save();
      c.translate(dir < 0 ? 0 : 480, 186);
      c.scale(-dir * 0.84, 1);
      path(p.ink, 'M-10 -29Q11 -69 51 -76L76 -99L63 -78L99 -86L72 -72L55 -71L37 -63L9 -28L0 -11Z');
      line(p.ink, 1.6, 42, -69, 71, -58, 83, -59);
      line(p.ink, 1.5, 37, -61, 34, -91, 45, -109);
      for (let i = 0; i < 18; i++) {
        const x = 21 + random() * 64,
          y = -51 - x * 0.34 + random() * 23;
        oval(i % 3 ? p.ink : p.red, x, y, random() * 6 + 2, 1 + random() * 1.9, -0.6 + random() * 1.5);
      }
      c.restore();
    }
    seal();
    // Fine translucent fibres and uneven pigment are baked once per palette.
    for (let i = 0; i < 2600; i++) {
      const x = random() * 480,
        y = random() * 480;
      line(i % 2 ? `${p.ink}15` : `${p.mist}50`, 0.15 + random() * 0.6, x, y, x + random() * 7, y + random() * 3 - 1.5);
    }
    const pixels = c.getImageData(0, 0, 720, 720);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const g = (random() + random() - 1) * 17;
      for (let j = 0; j < 3; j++) pixels.data[i + j] = (pixels.data[i + j] as number) + g;
    }
    c.putImageData(pixels, 0, 0);
  }
  let paper: HTMLCanvasElement | undefined;
  const background = () => (paper ??= board(720, backdrop));
  function landscape() {
    c.drawImage(background(), 0, 0, 480, 480);
    rect(p.jet, 0, 418, 480, 62);
  }

  // Harmonics of one turn keep all motion continuous across the loop boundary.
  function birds(frame: number) {
    const t = (tau * frame) / birdFrames;
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(103 + i * 20 + 3 * Math.sin(t), 218 + Math.sin(i * 1.6) * 11 + 2 * Math.sin(t + i));
      c.scale(1 - i * 0.11, 0.8 + 0.35 * Math.sin(t * 2 + i));
      path(p.jet, 'M-12 -6Q-5 -6 0 -1Q4 -4 12 -3Q4 -2 0 3Q-6 -4 -12 -6');
      c.restore();
    }
  }
  function scarf(x: number, y: number, t: number, k: number, tail: 0 | 1) {
    const top: number[] = [],
      bottom: number[] = [];
    for (let i = 0; i <= 44; i++) {
      const a = i / 44;
      const X = x + a * ((tail ? 123 : 152) + 21 * k);
      const Y =
        y -
        (2 + 16 * k) * a +
        (tail ? 10 * a : 0) +
        Math.sin(a * 8 - t * 2 + tail) * a * 10 +
        Math.sin(a * 16 - t * 3) * a * 3;
      const h = (tail ? 6 : 11) * (1 - a ** 3) + Math.sin(a * 10 - t * 3) * 1.3;
      top.push(X, Y);
      bottom.unshift(X, Y + h);
    }
    poly(tail ? p.base : p.red, ...top, ...bottom);
    line(tail ? p.red : p.thread, 1, ...top);
  }

  function slash(age: number) {
    if (age < 0.738 || age > 1.5) return;
    const length = windowed(age, 0.738, 0.89, 1.05, 1.48);
    c.save();
    c.globalAlpha = length;
    const outer: number[] = [],
      inner: number[] = [],
      highlight: number[] = [];
    for (let i = 0; i <= 45; i++) {
      const a = i / 45;
      const b = pose(0.738 + a * (Math.min(age, 1.02) - 0.738));
      const w = Math.sin(a * Math.PI) ** 0.72 * (10 + length * 19);
      const co = Math.cos(b.turn),
        si = Math.sin(b.turn);
      outer.push(b.x + (131 + w * 0.3) * co, b.y + (131 + w * 0.3) * si);
      inner.unshift(b.x + (131 - w) * co, b.y + (131 - w) * si);
      highlight.push(b.x + 139 * co, b.y + 139 * si);
    }
    c.shadowColor = p.thread;
    c.shadowBlur = 15 * c.getTransform().a;
    poly(p.slash, ...outer, ...inner);
    line(p.slash, 2.3, ...highlight);
    c.shadowBlur = 0;
    line(p.red, 1.7, ...outer);
    c.restore();
  }
  function traveller(t: number, a: number) {
    const b = pose(a),
      { crouch: k, lean: q } = b,
      dx = -26 * q,
      dy = 14 * k + 1.4 * Math.sin(t);
    const wind = windowed(a, 0.28, 0.8, 1.23, 2.19);
    const X = 269 + dx,
      Y = 227 + dy;
    const black = p.jet,
      fold = p.fold,
      lit = p.ivory;
    // The feet stay planted. Hip movement changes the folds of both hakama legs.
    const hip = 279 + dx * 0.53,
      H = 295 + dy;
    for (const side of [-1, 1]) {
      c.save();
      c.translate(side < 0 ? 217 : 325, 391);
      c.scale(side, 1);
      poly(black, -8, -28, 11, -29, 10, -7, 28, 2, 28, 6, -11, 6, -12, -4);
      line(fold, 2, -6, -14, 9, -14, 3, -9);
      c.restore();
    }
    poly(
      black,
      hip - 28,
      H - 7,
      hip + 28,
      H - 2,
      348,
      369,
      339,
      375,
      345,
      379,
      316,
      381,
      304,
      375,
      294,
      380,
      272,
      340,
      248,
      386,
      233,
      381,
      218,
      386,
      192,
      374,
      203,
      366,
      195,
      366,
    );
    poly(fold, hip - 10, H + 6, 234, 374, 225, 370);
    poly(fold, hip + 9, H + 2, 323, 375, 307, 365);
    poly(fold, hip - 18, H + 16, 207, 362, 216, 360);
    poly(fold, hip, H + 18, 285, 359, 268, 345);
    for (let i = 0; i < 9; i++) {
      if (i === 4) continue;
      const u = i / 9;
      line(i % 3 ? fold : black, 1, hip - 25 + u * 50, H + 7, 200 + u * 142, 371 + 3 * Math.sin(i));
    }
    // The scabbard remains at the belt as the sword leaves it.
    c.save();
    c.translate(hip - 20, H - 4);
    c.rotate(0.31 - 0.145 * q);
    path(black, 'M0 -6L73 -5Q127 -5 167 -13L168 -8Q112 4 60 5L0 5Z');
    line(fold, 1, 33, -3, 111, -6, 164, -12);
    line(p.red, 2, 160, -11, 161, -7);
    rect(p.red, 1, -6, 4, 11);
    c.restore();
    // Kimono skirt and wind-tossed rear sleeve.
    const drift = 4 * Math.sin(t * 2) + 9 * wind;
    poly(
      black,
      X - 14,
      Y - 4,
      X + 22,
      Y - 2,
      X + 48,
      Y + 8,
      349 + drift,
      310 + dy,
      373 + drift,
      326,
      350,
      326,
      361 + drift,
      335,
      316,
      H + 29,
      341 + drift,
      349,
      314,
      H + 44,
      hip + 11,
      H + 11,
      hip - 32,
      H + 5,
      X - 33,
      Y + 23,
    );
    poly(fold, X + 28, Y + 5, 340 + drift, 310, 310, H - 7);
    poly(fold, X + 28, Y + 14, hip + 4, H - 15, X - 15, Y - 3, hip + 7, H - 28);
    poly(fold, hip + 4, H + 2, 345, 331, 312, H + 12);
    line(`${lit}69`, 1.2, X + 25, Y + 3, X + 50, Y + 12, 335 + drift, 296 + dy);
    poly(black, hip - 33, H - 13, hip + 29, H - 18, hip + 35, H - 2, hip - 33, H + 2);
    line(p.red, 3, hip - 30, H - 8, hip + 29, H - 11);
    line(p.thread, 1, hip + 2, H - 6, hip + 30, H - 9);
    // Cowl, neck, nose and topknot in profile.
    c.save();
    c.translate(X, Y);
    path(
      black,
      'M-20 -34L23 -34L27 -11L38 -2L31 1L46 3L31 6L23 1L18 8L-11 10L-12 0L-18 2L-21 -1L-21 -6L-25 -8L-21 -15Z',
    );
    path(fold, 'M9 -26Q15 -4 0 2L13 -1L22 -8L17 -26Z');
    path(lit, 'M-21 -15L-15 -13L-20 -8L-23 -8Z');
    path(lit, 'M-11 -3L-2 -8L-7 -2L-14 1Z');
    c.restore();
    scarf(X + 12, Y - 4, t, wind, 1);
    scarf(X + 13, Y - 5, t, wind, 0);
    poly(p.red, X - 18, Y - 1, X, Y + 2, X + 24, Y - 7, X + 31, Y, X + 6, Y + 14, X - 16, Y + 8);
    poly(p.thread, X - 18, Y - 1, X + 4, Y + 3, X + 21, Y - 4, X + 2, Y + 7);
    // Woven conical kasa. The slant increases when the wearer lunges.
    c.save();
    c.translate(X - 3, Y - 23);
    c.rotate(-0.16 - 0.17 * q + 0.015 * Math.sin(t));
    path(black, 'M-65 3Q-31 -19 -8 -34L1 -38L12 -33L62 -3L66 2Q5 13 -65 3');
    poly(fold, -56, 0, -3, -36, 37, -13, 54, -3, 10, 0);
    poly(black, -56, 0, -14, -28, -34, -2, -10, -29, -20, -2, 22, -1, 10, -31, 47, -6, 57, 0);
    for (let i = -16; i <= 16; i++) {
      const x = i * 3.55;
      line(i % 5 === 0 ? `${lit}7b` : black, 1, x * 0.09, -33, x, -2 + Math.cos(i * 0.38) * 0.7);
    }
    path(black, 'M-69 1Q0 -3 68 -1L63 4Q13 11 -67 4Z');
    line(lit, 1.4, -61, 1, -26, 0, 18, -1, 57, 0);
    line(p.red, 2, -4, -36, 3, -37, 9, -33);
    for (const x of [-53, -46, 42, 49, 59]) line(black, 1, x, 3, x + 1, 7 + Math.sin(x) * 4);
    c.restore();
    // Forward sleeve, wrist and blade share the same moving grip.
    const { x, y } = b;
    poly(
      black,
      X - 15,
      Y + 6,
      X - 30,
      Y + 10,
      x + 6,
      y - 8,
      x - 6,
      y + 4,
      x + 23,
      y + 29,
      hip - 13,
      H + 4,
      X + 5,
      Y + 21,
    );
    poly(fold, X - 17, Y + 10, x + 13, y - 3, x + 22, y + 6, X - 10, Y + 23);
    line(`${lit}9c`, 1, X - 22, Y + 8, x + 6, y - 7, x - 4, y);
    line(fold, 3, x + 3, y + 8, x + 22, y + 25);
    slash(a);
    c.save();
    c.translate(x, y);
    c.rotate(b.turn);
    const blade = windowed(a, 0.51, 0.773, 1.4, 1.68);
    if (blade > 0.01) {
      c.save();
      c.scale(blade, 1);
      path(black, 'M12 -5L131 -4L138 0Q82 5 12 3Z');
      path(p.slash, 'M12 -4L132 -3L137 0Q80 2 12 1Z');
      line(p.thread, 1, 20, -3, 90, -3, 129, -2);
      c.restore();
    }
    rect(black, -27, -4, 44, 8);
    rect(p.red, -26, -4, 3, 8);
    for (let i = -22; i < 15; i += 5) line(lit, 1.2, i, -2, i + 3, 2);
    oval(black, 15, 0, 3.8, 13);
    line(p.red, 1, 17, -8, 17, 8);
    oval(black, 0, 0, 10, 8);
    line(`${lit}a8`, 1, -8, -4, -2, -5, 5, -4);
    c.restore();
  }
  function ground(t: number, a: number) {
    c.save();
    c.beginPath();
    c.rect(0, 0, 480, 420);
    c.clip();
    seed = 193;
    const wind = windowed(a, 0.5, 0.92, 1.03, 1.84);
    path(p.jet, 'M0 371Q82 403 150 394L206 389L259 394L321 388L403 376L480 368V480H0Z');
    for (let i = 0; i < 195; i++) {
      const x = random() * 480,
        edge = Math.abs(245 - x) / 245;
      const y = 403 - 15 * (x / 480) + random() * 20;
      const h = (random() * 0.88 + 0.12) * (10 + edge ** 2 * 133);
      const dx = h * (0.25 + 0.13 * Math.sin(t + x * 0.041) + random() * 0.42 + wind * 0.6);
      c.fillStyle = i % 6 ? p.jet : p.fold;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + dx * 0.32, y - h * 0.8, x + dx, y - h);
      c.quadraticCurveTo(x + dx * 0.41, y - h * 0.69, x + 2.7, y);
      c.fill();
      if (h > 44 && i % 3 === 0) oval(p.jet, x + dx, y - h, 10, 2, -0.69);
    }
    for (let i = 0; i < 57; i++) {
      const x = 110 + random() * 260,
        y = 391 + random() * 23;
      line(i % 3 ? p.jet : p.fold, random() * 2, x, y, x + random() * 29, y - 1);
    }
    c.restore();
  }

  const leafShape =
    variant === 2 ? 'M-1 0Q-.3 -1.32 1 -.28L.7 0L1 .23Q-.3 1.27 -1 0' : 'M-1 0Q-.2 -.97 1 0Q-.24 .92 -1 0';
  function leaf(color: string, width: number) {
    return layer((frame) => {
      const tilt = (frame - 3) / 3;
      c.translate(240, 240);
      c.rotate(tilt * 1.2);
      c.scale(width, width * (0.5 + 0.45 * tilt));
      path(color, leafShape);
    }, 7);
  }
  function gust(age: number) {
    const strength = windowed(age, 0.45, 0.82, 1.18, 2.12);
    if (!strength) return;
    seed = 684;
    // The first fourteen leaves travel independently across the dial in WFF.
    for (let i = 0; i < 14 * 4; i++) random();
    for (let i = 14; i < 48; i++) {
      const radius = 77 + random() * 139 + age * 9;
      const w = 2.8 + random() * 5,
        phase = random() * tau;
      const angle = phase - age * 2.9;
      const x = 235 + Math.cos(angle) * radius,
        y = 273 + Math.sin(angle) * radius * 0.54;
      if (x > 210 && x < 304 && y > 191 && y < 275) continue;
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(w, w * (0.5 + 0.45 * Math.sin(phase + age * 4)));
      c.globalAlpha = strength * ease((y - 166) / 18);
      path(i % 5 === 0 ? p.ink : i % 4 ? p.red : p.thread, leafShape);
      c.restore();
    }
  }

  const stance = (frame: number) => traveller((tau * frame) / idleFrames, rest);
  const reeds = (frame: number) => ground((tau * frame) / grassFrames, rest);

  // The tap can interrupt any idle frame. Cover only the union of their silhouettes
  // with the original paper so that the birds and leaves can keep moving behind the blade.
  function emptyStage() {
    return board(960, () => {
      for (let f = 0; f < idleFrames; f++) stance(f);
      for (let f = 0; f < grassFrames; f++) reeds(f);
      // Expand the mask over the antialiasing fringe before making it opaque.
      c.save();
      c.resetTransform();
      c.filter = 'blur(1px)';
      c.drawImage(c.canvas, 0, 0);
      c.restore();
      const mask = c.getImageData(0, 0, 960, 960);
      for (let i = 3; i < mask.data.length; i += 4) if (mask.data[i]) mask.data[i] = 255;
      c.putImageData(mask, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.drawImage(background(), 0, 0, 480, 480);
    });
  }
  let stage: HTMLCanvasElement | undefined;
  function attack(frame: number) {
    if (frame === cutFrames) return;
    const age = (frame + 0.5) / cutFps;
    c.save();
    c.beginPath();
    c.rect(0, 0, 480, 420);
    c.clip();
    stage ??= emptyStage();
    c.drawImage(stage, 0, 0, 480, 480);
    traveller((age * tau) / 4, age);
    ground(age * 2, age);
    gust(age);
    c.globalCompositeOperation = 'destination-in';
    c.globalAlpha = windowed(age, 0, 0.16, 2.28, cutFrames / cutFps);
    rect('#fff', 0, 0, 480, 480);
    c.restore();
  }

  function numerals(ambient: boolean): BitmapFontArt {
    return {
      cell: [66, 94],
      chars: '0123456789',
      draw(ch) {
        const glyph = new Path2D(numbers[Number(ch)] as string);
        target.translate(3, 2);
        target.scale(1, 0.95);
        if (ambient) {
          target.strokeStyle = p.ivory;
          target.lineWidth = 1.5;
          target.stroke(glyph);
        } else {
          target.fillStyle = p.letters;
          target.fill(glyph, 'evenodd');
        }
      },
    };
  }
  function colon(ambient: boolean) {
    c.save();
    c.translate(240, 66);
    c.scale(1, 0.95);
    for (const y of [28, 67]) oval(p.red, 0, y, ambient ? 3.5 : 6.7, ambient ? 3.5 : 7.8, 0.29);
    c.restore();
  }
  function gauges() {
    oval(p.red, 235, 435, 2, 6, 0.22);
    c.strokeStyle = p.ivory;
    c.lineWidth = 1.6;
    c.strokeRect(249, 430, 16, 10);
    rect(p.ivory, 267, 433, 2, 4);
  }
  function outline() {
    c.lineWidth = 1.6;
    c.strokeStyle = p.red;
    c.beginPath();
    c.arc(207, 275, 85, 1.09, 5.67);
    c.stroke();
    line(p.ivory, 1.6, 172, 251, 232, 206, 293, 222, 235, 236, 172, 251);
    line(p.ivory, 1.3, 217, 240, 220, 256, 228, 260, 197, 269, 179, 311);
    line(p.ivory, 1.5, 254, 233, 259, 248, 293, 258, 318, 309);
    line(p.red, 2, 220, 256, 240, 262, 266, 249, 308, 252, 338, 241);
    line(p.ivory, 1.5, 181, 297, 224, 316, 270, 330, 373, 347);
    line(p.ivory, 2, 208, 297, 200, 315);
    line(p.ivory, 1.5, 212, 316, 185, 370, 224, 376, 245, 342, 274, 378, 309, 372, 278, 333);
  }

  return {
    art: {
      etch: etching([
        p.red,
        'M322 206 Q351 211 353 189 Q336 188 322 206 M366 243 Q359 222 381 217 Q385 233 366 243 M379 271 Q402 274 400 257 Q382 258 379 271',
        2.2,
      ]),
      landscape: layer(landscape),
      birds: layer(birds, birdFrames),
      leaf: leaf(p.red, 5),
      broadLeaf: leaf(p.red, 7),
      thread: leaf(p.thread, 5.5),
      ink: leaf(p.ink, 5),
      stance: layer(stance, idleFrames),
      reeds: layer(reeds, grassFrames),
      katana: layer(attack, cutFrames + 1),
      colon: layer(() => colon(false)),
      gauges: layer(gauges),
      ambient: layer(() => {
        outline();
        colon(true);
      }),
    },
    fonts: { dial: numerals(false), dim: numerals(true) },
  };
}
