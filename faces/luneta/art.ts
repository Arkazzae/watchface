import type { FaceArt } from '@watchface/render';
import {
  at,
  axis,
  box,
  c,
  clearShadow,
  curves,
  dial,
  disc,
  grad,
  grit,
  line,
  poly,
  radial,
  shine,
  TAU,
} from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { dimPin, gold, moon, needle, numerals, pivot, raised, sparkle, stardust } from '../shared/warsztat-sky.ts';

const navy = '#061e40';
const aperture =
  'M128 383C139 253 337 253 352 383Q332 370 313 389Q285 402 268 398Q245 414 222 404Q204 396 183 393Q155 363 128 383Z';
const arch = 'M126 384C137 248 339 248 354 384';
function porcelain() {
  dial(240, radial(160, 28, 520, '#fff', '#f9f7f1', '#e6e2d9'));
  grit(0.15);
  for (let i = 0; i < 60; i++) {
    axis(i * 6, () => {
      const bold = i % 5 === 0;
      line(0, -229, 0, bold ? -213 : -219, navy, bold ? 3.7 : 1.9);
      if (!bold || i === 0) return;
      shine('#3a292470', 3, 1, 2);
      box(-3.3, -209, 6.6, 42, 0.7, grad(-3.3, 0, 3.3, 0, '#805008', '#fff7c0', '#ffe089', '#ac620d'), '#a86d16', 0.6);
    });
  }
  raised(numerals.noon, 225, 62, 0.87, true);
  raised(numerals.two, 256, 62, 0.87, true);
  for (const [x, w] of [
    [169, 76],
    [251, 57],
  ] as const) {
    shine('#4e382745', 1.8, 0, 2);
    box(x, 113, w, 40, 5, '#fff', gold(x + w / 2, 120), 1.2);
    clearShadow();
    box(x + 2, 115, w - 4, 36, 3, grad(x, 115, x, 151, '#af9f85', '#eee8de', '#faf9f2', '#faf8ec'), '#cbba9e', 0.8);
  }
  curves(arch, '#fffffd', 8);
  curves(arch, gold(240, 388), 5.5);
  curves(arch, '#ffecb4', 1.3);
  curves(aperture, '#efebdf', 1, radial(240, 390, 116, '#244981', '#051a40', '#010613'));
  c.clip(new Path2D(aperture));
  stardust(340, 240, 398, 127);
}
function twinkle(frame: number) {
  const stars = [
    [168, 356, 6],
    [207, 324, 9],
    [185, 336, 3.8],
    [197, 365, 4],
    [317, 355, 4.7],
  ] as const;
  for (const [i, [x, y, r]] of stars.entries()) {
    const k = 0.5 + 0.5 * Math.sin(TAU * (frame / 48 + i * 0.37));
    shine('#fff1aa80', 3 * k);
    sparkle(x, y, r * (0.5 + 0.7 * k), gold(x, y));
    clearShadow();
  }
}

function clouds() {
  c.clip(new Path2D(aperture));
  for (const [x, y, r] of [
    [157, 403, 29],
    [192, 407, 41],
    [241, 412, 39],
    [280, 404, 28],
    [317, 397, 28],
    [208, 428, 39],
    [260, 419, 36],
    [306, 416, 42],
  ] as const) {
    disc(x, y, r, grad(x, y - r, x, y, '#2d4b75', '#0c1e39', '#021232'), '#aeadad', 0.6);
  }
}

function comet(frame: number) {
  c.clip(new Path2D(aperture));
  const t = frame / 26;
  c.globalAlpha = Math.sin(Math.PI * t) ** 2;
  const x = 135 + 179 * t,
    y = 374 - 147 * t + 118 * t * t;
  const v = (147 - 236 * t) / 5;
  poly([x - 36, y + v, x, y - 1, x, y + 1], grad(x - 36, y + v, x, y, '#f8f2e600', '#ffe998'));
  sparkle(x, y, 5.5);
}

function hand(length: number, w: number, r: number) {
  return {
    pivot: [240, 240] as [number, number],
    draw() {
      at(240, 240, 0, () => {
        const y = -length,
          eye = y + 30;
        const shape = `M0 ${y}Q3 ${y + 13} 3 ${eye}L${w} 4H${-w}L-3 ${eye}Q-3 ${y + 13} 0 ${y}Z`;
        shine('#150f1566', 3, 1, 3);
        curves(shape, navy, 0.9, grad(-w, 0, w, 0, '#061227', '#003d74', '#031837'));
        clearShadow();
        line(0, eye + 10, 1, -7, '#31598e', 0.7);
        disc(0, eye, r, navy);
        disc(0, eye, r - 3.7, '#f7f6f1', '#547097', 0.7);
      });
    },
  };
}
export const art: FaceArt['art'] = {
  etch: etching(
    [
      '#856f49',
      'M240 87 L246 118 L270 124 L246 130 L240 161 L234 130 L210 124 L234 118 Z M185 137 H195 M190 132 V142 M281 90 V106 M273 98 H289',
    ],
    ['#655336', 'M215 105 Q229 88 253 95 M267 139 Q254 156 229 153'],
  ),
  porcelain,
  twinkle: { frames: 48, draw: twinkle },
  comet: { frames: 27, draw: comet },
  phase: {
    frames: 8,
    draw(frame) {
      c.clip(new Path2D(aperture));
      moon(259, 349, 47, frame);
    },
  },
  clouds,
  hour: hand(146, 7, 13),
  minute: hand(206, 4, 10.5),
  second: {
    pivot: [240, 240],
    draw() {
      shine('#20090c80', 1.5, 0, 1.8);
      line(240, 240, 240, 34, '#bd791f', 2.2);
      clearShadow();
      line(239.4, 240, 239.4, 34, '#ffdd9c', 0.85);
      box(237.5, 29, 5, 24, 0.8, grad(238, 0, 242, 0, '#f04329', '#b01208'));
    },
  },
  pin: pivot,
  dim() {
    for (let i = 0; i < 12; i++)
      axis(i * 30, () => {
        line(0, -223, 0, -203, i % 3 ? '#896733' : '#ceab64', 2.7);
      });
    curves(arch, '#9b7938', 1.3);
    sparkle(206, 333, 7, '#9f783a');
    sparkle(190, 363, 4, '#947535');
  },
  dimPhase: {
    frames: 8,
    draw(frame) {
      moon(259, 349, 37, frame, true);
    },
  },
  dimHour: needle(146, 7, '#aaa59a'),
  dimMinute: needle(206, 4.5, '#aaa59a'),
  dimPin,
};
export const fonts: FaceArt['fonts'] = {};
