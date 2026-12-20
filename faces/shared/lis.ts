import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { c, curves, grad, type Paint, rng } from '@watchface/render/paint';
import { etching } from './etching.ts';

const colors = [
  // night, fir, fog, rim, sparks, body, shadow, fur, sun, cream, blush, dark, eyes
  [
    '#02141c',
    '#086157',
    '#4cb293',
    '#61c5a5',
    '#ffda72',
    '#ff7928',
    '#98231b',
    '#cf3919',
    '#ffba51',
    '#fff3c9',
    '#f9b568',
    '#350e19',
    '#ee8d25',
  ],
  [
    '#080e28',
    '#284785',
    '#74b1ed',
    '#97ccff',
    '#b3f4ff',
    '#e1e9ff',
    '#4e5386',
    '#8397cc',
    '#fff7fb',
    '#fcffff',
    '#becaf0',
    '#101830',
    '#4cbdef',
  ],
  [
    '#170f28',
    '#632f63',
    '#d97588',
    '#d996c9',
    '#ffd0a1',
    '#ff905d',
    '#882235',
    '#dc4250',
    '#ffc378',
    '#fff0d6',
    '#f3ac7f',
    '#361125',
    '#ffb43a',
  ],
] as const;
const { sin, cos, PI } = Math,
  tau = PI * 2;
const alpha = (col: string, k: number) =>
  col +
  Math.round(Math.max(0, Math.min(1, k)) * 255)
    .toString(16)
    .padStart(2, '0');
