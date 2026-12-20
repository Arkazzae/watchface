import type { BitmapFontArt, FaceArt } from '@watchface/render';
import {
  at,
  axis,
  box,
  c,
  clearShadow,
  cone,
  curves,
  disc,
  grad,
  label,
  line,
  poly,
  radial,
  shine,
  tech,
} from '@watchface/render/paint';
import { etching } from './etching.ts';

const finishes = {
  champagne: { light: '#fff6e8', metal: '#dfc2a1', shade: '#946e54', deep: '#4b392f', pearl: '#f6eee4' },
  steel: { light: '#effbff', metal: '#b5cbe1', shade: '#678099', deep: '#303c51', pearl: '#e9f4ff' },
  rose: { light: '#fff0df', metal: '#f0b4a0', shade: '#ad6256', deep: '#623732', pearl: '#ffe8df' },
} as const;
type Finish = (typeof finishes)[keyof typeof finishes];

const numerals = [
  'M-6 -7Q-6 -12 0 -12Q6 -12 6 -7V7Q6 12 0 12Q-6 12 -6 7Z',
  'M-5 -8L1 -12V12M-4 12H6',
  'M-6 -6V-7Q-6 -12 0 -12Q6 -12 6 -7V-5Q6 -3 3 0L-4 6Q-6 8 -6 10V12H6',
  'M-6 -8Q-6 -12 0 -12Q6 -12 6 -7V-5Q6 0 1 0H-1M1 0Q6 0 6 5V7Q6 12 0 12Q-6 12 -6 8',
  'M4 12V-12H3L-7 4H7',
  'M6 -12H-5L-6 0Q-3 -2 0 -2Q6 -2 6 4V7Q6 12 0 12Q-6 12 -6 8',
  'M6 -8Q6 -12 0 -12Q-6 -12 -6 -6V7Q-6 12 0 12Q6 12 6 7V4Q6 -1 0 -1Q-6 -1 -6 4',
  'M-6 -12H6V-10L-3 12',
  'M0 0Q-6 0 -6 -5V-7Q-6 -12 0 -12Q6 -12 6 -7V-5Q6 0 0 0Q-6 0 -6 5V7Q-6 12 0 12Q6 12 6 7V5Q6 0 0 0Z',
  'M-6 8Q-6 12 0 12Q6 12 6 6V-7Q6 -12 0 -12Q-6 -12 -6 -7V-4Q-6 1 0 1Q6 1 6 -4',
];

const digits: BitmapFontArt = {
  cell: [19, 30],
  chars: '0123456789',
  draw(ch) {
    c.translate(9.5, 15);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    curves(numerals[Number(ch)] as string, '#e7e5df', 2.15);
  },
};

const date: BitmapFontArt = {
  cell: [12, 24],
  chars: '0123456789',
  draw(ch) {
    label(ch, 6, 12.5, 22, '#171515', 700, tech);
  },
};

// Each Roman numeral is cut from the same three strokes. The long diagonals
// have one fine edge, and the short serifs sit across each stem.
function roman(text: string, f: Finish, ambient: boolean) {
  const advance = (ch: string) => (ch === 'I' ? 7 : 16);
  const ink = ambient ? f.metal : grad(0, -20, 0, 20, f.metal, f.light, f.pearl, f.metal);
  let edge = -[...text].reduce((sum, ch) => sum + advance(ch), 0) / 2;
  for (const ch of text) {
    const w = advance(ch);
    at(edge + w / 2, 0, 0, () => {
      const stroke = (x: number, y: number, width: number) => {
        line(x, -20, y, 20, ink, width);
        line(x - 2.8, -20, x + 2.8, -20, ink, 1.3);
        if (ch !== 'V') line(y - 2.8, 20, y + 2.8, 20, ink, 1.3);
      };
      if (ch === 'I') stroke(0, 0, 2.7);
      if (ch === 'X') {
        stroke(-5.6, 5.6, 2.9);
        stroke(5.6, -5.6, 1.45);
      }
      if (ch === 'V') {
        stroke(-5.5, 0, 2.8);
        stroke(5.5, 0, 1.45);
      }
    });
    edge += w;
  }
}

function indices(f: Finish, ambient: boolean) {
  for (const [i, number] of ['XII', '', '', 'III', '', '', 'VI', '', '', 'IX', '', ''].entries()) {
    axis(i * 30, () => {
      if (number && (!ambient || i === 0)) {
        at(0, -208, 0, () => roman(number, f, ambient));
        return;
      }
      const width = ambient ? 2.8 : 4.2;
      const ink = ambient ? f.shade : grad(-width / 2, 0, width / 2, 0, f.shade, f.light, f.metal);
      box(-width / 2, -226, width, ambient ? 24 : 38, 1.6, ink);
    });
  }
}

