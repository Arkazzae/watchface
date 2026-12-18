import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { c, tech } from '@watchface/render/paint';
import { landscape } from './mountains.js';

const inks = ['#fff6f1', '#f1fffa', '#f9ffff'] as const;
const frost = ['#ffe6f4', '#ddfff9', '#dffbff'] as const;

// Give the four slots a fixed advance so even 11:11 keeps the colon centred.
function letter(ch: string, ink: string, dim: boolean, x: number, y: number) {
  c.save();
  c.font = `700 146px ${tech}`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const measure = c.measureText('00:00');
  c.translate(x, y);
  c.scale((dim ? 310 : 307) / measure.width, (dim ? 90 : 94) / measure.actualBoundingBoxAscent);
  if (dim) {
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.strokeText(ch, 0, 0);
  } else {
    c.shadowColor = '#17203870';
    c.shadowBlur = 10;
    c.shadowOffsetY = 3;
    c.fillStyle = ink;
    c.fillText(ch, 0, 0);
  }
  c.restore();
}

function numerals(ink: string, dim: boolean): BitmapFontArt {
  return {
    cell: [82, 116],
    chars: '0123456789',
    draw: (ch) => letter(ch, ink, dim, 41, dim ? 103 : 105),
  };
}

export function gran(palette: 0 | 1 | 2): FaceArt {
  const ink = inks[palette];
  const thin = frost[palette];
  return {
    art: {
      poster: { crop: [0, 0, 480, 480], draw: () => landscape(c, 0, palette) },
      dots: () => letter(':', ink, false, 240, 191),
      dotsDim: () => letter(':', thin, true, 240, 282),
    },
    fonts: { dial: numerals(ink, false), dim: numerals(thin, true) },
  };
}