function smooth(t: number) {
  const x = Math.max(0, Math.min(t, 1));
  return x * x * (3 - 2 * x);
}
function fill(d: string, color: Paint | null, stroke?: Paint, w = 1) {
  curves(d, stroke, w, color);
}
function glow(x: number, y: number, r: number, col: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, alpha(col.slice(0, 7), 0));
  return g;
}
function spot(x: number, y: number, r: number, col: Paint, ry = r) {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, tau);
  c.fill();
}
function stroke(x: number, y: number, u: number, v: number, w: number, col: Paint) {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
export function lis(variant: 0 | 1 | 2): FaceArt {
  const [night, firColor, fog, rim, spark, bodyColor, shade, fur, sun, cream, blush, dark, eyes] = colors[variant];
  const p = { night, fir: firColor, fog, rim, spark, body: bodyColor, shade, fur, sun, cream, blush, dark, eyes };
  let rnd = rng(0);
  function leaf(x: number, y: number, dx: number, dy: number, w: number, col: Paint) {
    const nx = -dy * w,
      ny = dx * w;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + dx * 0.38 + nx, y + dy * 0.38 + ny, x + dx, y + dy);
    c.quadraticCurveTo(x + dx * 0.54 - nx * 0.62, y + dy * 0.54 - ny * 0.62, x, y);
    c.fillStyle = col;
    c.fill();
  }
  function burst(x: number, y: number, r: number, col: Paint) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    fill('M0 -1Q.06 -.08 .7 0Q.06 .08 0 1Q-.06 .08 -.7 0Q-.06 -.08 0 -1', col);
    c.restore();
  }
  function fir(x: number, y: number, h: number, col: Paint) {
    const wide = (0.095 + 0.085 * rnd()) * h;
    stroke(x, y, x, y + h, h * 0.012, col);
    for (let j = 0; j < 21; j++)
      for (const side of [-1, 1]) {
        const z = 0.03 + j * 0.044,
          base = y + z * h;
        const w = side * wide * (0.13 + z) * (0.51 + 0.6 * rnd()),
          dy = h * (0.035 + z * rnd() * 0.1);
        c.beginPath();
        c.moveTo(x, base - h * 0.03);
        for (let i = 1; i <= 5; i++) c.lineTo(x + (w * i) / 5, base + (dy * i) / 5 - h * rnd() * 0.034);
        for (let i = 5; i >= 1; i--) {
          c.lineTo(x + (w * i) / 5, base + (dy * i) / 5 + h * rnd() * 0.034);
          c.lineTo(x + (w * (i - 1)) / 5, base + (dy * i) / 5 + h * 0.006);
        }
        c.lineTo(x, base + h * 0.04);
        c.fillStyle = col;
        c.fill();
      }
  }
  function forest() {
    rnd = rng(1587);
    c.fillStyle = grad(0, 12, 0, 362, p.night, p.fir, p.fog, p.night);
    c.fillRect(0, 0, 480, 480);
    for (let i = 0; i < 13; i++) {
      const x = rnd() * 480,
        y = 130 + rnd() * 114;
      c.save();
      c.translate(x, y);
      c.scale(1, 0.13);
      spot(0, 0, 160, glow(0, 0, 160, alpha(p.rim, 0.29)));
      c.restore();
    }
    for (let i = 0; i < 155; i++) {
      const x = rnd() * 480,
        y = rnd() * 239,
        r = rnd();
      spot(x, y, 0.4 + r, alpha(p.cream, 0.11 + 0.56 * r));
      if (r > 0.96) burst(x, y, 4 + rnd() * 5, p.rim);
    }
    for (let z = 0; z < 4; z++) {
      c.save();
      c.globalAlpha = [0.35, 0.61, 0.8, 1][z] as number;
      const count = 21 - z * 3;
      for (let i = -1; i <= count; i++) {
        const x = (480 * (i + rnd() * 0.7)) / count;
        const y = 188 + 29 * z - 130 * ((x - 240) / 240) ** 2 - 60 * rnd();
        fir(x, y, 356 - y + 25 * rnd(), z < 2 ? p.fir : p.night);
      }
      c.restore();
      if (z < 3) {
        c.fillStyle = grad(0, 173, 0, 317, alpha(p.rim, 0), alpha(p.fog, 0.34));
        c.fillRect(0, 173, 480, 150);
      }
    }
    for (const side of [-1, 1]) {
      c.save();
      if (side === 1) {
        c.translate(480, 0);
        c.scale(-1, 1);
      }
      fir(45, 34, 335, p.night);
      fir(79, 142, 220, p.night);
      c.restore();
    }
    c.fillStyle = grad(0, 0, 0, 240, alpha(p.night, 0.66), alpha(p.night, 0.57), alpha(p.night, 0));
    c.fillRect(0, 0, 480, 240);
    c.fillStyle = grad(0, 272, 0, 475, alpha(p.night, 0), p.night, '#01080e');
    c.fillRect(0, 272, 480, 208);
    for (let i = 0; i < 360; i++) {
      const x = rnd() * 480,
        y = 295 + rnd() * 160;
      leaf(x, y, (240 - x) * 0.12 + rnd() * 15 - 4, -rnd() * 26, 0.19, alpha(i % 3 ? p.fog : p.rim, rnd() * 0.56));
    }
    for (let i = 0; i < 12000; i++)
      spot(rnd() * 480, rnd() * 480, 0.22 + rnd() * 0.5, alpha(i % 2 ? p.cream : p.night, 0.086));
  }
  function fern(x: number, y: number, angle: number, h: number, color: Paint, thick: number) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const stem = (k: number): [number, number] => [h * k * k * 0.33, -h * k];
    for (let j = 1; j <= 16; j++) {
      const k = j / 16,
        [a, b] = stem(k),
        [u, v] = stem(k - 1 / 16);
      stroke(u, v, a, b, 1.8 - 1.42 * k, color);
      for (const s of [-1, 1]) {
        const len = h * (0.08 + 0.085 * sin(k * PI)) * (1 - k * 0.7) * (0.86 + 0.26 * rnd());
        leaf(a, b, s * len + k * len * 0.7, -len * (k + 0.3) + s * k * 0.65 * len, thick, color);
      }
    }
    c.restore();
  }
  function garden() {
    rnd = rng(1721);
    for (const s of [-1, 1]) {
      c.save();
      if (s > 0) {
        c.translate(480, 0);
        c.scale(-1, 1);
      }
      fern(78, 395, -0.7, 148, p.fir, 0.2);
      fern(107, 404, -1.23, 111, p.rim, 0.14);
      fern(136, 431, -0.8, 94, p.fir, 0.32);
      fern(104, 428, -1.51, 95, p.fog, 0.18);
      fern(168, 476, -0.85, 72, p.fog, 0.22);
      fern(210, 486, -1.38, 88, p.fir, 0.31);
      for (let i = 0; i < 90; i++) {
        const x = 23 + rnd() * 173,
          y = 350 + x * 0.71 + rnd() * 27;
        leaf(x, y, 18 * rnd() - 31, -12 - rnd() * 48, 0.2 + rnd() * 0.31, i % 4 ? p.night : p.fir);
        if (i % 11 === 0) {
          spot(x - 17, y - 34, 2.2, p.spark);
          spot(x - 11, y - 39, 1.5, p.spark);
        }
      }
      c.restore();
    }
    for (let i = 0; i < 46; i++) {
      const x = 155 + rnd() * 170,
        y = 470 + rnd() * 18;
      leaf(x, y, rnd() * 31 - 20, -rnd() * 40, 0.36, i % 2 ? p.fir : p.night);
    }
    fern(195, 489, -1.04, 90, p.rim, 0.17);
    fern(221, 492, -0.6, 64, p.fog, 0.29);
    fern(332, 467, 0.78, 74, p.fog, 0.22);
    fern(285, 497, 0.56, 89, p.fir, 0.22);
    for (let i = 0; i < 13; i++) {
      const x = 146 + rnd() * 194,
        y = 428 + rnd() * 30;
      spot(x, y, 1 + rnd() * 1.7, i % 3 ? p.fog : p.spark);
    }
  }
  const back = 'M122 354C127 279 230 215 315 226C393 236 419 311 388 364C328 408 205 409 122 354Z';
  const tail =
    'M371 267C429 319 397 395 314 418Q233 442 158 410L167 417Q119 404 94 369L96 377Q73 351 72 321L67 329Q64 308 77 284Q77 310 113 327L108 316Q144 345 196 352C263 363 346 350 371 267Z';
  const mask =
    'M-75 -1Q-61 -58 0 -56Q60 -57 74 1L83 9L75 11L87 22Q64 26 46 37L54 38Q30 46 12 53L0 60L-13 53Q-35 45 -53 37L-45 36Q-73 24 -87 22L-75 11L-84 10Z';
  function body() {
    rnd = rng(907);
    fill(back, grad(309, 224, 274, 383, p.sun, p.body, p.fur, p.shade, p.dark));
    fill('M190 303Q254 232 322 231Q267 237 249 258L269 254Q233 274 221 302Z', alpha(p.cream, 0.24));
    fill(
      'M169 357C201 312 250 279 281 274Q242 291 249 307Q287 268 331 285Q276 286 277 317Q320 295 338 321L363 387L162 387Z',
      alpha(p.shade, 0.55),
    );
    c.save();
    c.clip(new Path2D(back));
    for (let i = 0; i < 650; i++) {
      const x = 157 + rnd() * 248,
        y = 222 + rnd() * 141;
      leaf(x, y, (310 - y) * 0.23, (x - 278) * 0.14, 0.11, alpha(i % 3 ? p.shade : p.cream, 0.09 + rnd() * 0.25));
    }
    c.restore();
    fill(
      'M140 336Q118 303 191 276Q246 283 290 342Q315 354 317 377L146 375Z',
      grad(197, 291, 233, 355, p.blush, p.cream, p.blush),
    );
    fill('M228 359Q252 320 281 335Q292 325 305 341Q321 348 309 361Z', p.dark);
    fill('M264 344Q277 336 285 346M281 340Q296 332 299 347', null, p.shade, 3);
  }
  function brush() {
    rnd = rng(244);
    fill(tail, grad(265, 318, 252, 433, p.sun, p.body, p.fur, p.shade));
    c.save();
    c.clip(new Path2D(tail));
    fill('M92 375C196 441 374 422 401 292L415 417L188 446Z', alpha(p.shade, 0.36));
    fill('M204 360Q322 386 366 307Q323 367 264 376L289 367Q224 371 204 360', alpha(p.sun, 0.61));
    fill(
      'M67 264L185 333L213 360L169 355Q207 380 234 377Q215 383 196 380Q205 393 227 396L184 391Q205 411 221 412L184 412L201 426L97 411L53 305Z',
      grad(133, 314, 117, 411, p.cream, p.cream, p.blush),
    );
    fill('M94 340Q136 382 190 384L164 387L184 401Q129 383 94 340', alpha(p.blush, 0.73));
    for (let i = 0; i < 760; i++) {
      const x = 66 + rnd() * 336,
        y = 275 + rnd() * 154;
      leaf(
        x,
        y,
        (294 - y) * 0.21,
        (x - 240) * 0.17,
        0.06 + rnd() * 0.068,
        alpha(i % 2 ? p.cream : p.shade, 0.07 + rnd() * 0.21),
      );
    }
    c.restore();
    fill('M309 345Q358 322 371 267M77 284Q77 310 113 327L108 316Q144 345 196 352', null, alpha(p.cream, 0.84), 1.6);
  }
  function ear() {
    fill(
      'M-25 16Q-36 -16 -22 -74Q-16 -84 19 -28L32 -3L24 15Z',
      grad(0, -73, 0, 9, p.dark, p.shade, p.body, p.body),
      p.sun,
      1.3,
    );
    fill('M-18 5Q-25 -22 -17 -57Q-5 -54 17 -8Z', grad(0, -56, 0, 4, p.dark, p.dark, p.shade));
    fill('M-18 2L-15 -28L-9 -15L-7 -26L-3 -15L-1 -22L11 -5Z', p.blush);
    fill('M-26 -45Q-25 -81 -18 -75Q-11 -71 -6 -63', null, p.rim, 2);
  }
  function face() {
    rnd = rng(606);
    fill(mask, grad(0, -54, 0, 52, p.sun, p.body, p.body, p.fur));
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      fill(
        'M0 56Q24 14 48 7L42 11Q53 3 66 5L60 8L78 11L87 22Q64 26 46 37L54 38Q30 46 12 53L0 60Z',
        grad(22, 4, 43, 51, p.cream, p.cream, p.blush),
      );
      fill(
        'M16 20L40 9L55 7L52 3L69 -9L64 -5L70 -11Q56 -38 23 -42Q35 -34 39 -24L31 -29Q43 -13 32 -9L24 -12Z',
        alpha(p.fur, 0.67),
      );
      fill('M8 32Q15 11 31 -4L18 3L29 -17Q20 -9 14 -11L17 -26L4 -11Z', alpha(p.sun, 0.61));
      fill('M20 -2Q29 -17 42 -11Q31 -10 20 -2Z', p.cream);
      for (let i = 0; i < 72; i++) {
        const x = 6 + rnd() * 50,
          y = rnd() * 52 - 33;
        leaf(x, y, x * 0.22, (34 - x) * 0.25, 0.13, alpha(i % 3 ? p.shade : p.cream, 0.1 + rnd() * 0.23));
      }
      for (let i = 0; i < 3; i++) {
        stroke(22, 34 + i * 2, 64 - i * 4, 24 + i * 12, 0.85, alpha(p.dark, 0.64));
        spot(18 + rnd() * 7, 30 + i * 4, 1.17, p.shade);
      }
      c.restore();
    }
    fill('M0 18Q-2 37 -24 40Q-11 60 0 59Q15 57 23 40Q5 36 0 18Z', p.cream);
    fill('M-12 42Q-11 37 0 37Q14 36 12 43Q8 52 0 52Q-8 51 -12 42Z', p.dark);
    spot(-3, 40, 4, alpha(p.cream, 0.6), 1.25);
    fill('M0 50V54Q5 58 10 54M0 54Q-5 58 -10 54', null, p.dark, 1.7);
  }
  function eye(open: number, look: number) {
    if (open > 0.02) {
      c.save();
      c.translate(34, 9);
      c.scale(1, open);
      const d = 'M-14 3Q-10 -13 15 -5Q11 15 -14 3Z';
      fill(d, p.dark);
      c.clip(new Path2D(d));
      spot(0, 0, 10, p.eyes);
      spot(look, 0, 6.6, p.dark, 9);
      spot(-3, -3, 2.4, p.cream);
      spot(3, 2, 1.2, p.cream);
      c.restore();
    }
    c.strokeStyle = p.dark;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(20, 12);
    c.quadraticCurveTo(35, 21 - 25 * open, 50, 5 - 2 * open);
    c.stroke();
  }

  function wake(frame: number) {
    c.lineCap = c.lineJoin = 'round';
    const tap = frame / 16;
    const rise = smooth(tap / 0.68) * smooth((3.42 - tap) / 1.01);
    const open =
      smooth((tap - 0.12) / 0.3) * smooth((2.89 - tap) / 0.41) * (1 - 0.98 * Math.exp(-((tap - 1.91) ** 2) / 0.0027));
    c.save();
    c.translate(183 + 10 * rise, 303 - 29 * rise);
    c.rotate(-0.16 + 0.21 * rise);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      c.translate(47, -32);
      c.rotate(0.65 - 0.42 * rise + s * 0.066 * sin(tap * 10) * rise);
      c.scale(1, 0.88 - 0.08 * rise);
      ear();
      c.restore();
    }
    face();
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      eye(open, s * (sin(tap * 3) * 1.3 - 1));
      c.restore();
    }

    c.restore();
  }

  // Split the lights into two small patches rather than storing the whole forest on every frame.
  function lights(side: number, frame: number) {
    rnd = rng(442 + side);
    const phase = (tau * frame) / 40;
    for (let j = 0; j < 10; j++) {
      const x = rnd() * 103 + 14 + side * 348 + sin(phase + j) * 9,
        y = 190 + rnd() * 139 + 9 * cos(phase + j);
      const k = 0.48 + 0.45 * sin(phase + j * 3.9);
      spot(x, y, 17, glow(x, y, 17, alpha(p.spark, k * 0.54)));
      spot(x, y, 0.9 + 1.5 * k, p.spark);
      if (j % 4 === 0) burst(x, y, 4 + 4 * k, p.cream);
    }
  }

  function clock(dim: boolean): BitmapFontArt {
    return {
      cell: [63, 94],
      chars: '0123456789',
      draw(ch) {
        c.font = '700 111px "Barlow Semi Condensed"';
        c.textBaseline = 'alphabetic';
        c.textAlign = 'center';
        c.lineWidth = 2;
        if (dim) {
          c.strokeStyle = '#c1c2c2';
          c.strokeText(ch, 31.5, 85);
        } else {
          c.fillStyle = p.cream;
          c.fillText(ch, 31.5, 85);
        }
      },
    };
  }

  return {
    art: {
      etch: etching([p.rim, 'M102 211 L116 207 L106 225 L122 221 M137 186 L159 181 L143 206 L165 201', 2.6]),
      forest,
      left: { frames: 40, draw: (i) => lights(0, i) },
      right: { frames: 40, draw: (i) => lights(1, i) },
      body,
      wake: { frames: 56, draw: wake },
      brush,
      garden,
      colon() {
        for (const y of [114, 147]) spot(240, y, 7.8, p.spark);
      },
      dim() {
        for (const y of [114, 147]) spot(240, y, 4, p.rim);
        c.save();
        c.translate(0, -7);
        fill(back, null, p.fir, 1.6);
        fill(tail, '#000', p.body, 1.8);
        fill('M110 316L107 242L153 265Q182 253 205 264L249 230L247 301L263 315L184 352L101 322Z', '#000', p.body, 2);
        fill('M131 311Q149 324 161 310M196 310Q211 323 226 307', null, p.cream, 2.4);
        spot(181, 343, 6, p.cream, 4);

        c.restore();
      },
    },
    fonts: { clock: clock(false), dimclock: clock(true) },
  };
}
