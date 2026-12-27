import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { c, tech } from '@watchface/render/paint';
import { ambientColon, ambientDigits } from './ambient.ts';
import { landscape } from './mountains.js';

const inks = ['#fff6f1', '#f1fffa', '#f9ffff'] as const;
const mist = ['#d9becb', '#c4dfd6', '#c1d5df'] as const;
const twilight = ['#cc85ab', '#63b4ae', '#88a4e7'] as const;

// Give the four slots a fixed advance so even 11:11 keeps the colon centred.
function letter(ch: string, ink: string, x: number, y: number) {
  c.save();
  c.font = `700 146px ${tech}`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const measure = c.measureText('00:00');
  c.translate(x, y);
  c.scale(307 / measure.width, 94 / measure.actualBoundingBoxAscent);
  c.shadowColor = '#17203870';
  c.shadowBlur = 10;
  c.shadowOffsetY = 3;
  c.fillStyle = ink;
  c.fillText(ch, 0, 0);
  c.restore();
}

function numerals(ink: string): BitmapFontArt {
  return {
    cell: [82, 116],
    chars: '0123456789',
    draw: (ch) => letter(ch, ink, 41, 105),
  };
}

export function gran(palette: 0 | 1 | 2): FaceArt {
  const ink = inks[palette];
  return {
    art: {
      poster: { crop: [0, 0, 480, 480], draw: () => landscape(c, 0, palette) },
      dots: () => letter(':', ink, 240, 191),
      ambient: ambientColon(twilight[palette], 18, 14),
    },
    fonts: { dial: numerals(ink), dim: ambientDigits('condensed', 53, 89, mist[palette]) },
  };
}
