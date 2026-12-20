import type { FaceArt } from '@watchface/render';
import { c, curves, disc, grad, radial, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { clamp, colon, figures, flock, forecast } from '../shared/teren.ts';

const banks = new Path2D(
  'M155 335Q245 340 297 335Q183 345 308 350C415 355 350 366 278 371C177 382 384 382 421 412L411 459C358 377 260 423 101 413C36 407 108 378 228 370C365 359 182 359 155 335Z',
);
const ink = '#ff9345';

function landscape() {
  c.save();
  c.beginPath();
  c.rect(78, 180, 325, 163);
  c.clip();
  disc(233, 317, 132, radial(218, 198, 199, '#ffb42c', '#ff6900', '#fd3417'));
  c.restore();
  curves(
    'M0 265C108 251 177 341 297 309S433 263 480 280V391H0Z',
    null,
    1,
    grad(34, 264, 135, 360, '#f44960', '#b01a5a'),
  );
  curves('M0 289C117 275 268 398 480 299V403H0Z', null, 1, grad(76, 306, 211, 361, '#aa225e', '#61175f'));
  curves('M0 381C176 308 290 312 480 296V405H0Z', null, 1, grad(250, 308, 358, 342, '#53175f', '#411659'));
  curves('M0 302C102 283 168 367 310 352L0 423Z', null, 1, grad(102, 297, 100, 382, '#301667', '#080f42'));
  curves('M0 357C134 353 246 389 340 381L0 443Z', null, 1, grad(180, 357, 155, 411, '#0f103e', '#040521'));
  curves(
    'M234 344C295 347 390 287 488 291V449C453 438 382 396 234 386Z',
    null,
    1,
    grad(321, 303, 358, 407, '#251664', '#0b0f3e', '#281355'),
  );
  c.fillStyle = radial(215, 350, 196, '#ffda61', '#ff9035', '#f53d49', '#8b135e');
  c.fill(banks);
  colon(126, 10, '#ffffff');
}

function reflection(i: number) {
  const phase = i / 40;
  c.save();
  c.clip(banks);
  c.lineCap = 'round';
  for (let n = 0; n < 19; n++) {
    const u = (phase + n / 19) % 1;
    const x = 214 + 96 * Math.cos(n * 27) + 24 * Math.sin(TAU * u);
    const y = 339 + 74 * u;
    const length = (2 + 12 * u) * Math.sin(Math.PI * u);
    c.globalAlpha = 0.68 * Math.sin(Math.PI * u);
    c.strokeStyle = '#ffed9d';
    c.lineWidth = 0.9 + u;
    c.beginPath();
    c.moveTo(x - length, y);
    c.lineTo(x + length, y);
    c.stroke();
  }
  c.restore();
}

export const { art, fonts }: FaceArt = {
  art: {
    etch: etching(
      ['#925539', 'M264 344 H311 M273 352 H340 M259 389 H304 M249 397 H282 M182 367 H244 M159 358 H184'],
      ['#603a48', 'M111 352 H144 M270 407 H293 M327 393 H351'],
    ),
    landscape,
    birds: {
      frames: 96,
      draw(i) {
        const t = i / 96;
        c.globalAlpha = clamp(Math.min(t, 1 - t) * 7);
        flock(t, 108 + 262 * t, 254 + 7 * Math.cos(TAU * t), 1, '#130818');
      },
    },
    reflection: { frames: 40, draw: reflection },
    sky: { frames: 16, draw: (i) => forecast(i, 201, 437, '#fff', 1.18) },
    ambient() {
      colon(126, 10, '#ffc190', false, true);
      curves('M114 290A129 129 0 0 1 354 284', '#a34817', 2);
      curves('M38 278C154 279 209 364 294 328S406 285 442 288', '#8c3555', 1.7);
      curves('M302 336Q166 344 298 350C408 355 356 366 279 372C132 387 120 397 121 401', ink, 1.3);
      flock(0.4, 233, 251, 0.9, '#b07651');
    },
  },
  fonts: { time: figures(77, 104, 'round'), dim: figures(77, 104, 'round', '#ccd5db', true) },
};
