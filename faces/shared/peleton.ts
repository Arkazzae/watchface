import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { at, c, disc, grad, line, poly, TAU, tech } from '@watchface/render/paint';
import { etching } from './etching.ts';

const palettes = {
  leader: ['#ffe600', '#ff8421', '#9d6115'],
  giro: ['#ff4896', '#fa93bf', '#a82e6a'],
  road: ['#adff1f', '#06e3a8', '#398b58'],
} as const;
const white = '#fbfcfb';

// Diagonal terminals alternate with broad shoulders. The cell includes the extra width of the slant.
const numbers = [
  'M29 0H62Q82 0 82 20V107Q82 134 53 134H20Q0 134 0 114V27Q0 0 29 0ZM34 24Q27 24 27 32V104Q27 110 33 110H48Q55 110 55 102V30Q55 24 49 24Z',
  'M37 0H63V111H81V134H2V111H35V32L3 48V18Z',
  'M0 39V26Q0 0 29 0H82V40Q82 58 67 70L27 104V110H82V134H0V104Q0 92 14 80L55 45V24H34Q27 24 27 31V39Z',
  'M0 0H82V43Q82 58 68 65Q82 70 82 86V107Q82 134 53 134H0V110H47Q55 110 55 102V86Q55 78 47 78H16L21 55H47Q55 55 55 47V24H0Z',
  'M33 0H62L28 74H46V43H72V74H83V98H72V134H45V98H0V72Z',
  'M0 0H82L77 24H27V51H54Q82 51 82 78V107Q82 134 53 134H0V110H48Q55 110 55 102V83Q55 75 47 75H0Z',
  'M29 0H82L77 24H34Q27 24 27 32V51H55Q82 51 82 77V107Q82 134 53 134H0V27Q0 0 29 0ZM27 75V110H48Q55 110 55 102V82Q55 75 47 75Z',
  'M0 0H82V26L39 134H9L53 24H0Z',
  'M29 0H82V43Q82 59 69 66Q82 71 82 87V107Q82 134 53 134H0V89Q0 73 13 66Q0 60 0 46V27Q0 0 29 0ZM34 24Q27 24 27 32V48Q27 55 35 55H47Q55 55 55 47V24ZM35 78Q27 78 27 86V110H48Q55 110 55 102V86Q55 78 47 78Z',
  'M29 0H82V107Q82 134 53 134H0L5 110H48Q55 110 55 102V83H27Q0 83 0 56V27Q0 0 29 0ZM34 24Q27 24 27 32V52Q27 59 35 59H55V24Z',
];

function numerals(ink: string, outline = false): BitmapFontArt {
  return {
    cell: [112, 140],
    chars: '0123456789',
    draw(ch) {
      c.translate(56, 70);
      c.transform(1, 0, -0.175, 1, 0, 0);
      c.translate(-41, -67);
      const glyph = new Path2D(numbers[Number(ch)] as string);
      if (outline) {
        c.lineWidth = 2.5;
        c.strokeStyle = ink;
        c.stroke(glyph);
      } else {
        c.fillStyle = ink;
        c.fill(glyph, 'evenodd');
      }
    },
  };
}

