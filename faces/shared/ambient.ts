import type { BitmapFontArt } from '@watchface/render';
import { at, box, c, curves, ff, tech } from '@watchface/render/paint';

// Centre lines on a 60 × 100 grid. Open up the counters as the weight drops,
// keeping the same proportions and lean as the daytime sports numerals.
const track = [
  'M12 0H48L60 12V88L48 100H12L0 88V12Z',
  'M4 19L29 0H36V100M6 100H60',
  'M0 19V12L12 0H48L60 12V35L0 85V100H60',
  'M0 0H48L60 12V38L48 50H16M48 50L60 62V88L48 100H0',
  'M33 0L0 60V68H60M46 34V100',
  'M60 0H0V48H48L60 60V88L48 100H0',
  'M54 0H12L0 12V88L12 100H48L60 88V61L48 49H0',
  'M0 0H60V10L19 100',
  'M12 50L0 38V12L12 0H48L60 12V38L48 50ZM12 50L0 62V88L12 100H48L60 88V62L48 50',
  'M6 100H48L60 88V12L48 0H12L0 12V39L12 51H60',
];

const soft = [
  'M30 0Q60 0 60 33V67Q60 100 30 100Q0 100 0 67V33Q0 0 30 0Z',
  'M8 19L35 0V100',
  'M0 24Q4 0 30 0Q60 0 60 25C60 54 3 65 0 100H60',
  'M2 19Q7 0 30 0Q58 0 58 24Q58 48 30 48H23M30 48Q60 48 60 74Q60 100 30 100Q5 100 0 80',
  'M34 0L0 65H60M47 35V100',
  'M57 0H6L2 47Q14 41 28 41Q60 41 60 70Q60 100 29 100Q7 100 0 82',
  'M55 12Q47 0 31 0Q0 0 0 41V71C0 110 60 110 60 71C60 33 0 33 0 71',
  'M0 0H60L18 100',
  'M30 47C-6 47 -6 0 30 0C66 0 66 47 30 47C-10 47 -10 100 30 100C70 100 70 47 30 47Z',
  'M5 88Q13 100 29 100Q60 100 60 59V29C60 -10 0 -10 0 29C0 67 60 67 60 29',
];

type Cut = 'track' | 'soft' | 'sans' | 'condensed' | 'serif';
export function ambientDigits(
  cut: Cut,
  width: number,
  height: number,
  ink: string,
  lean = 0,
  weight = 11,
): BitmapFontArt {
  const w = Math.ceil((width + lean * height) / 2) * 2 + 8;
  return {
    cell: [w, height + 8],
    chars: '0123456789',
    draw(ch) {
      c.translate(w / 2, height / 2 + 4);
      c.transform(1, 0, -lean, 1, 0, 0);
      if (cut === 'soft' || cut === 'track') {
        c.lineCap = cut === 'soft' ? 'round' : 'butt';
        c.lineJoin = cut === 'soft' ? 'round' : 'bevel';
        c.scale(width / (60 + weight), height / (100 + weight));
        c.translate(-30, -50);
        curves((cut === 'track' ? track : soft)[Number(ch)] as string, ink, weight);
        return;
      }
      c.font =
        cut === 'condensed' ? `700 144px ${tech}` : cut === 'serif' ? '400 144px Georgia, serif' : `500 144px ${ff}`;
      const m = c.measureText(ch);
      const x = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
      const y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      c.scale(
        (width * (ch === '1' ? 0.76 : 1)) / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft),
        height / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
      );
      c.fillStyle = ink;
      c.fillText(ch, x, y);
    },
  };
}

export function ambientColon(ink: string, distance = 20, size = 14, lean = 0, square = false) {
  return () =>
    at(240, 240, 0, () => {
      c.transform(1, 0, -lean, 1, 0, 0);
      for (const y of [-distance, distance]) box(-size / 2, y - size / 2, size, size, square ? 2 : size / 2, ink);
    });
}
