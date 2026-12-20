import type { BitmapFontArt } from '@watchface/render';
import { c, rng, TAU } from '@watchface/render/paint';
import { cycle, glow, painting } from '../shared/illustration.ts';

const masks = [
  ['01110', '11011', '11011', '11011', '11011', '11011', '01110'],
  ['00110', '01110', '00110', '00110', '00110', '00110', '11111'],
  ['11110', '00011', '00011', '01110', '11000', '11000', '11111'],
  ['11110', '00011', '00011', '01110', '00011', '00011', '11110'],
  ['11011', '11011', '11011', '11111', '00011', '00011', '00011'],
  ['11111', '11000', '11000', '11110', '00011', '00011', '11110'],
  ['01111', '11000', '11000', '11110', '11011', '11011', '01110'],
  ['11111', '00011', '00011', '00110', '00110', '01100', '01100'],
  ['01110', '11011', '11011', '01110', '11011', '11011', '01110'],
  ['01110', '11011', '11011', '01111', '00011', '00011', '11110'],
];
function stamp(pattern: string[], x: number, y: number, step: number, color: string) {
  c.fillStyle = color;
  pattern.forEach((row, j) => {
    [...row].forEach((value, i) => {
      if (value === '1') c.fillRect(x + step * i, y + step * j, step, step);
    });
  });
}
function font(dim: boolean): BitmapFontArt {
  return {
    cell: [60, 80],
    chars: '0123456789',
    draw(ch) {
      const glyph = masks[Number(ch)] ?? [];
      if (!dim) stamp(glyph, 3, 7, 11, '#1b0c35');
      stamp(glyph, 3, 2, 11, dim ? '#938567' : '#ffe9b5');
    },
  };
}
const watch = await painting('warta');
function dots(color: string) {
  c.fillStyle = color;
  c.fillRect(231, 122, 17, 17);
  c.fillRect(231, 155, 17, 17);
}
const life = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
export const art = {
  watch() {
    watch();
    dots('#ffe9b5');
  },
  flame: {
    ...cycle(24, (t) => {
      const rand = rng(43),
        a = TAU * t;
      glow(229, 345, 48 + 9 * Math.sin(a * 3), '#ff762da0');
      for (let i = 0; i < 11; i++) {
        const x = 209 + i * 4;
        const h = Math.round((1 - Math.abs(i - 5) / 6) * (9 + 4 * Math.sin(a * 3 + i * 0.7) + 4 * rand()));
        for (let j = 0; j < h; j++) {
          c.fillStyle = j < h * 0.4 ? '#ffffa3' : j < h * 0.7 ? '#ffcb42' : j < h * 0.92 ? '#ff8017' : '#f74412';
          c.fillRect(
            x + 3 * Math.round((Math.sin(0.41 * j + a * 2) * j) / 10),
            357 - j * 4 + Math.round(3 * Math.sin(i + a)),
            4,
            5,
          );
        }
      }
      for (let i = 0; i < 16; i++) {
        const u = (t + rand()) % 1;
        c.globalAlpha = Math.sin(Math.PI * u);
        c.fillStyle = i % 2 ? '#ffd150' : '#ff6119';
        c.fillRect(212 + Math.round(46 * rand() + 13 * Math.sin(u * 6 + i)), Math.round(351 - 119 * u), 3, 5);
      }
    }),
    pixel: true,
  },
  steel: {
    ...cycle(24, (t) => {
      const x = 116 + Math.round(23 * t);
      c.globalAlpha = Math.sin(t * Math.PI);
      c.fillStyle = '#ffebae';
      c.fillRect(x, 268, 4, 6);
      c.fillRect(x - 2, 270, 8, 2);
    }),
    pixel: true,
  },
  lives: {
    frames: 4,
    pixel: true,
    draw(count: number) {
      for (let i = 0; i < 3; i++) stamp(life, 195 + i * 33, 437, 3.5, i < count ? '#ff4936' : '#5d435c');
    },
  },
  dim() {
    dots('#7b745f');
  },
};
export const fonts = { time: font(false), dim: font(true) };
