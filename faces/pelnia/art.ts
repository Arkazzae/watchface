import type { FaceArt } from '@watchface/render';
import {
  arc,
  at,
  axis,
  box,
  c,
  clearShadow,
  curves,
  dial,
  disc,
  grad,
  line,
  poly,
  radial,
  rng,
  shine,
  TAU,
} from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { dimPin, gold, moon, needle, numerals, pivot, raised, sparkle, stardust } from '../shared/warsztat-sky.ts';

function night() {
  dial(240, radial(240, 337, 345, '#164d99', '#07142f', '#010615'));
  // An engraved sunburst fans out from behind the moon.
  for (let i = -34; i <= 34; i++) {
    at(240, 397, i * 2.7, () => {
      const k = i % 2 ? '#3764b762' : '#8bb1ed55';
      line(0, 0, 0, -410, grad(0, -95, 0, -404, k, '#2358b142', '#142c5100'), 1.4);
      line(-1.6, 0, -1.6, -410, grad(0, -95, 0, -410, '#02081cdd', '#0004187c', '#03031600'), 2.2);
    });
  }
  stardust(3400, 240, 240, 240);
  disc(240, 395, 93, '#040919', gold(240, 395), 3);
  disc(240, 395, 89, radial(240, 375, 94, '#e7b560', '#986839', '#0b1831', '#051337'));
}

function cloud(x: number, y: number, r: number) {
  const random = rng(x);
  disc(x, y, r, radial(x - r * 0.16, y - r * 1.04, r * 1.25, '#265baa', '#081735', '#040713', '#020611'));
  c.save();
  c.clip();
  for (let i = 0; i < 800; i++) {
    c.globalAlpha = random() ** 3 * 0.62;
    disc(
      x + (random() - 0.5) * r * 2,
      y + (0.33 * random() - 1) * r,
      0.25 + 0.39 * random(),
      i % 4 ? '#6c9dff' : '#fed492',
    );
  }
  c.restore();
  arc(x, y, r, -90, 90, grad(x - r, y - r, x + r, y - r, '#553e28', '#ffe3aa', '#946431'), 1.4);
}
function clouds() {
  cloud(120, 432, 60);
  cloud(358, 420, 53);
  cloud(69, 440, 48);
  cloud(414, 429, 50);
  cloud(184, 448, 48);
  cloud(285, 443, 54);
  cloud(350, 464, 48);
  cloud(125, 473, 63);
  cloud(232, 483, 68);
  cloud(321, 485, 53);
  cloud(168, 503, 66);
  cloud(267, 511, 61);
  for (let i = 0; i < 12; i++) {
    if (i === 0 || i === 3 || i === 9) continue;
    axis(i * 30, () => {
      shine('#010414', 4, 1, 3);
      box(-3.2, -232, 6.4, 48, 0.5, grad(-3.2, 0, 3.2, 0, '#8e5a1a', '#fff7cc', '#f6c67b', '#9c5412'), '#fff1c8', 0.5);
    });
  }
  raised(numerals.noon, 225, 47, 0.97);
  raised(numerals.two, 256, 47, 0.97);
  raised(numerals.three, 443, 240, 0.97);
  raised(numerals.nine, 37, 240, 0.97);
}
function blink(frame: number) {
  const stars = [
    [154, 307, 13],
    [365, 333, 12],
    [266, 280, 5],
    [126, 335, 4],
    [322, 301, 6],
    [203, 277, 3],
  ] as const;
  stars.forEach(([x, y, r], i) => {
    const strength = 0.5 + 0.5 * Math.cos(TAU * (frame / 48 + i * 0.34));
    shine('#edaa43', 3 + strength * 3);
    sparkle(x, y, r * (0.5 + 0.7 * strength), gold(x, y));
    clearShadow();
  });
}
function meteor(frame: number) {
  const t = frame / 35,
    x = 80 + 320 * t,
    y = 192 - 104 * t;
  c.globalAlpha = Math.sin(Math.PI * t) ** 2;
  const g = grad(x - 95, y + 31, x, y, '#ffb45600', '#eac59044', '#fff7cc');
  poly([x - 95, y + 31, x, y - 1, x, y + 1], g);
  sparkle(x, y, 7);
}

function spear(length: number, w: number) {
  return {
    pivot: [240, 240] as [number, number],
    draw() {
      at(240, 240, 0, () => {
        const y = -length;
        const shape = `M0 ${y} L${w} -62 L2 0 H-2 L${-w} -62Z`;
        shine('#000e', 5, 1.5, 3);
        curves(shape, '#ffdb98', 1, grad(0, y, 0, 0, '#d89845', '#ffefbf', '#aa692c', '#f3c078'));
        clearShadow();
        poly([0, y, w, -62, 2, 0, 0, 0], grad(0, y, 0, 0, '#ffedcb', '#985715', '#7e491a', '#ecc280'));
        line(0, y, 0, 0, '#fff1c4', 0.9);
        line(-w, -62, 0, y, '#ffeecc', 1);
      });
    },
  };
}
export const art: FaceArt['art'] = {
  etch: etching(
    ['#64523d', 'M157 111 L190 115 L211 141 L241 128 L257 95 L309 90 L327 119'],
    [
      '#ae905c',
      'M156 105 V117 M150 111 H162 M208 141 H213 M210 138 V144 M252 95 H262 M257 90 V100 M303 90 H315 M309 84 V96 M324 119 H330 M327 116 V122',
      2.3,
    ],
  ),
  night,
  clouds,
  moon() {
    moon(240, 378, 64);
  },
  blink: { frames: 48, draw: blink },
  meteor: { frames: 36, draw: meteor },
  hour: spear(137, 11),
  minute: spear(207, 4.6),
  pin: pivot,
  dim() {
    for (let i = 0; i < 12; i++)
      axis(i * 30, () => {
        line(0, -225, 0, -209, '#926d3b', 2);
      });
    arc(240, 383, 59, -89, 89, '#a87945', 1.5);
    curves('M133 383Q172 359 207 391Q240 365 271 390Q298 358 347 376', '#5979a1', 1.5);
    sparkle(148, 332, 7, '#a68151');
    sparkle(321, 308, 5, '#a68151');
  },
  dimHour: needle(137, 9, '#cca668'),
  dimMinute: needle(207, 5, '#cca668'),
  dimPin,
};
export const fonts: FaceArt['fonts'] = {};