const weekY = 345;
const days = [
  ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'],
  ['PN', 'WT', 'ŚR', 'CZ', 'PT', 'SO', 'ND'],
];

function calendar(f: Finish, language: number) {
  at(240, weekY, 0, () => {
    const rim = cone(0, 0, 25, f.light, f.shade, f.metal, f.deep, f.pearl, f.shade, f.light);
    disc(0, 0, 68, rim);
    disc(0, 0, 66.4, grad(0, -66, 0, 65, '#302f30', '#161515', '#0a0a0b', '#212022'));
    disc(0, 0, 64.5, null, '#080809', 1);
    disc(0, 0, 40, radial(-9, -16, 57, '#2c2b2b', '#151515', '#0c0c0d'), '#090809', 1.25);
    for (let r = 5; r < 40; r += 1.55) disc(0, 0, r, null, '#ffffff0d', 0.5);

    // Monday through Sunday on an open arc. The gap below the hand holds the date.
    const labels = days[language] as string[];
    labels.forEach((day, i) => {
      const a = (i - 3) * 40;
      at(0, 0, a, () => {
        at(0, -52, -a, () => label(day, 0, 0, 15.5, f.pearl, 700, tech, 0.25));
        line(0, -42, 0, -38, f.metal, 1.5);
      });
      if (i < 6) at(0, 0, a + 20, () => disc(0, -53, 1.45, f.metal));
    });
    box(-21, 19, 42, 32, 8, rim);
    box(-19.8, 20.2, 39.6, 29.6, 7, '#090809');
    box(-18.5, 21.5, 37, 27, 6, grad(0, 21, 0, 49, '#aca49d', f.pearl, '#fefdf8', f.metal));
  });
}

function weekday(f: Finish) {
  at(240, weekY, 0, () => {
    line(0, 11, 0, -34, f.metal, 2.6);
    poly([-3.4, -30, 0, -40, 3.4, -30], f.light);
    disc(0, 0, 5.4, f.metal);
    disc(0, 0, 2.6, '#151313');
  });
}

// A narrow luminous inlay sits below the polished bevels of each hand.
function blade(f: Finish, length: number, half: number) {
  at(240, 240, 0, () => {
    const end = -length;
    const shape = `M-2 ${end} Q0 ${end - 2} 2 ${end} L${half} -12 Q${half} 8 0 9 Q${-half} 8 ${-half} -12Z`;
    shine('#000b', 3, 1, 2);
    curves(shape, f.deep, 1.2, f.shade);
    clearShadow();
    curves(shape, null, 0, grad(0, end, 0, 9, f.light, f.metal, f.light, f.shade));
    poly([-2, end, 0, end, 0, 3, -half, -12], grad(0, end, 0, 3, f.light, f.metal, f.shade, f.metal));
    poly([0, end, 2, end, half, -12, 0, 3], grad(0, end, 0, 3, f.metal, f.light, f.metal, f.pearl));
    line(-2, end, -half, -12, f.light, 1);
    const w = half * 0.46;
    const inlay = `M0 ${end + 16} L${w} -27 Q${w} -23 0 -21 Q${-w} -23 ${-w} -27Z`;
    curves(inlay, f.shade, 1, grad(-w, 0, w, 0, f.metal, '#ffffff', f.pearl));
  });
}

export function nokturn(finish: keyof typeof finishes): FaceArt {
  const f = finishes[finish];
  const hand = (draw: () => void, y = 240) => ({ draw, pivot: [240, y] as [number, number] });
  const hour = 154,
    minute = 211;
  return {
    art: {
      etch: etching([
        f.shade,
        'M209 61 Q240 73 271 61 M217 72 Q240 79 263 72 M217 408 Q240 401 263 408 M209 419 Q240 407 271 419',
        1.8,
      ]),
      dial: () => indices(f, false),
      calendar: { frames: 2, draw: (i) => calendar(f, i) },
      weekday: hand(() => weekday(f), weekY),
      hour: hand(() => blade(f, hour, 11.8)),
      minute: hand(() => blade(f, minute, 9.3)),
      second: hand(() => {
        shine('#000a', 2, 1, 1);
        line(240, 15, 240, 279, f.pearl, 1.9);
        box(238, 240, 4, 43, 2, f.light);
      }),
      pin: () => {
        disc(240, 240, 9, cone(240, 240, 0, f.shade, f.light, f.metal, f.pearl, f.shade));
        disc(240, 240, 5, f.pearl);
        disc(240, 240, 2.5, '#1c1919');
      },
      dim: () => indices(f, true),
      hour_dim: hand(() => line(240, 240, 240, 240 - hour, f.metal, 6)),
      minute_dim: hand(() => line(240, 240, 240, 240 - minute, f.light, 3.5)),
      pin_dim: () => disc(240, 240, 5, f.metal),
    },
    fonts: { digits, date },
  };
}
