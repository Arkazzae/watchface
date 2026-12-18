import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { box, c, curves } from '@watchface/render/paint';
import { liquid, type PradColor } from './prad-liquid.ts';

const accents = { azure: '#56fadf', iris: '#ff6d9e', lime: '#d6fe58' };
const digits = [
  'M28 0H43Q65 0 65 22V61Q65 83 43 83H22Q0 83 0 61V22Q0 0 22 0Z',
  'M7 21L31 1H38V83',
  'M0 19Q0 0 21 0H44Q65 0 65 18V23Q65 42 45 42H21Q0 42 0 63V83H65',
  'M0 0H44Q65 0 65 20Q65 41 44 41H19H44Q65 41 65 62Q65 83 44 83H0',
  'M50 83V0H39L0 49V56H67',
  'M64 0H2V39H43Q65 39 65 61Q65 83 43 83H0',
  'M58 0H24Q0 0 0 26V62Q0 83 22 83H44Q65 83 65 62Q65 40 44 40H1',
  'M0 0H65V7L24 83',
  'M21 41Q1 41 1 21Q1 0 22 0H43Q64 0 64 21Q64 41 43 41H21Q0 41 0 62Q0 83 22 83H43Q65 83 65 62Q65 41 43 41',
  'M5 83H42Q65 83 65 61V22Q65 0 43 0H22Q0 0 0 22Q0 43 21 43H64',
];

function numerals(ambient: boolean): BitmapFontArt {
  return {
    cell: [84, 106],
    chars: '0123456789',
    draw(ch) {
      c.translate(42, 53);
      c.scale(ambient ? 1.035 : 0.987, 1.035);
      c.translate(-32.5, -41.5);
      c.lineJoin = 'round';
      c.lineCap = 'square';
      curves(digits[Number(ch)] as string, ambient ? '#9ca8b0' : '#f8fbff', ambient ? 3.5 : 14);
    },
  };
}

function colon(color: string, width: number) {
  c.translate(240, 240);
  c.scale(width, 1.035);
  for (const y of [-17, 17]) box(-7, y - 7, 14, 14, 4, color);
}

export function prad(color: PradColor): FaceArt {
  const accent = accents[color];
  return {
    art: {
      poster: { crop: [0, 0, 480, 480], draw: () => liquid(c, color, 0) },
      dots: () => colon(accent, 0.987),
      dotsDim: () => colon('#758491', 1.035),
      cell() {
        box(205, 317, 30, 16, 4, null, accent, 2.5);
        c.fillStyle = accent;
        c.fillRect(238, 322, 2, 6);
      },
    },
    fonts: { dial: numerals(false), dim: numerals(true) },
  };
}
