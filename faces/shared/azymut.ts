// Two scales pass a fixed index at six o'clock. The hands contain just the ticks.
// The numbers orbit as independent images so they remain upright.
import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { arc, at, c, curves, dial, disc, label, poly, TAU, tech } from '@watchface/render/paint';

const ivory = '#f5f2df';
const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const daysPl = ['PN', 'WT', 'ŚR', 'CZW', 'PT', 'SOB', 'ND'];
const digits = [
  'M0 -38 Q20 -38 20 -18 V18 Q20 38 0 38 Q-20 38 -20 18 V-18 Q-20 -38 0 -38 Z',
  'M-16 -23 L2 -38 H7 V38 M-12 38 H21',
  'M-20 -18 Q-20 -38 0 -38 Q20 -38 20 -19 Q20 -8 8 2 L-14 21 Q-20 26 -20 38 H21',
  'M-20 -38 H19 V-32 L-2 -3 H1 Q20 -3 20 17 Q20 38 0 38 Q-20 38 -20 21',
  'M6 -40 L-21 10 V14 H24 M13 -14 V40',
  'M20 -38 H-17 L-19 -3 Q-12 -8 0 -8 Q20 -8 20 14 V18 Q20 38 0 38 Q-20 38 -20 20',
  'M19 -22 Q17 -38 0 -38 Q-20 -38 -20 -17 V17 Q-20 38 0 38 Q20 38 20 17 Q20 -4 0 -4 Q-20 -4 -20 17',
  'M-21 -38 H20 V-32 L-10 40',
  'M0 -1 C-26 -1 -26 -38 0 -38 C26 -38 26 -1 0 -1 C-28 -1 -28 38 0 38 C28 38 28 -1 0 -1 Z',
  'M-19 22 Q-17 38 0 38 Q20 38 20 17 V-17 Q20 -38 0 -38 Q-20 -38 -20 -17 Q-20 4 0 4 Q20 4 20 -17',
];

function numerals(ambient: boolean): BitmapFontArt {
  return {
    cell: [60, 94],
    chars: '0123456789',
    draw(ch) {
      c.translate(30, 47);
      c.scale(0.955, 1);
      c.lineJoin = 'round';
      curves(digits[Number(ch)] as string, ambient ? '#989a90' : ivory, ambient ? 5 : 13);
    },
  };
}

function weekday(accent: string, names: string[]): BitmapFontArt {
  return {
    cell: [120, 60],
    chars: '1234567',
    draw(ch) {
      // WFF starts the week on Sunday at 1. The seven marks start on Monday.
      const day = (Number(ch) + 5) % 7;
      for (let i = 0; i < 7; i++) {
        c.fillStyle = day === i ? accent : '#57594e';
        c.fillRect(17 + 13 * i, 10, 8, 5);
      }
      label(names[day] as string, 25, 41, 24, accent, 700, tech);
    },
  };
}

// Split the reading index like the facets of a compass needle.
function readingIndex(accent: string) {
  poly([230, 359, 240, 362, 250, 359, 240, 376], null, accent, 2);
  poly([230, 359, 240, 362, 240, 376], accent);
}

function frame(accent: string) {
  dial(189, null, '#3c3e38', 1.5);
  dial(142, null, '#33352f', 1.5);
  c.fillStyle = accent;
  for (const y of [218, 250]) c.fillRect(235, y, 10, 12);
  for (const side of [-1, 1]) {
    at(240, 240, 0, () => {
      c.scale(side, 1);
      c.fillStyle = '#56594e';
      c.fillRect(36, 86, 47, 2);
      c.fillStyle = ivory;
      c.fillRect(36, 81, 3, 12);
      disc(84, 87, 6, null, '#77796e', 2);
      at(84, 87, -45, () => c.fillRect(-4, -1, 8, 2));
    });
  }
  readingIndex(accent);
  const span = (0.085 * 360) / TAU;
  for (const r of [142, 189, 237]) arc(240, 240, r, 180 - span, 180 + span, accent, 3);
}

function mark(i: number, count: number, radius: number, color: string) {
  const major = i % (count / 12) === 0;
  c.fillStyle = major ? color : '#77796e';
  if (i % (count / 4) === 0) {
    // The pair leaves room for the corners of upright numerals as they orbit.
    for (const x of [-4, 1]) c.fillRect(x, radius - 11, 3, 11);
    return;
  }
  const width = major ? 3.5 : 1.7;
  const length = major ? 12 : i % 2 ? 5 : 8;
  c.fillRect(-width / 2, radius - length, width, length);
}

function ticks(count: number, radius: number, color: string) {
  c.translate(240, 240);
  for (let i = 0; i < count; i++) {
    mark(i, count, radius, color);
    c.rotate(-TAU / count);
  }
}

// Only the two fixed sections of the bezel stay lit in ambient mode.
function bezel(accent: string) {
  readingIndex(`${accent}a0`);
  for (const angle of [0, 180]) {
    arc(240, 240, 142, angle - 55, angle + 55, '#43473d', 1.7);
    arc(240, 240, 142, angle - 5, angle + 5, `${accent}9a`, 2.6);
    for (let i = -10; i <= 10; i++) {
      at(240, 240, angle + i * 6, () => {
        c.globalAlpha = i === 0 ? 0.68 : 0.6;
        mark(i, 60, 166, i === 0 ? accent : ivory);
      });
    }
  }
}

export function azymut(accent: string): FaceArt {
  const art: FaceArt['art'] = {
    minutes: { pivot: [240, 240], draw: () => ticks(120, 234, ivory) },
    seconds: { pivot: [240, 240], draw: () => ticks(60, 185, accent) },
    frame: () => frame(accent),
    bezel: () => bezel(accent),
  };
  for (const name of ['minutes', 'seconds']) {
    const minutes = name === 'minutes';
    for (let i = 0; i < 60; i += minutes ? 5 : 10) {
      const text = String(i).padStart(2, '0');
      art[name + text] = {
        crop: [222, 224, 36, 32],
        draw: () => label(text, 240, 240, minutes ? 24 : 20, minutes ? ivory : accent, 700, tech),
      };
    }
  }
  return {
    art,
    fonts: {
      dial: numerals(false),
      dim: numerals(true),
      weekday: weekday(accent, days),
      weekday_pl: weekday(accent, daysPl),
    },
  };
}