function label(value: string, x: number, y: number, size: number, ink: string) {
  at(x, y, 0, () => {
    c.transform(1, 0, -0.17, 1, 0, 0);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 ${size}px ${tech}`;
    c.fillStyle = ink;
    c.fillText(value, 0, 1.5);
  });
}

const readings: BitmapFontArt = {
  cell: [42, 68],
  chars: '0123456789-',
  draw: (ch) => label(ch, 21, 34, 60, white),
};

// A decorative wave, independent of the selected data providers. Leave a gap under the top reading.
const profile = [8, 13, 24, 18, 31, 42, 30, 18, 14, 23, 29, 25, 17, 13, 24, 34, 28, 40, 59, 48, 22, 32, 14];
const capacity = [30, 44, 51, 71, 79, 43, 42, 43, 43, 43, 43, 43, 43, 42, 41, 43, 43, 79, 86, 75, 63, 50, 38];
function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function peleton(palette: keyof typeof palettes): FaceArt {
  const [ink, accent, shadow] = palettes[palette];

  function bars(phase: number, tap?: number) {
    const shades = grad(64, 0, 417, 0, shadow, [0.28, accent], [0.78, ink], ink);
    at(0, 156, 0, () => {
      profile.forEach((base, i) => {
        const limit = capacity[i] as number;
        const age = (tap ?? 0) - (22 - i) * 0.016;
        const surge = smooth(age / 0.68) * (1 - 0.18 * smooth((age - 0.9) / 1.32)) * (1 - smooth((age - 2.25) / 1.03));
        const wave = 2 * Math.sin(phase * 2 + i * 0.92) + 1.6 * Math.sin(phase + i * 0.64);
        const h = Math.min(
          limit,
          base + wave + surge * (limit - base) * (0.78 + 0.22 * Math.sin(i * 1.53 + phase * 5)),
        );
        const x = 58 + i * 15.65,
          w = 11.4,
          d = h * 0.2;
        // The highlight sits over the idle wave. Fade the two ends of the tap so there is no jump.
        c.globalAlpha = tap === undefined ? 1 : Math.min(1, surge * 4);
        poly([x, 0, x + d, -h + 2, x + w + d, -h, x + w, 0], shades);
        if (surge > 0) {
          c.globalAlpha = surge * 0.7;
          poly(
            [x + d * 0.62, -h * 0.62, x + d, -h + 2, x + w + d, -h, x + w + d * 0.62, -h * 0.62],
            i % 6 === 0 ? white : accent,
          );
        }
      });
    });
  }

  function dial() {
    at(169, 85, 0, () => {
      c.scale(0.88, 0.88);
      poly([-2, -22, 17, -22, 4, -4, 15, -4, -12, 25, -5, 4, -17, 4], ink);
    });
    label('%', 303, 90, 38, ink);
    for (const y of [224, 276]) {
      at(240 - (y - 250) * 0.175, y, 0, () => {
        c.transform(1, 0, -0.175, 1, 0, 0);
        poly([-10, -10, 10, -10, 10, 6, 6, 10, -10, 10], accent);
      });
    }
    poly([242, 343, 248, 343, 233, 424, 227, 424], shadow);
    poly([254, 343, 260, 343, 253, 379, 247, 379], accent);
    label('BPM', 159, 418, 27, ink);
  }

  function dim() {
    for (const y of [224, 276]) disc(240 - (y - 250) * 0.175, y, 8, null, accent, 2);
    const heights = [7, 12, 22, 14, 10, 16, 23, 11, 8, 16, 27, 19, 10];
    heights.forEach((h, i) => {
      const x = 145 + i * 15;
      line(x, 135, x + h * 0.2, 135 - h, i < 6 ? accent : ink, 3);
    });
    poly([190, 372, 238, 372, 235, 376, 187, 376], ink);
    poly([245, 372, 293, 372, 290, 376, 242, 376], accent);
  }
  return {
    art: {
      etch: etching(
        [ink, 'M213 89 Q204 74 221 66 L240 62 Q255 61 255 74 Q257 87 243 89 L225 93 Q218 94 213 89 Z', 2.6],
        [accent, 'M244 77 L265 73 Q282 70 282 85 Q283 96 269 100 L250 103 Q236 105 234 92', 2.6],
      ),
      dial,
      dim,
      wave: { frames: 36, draw: (i) => bars((TAU * i) / 36) },
      attack: { frames: 74, crop: [44, 65, 392, 106], draw: (i) => bars(i / 20, i / 20) },
    },
    fonts: {
      hours: numerals(white),
      minutes: numerals(ink),
      hours_dim: numerals(white, true),
      minutes_dim: numerals(ink, true),
      readings,
      charge: { cell: [38, 46], chars: '0123456789', draw: (ch) => label(ch, 19, 23, 54, white) },
    },
  };
}
