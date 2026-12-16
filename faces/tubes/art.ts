// Tubes: artwork for the face. Each `art` entry is one layer baked to PNG,
// and `fonts` are the clock digits as images.

import type { FaceArt } from '@watchface/render';
import {
  at,
  axis,
  box,
  c,
  clearShadow,
  curves,
  deg,
  dial,
  disc,
  draw,
  ff,
  grad,
  grit,
  label,
  lens,
  line,
  patina,
  poly,
  radial,
  screw,
  shine,
  steel,
  tech,
} from '@watchface/render/paint';

// Digit outlines 0–9 as the cathode wires of a Nixie tube.
const tubeWire = [
  'M0 -43C-19 -43 -23 -24 -23 0S-19 43 0 43S23 23 23 0S19 -43 0 -43Z',
  'M-17 -25L3 -43V43',
  'M-21 -23C-20 -48 14 -50 21 -31C31 -6 -20 11 -22 42H23',
  'M-19 -32C-13 -50 21 -46 21 -24Q21 -5 -5 -2C30 -4 31 36 8 42Q-14 48 -22 29',
  'M12 43V-43L-24 16H24',
  'M21 -42H-17L-20 -3C8 -24 28 -3 22 22S-12 49 -20 31',
  'M18 -39C-8 -56 -28 -17 -22 21C-16 54 22 48 22 16C22 -11 -11 -18 -22 7',
  'M-22 -42H23Q0 -6 -8 42',
  'M0 -1C-35 -13 -18 -44 0 -43C23 -44 32 -13 0 -1C-34 10 -24 44 0 43C24 43 34 10 0 -1Z',
  'M-18 39C8 56 28 17 22 -21C16 -54 -22 -48 -22 -16C-22 11 11 18 22 -7',
];
const wireOf = (digit: string | number) => tubeWire[Number(digit)] as string;

function wire(d: string, col: string) {
  c.save();
  c.lineCap = 'round';
  shine('#010403', 4, 1, 4);
  curves(d, '#060607', 10);
  clearShadow();
  curves(d, col, 8);
  c.translate(-1, -2);
  curves(d, '#ffffff3b', 1.2);
  c.restore();
}
const tubesX = [91, 186, 294, 389];
const tubeShell =
  'M-42 71V-50C-42 -76 -28 -85 -9 -87Q-4 -87 -3 -93Q0 -102 3 -93Q4 -87 9 -87C28 -85 42 -76 42 -50V71Q42 80 36 83H-36Q-42 80 -42 71Z';
function tubePlinth(x: number) {
  at(x, 229, 0, () => {
    c.save();
    shine('#050506', 9, 3, 7);
    box(-45, 81, 90, 29, 5, '#12100e', '#070807', 2);
    curves(tubeShell, '#11100f', 4, '#0e0e0e');
    c.restore();
    curves(
      tubeShell,
      '#96938c',
      1.45,
      grad(-42, 0, 42, 0, '#5e554a', '#27221b', '#171312', '#0c0a08', '#120e0d', '#312315', '#695f4d'),
    );
    for (let i = -3; i <= 3; i++) {
      const u = i * 8.6;
      line(u, 98, u, 49 + Math.abs(i) * 2, '#907b5e', 2.2);
      line(u + 1, 91, u + 1, 52 + Math.abs(i) * 2, '#514137', 1);
    }
    for (const z of [-1, 1]) {
      const j = z * 31;
      box(j - 1.6, -68, 3.2, 149, 1, grad(j - 2, 0, j + 2, 0, '#2d2723', '#ddc5a5', '#67533c', '#181313'));
      box(-33, z * 58 - 2, 66, 4, 0, grad(0, z * 58 - 2, 0, z * 58 + 2, '#655649', '#211b14', '#0f0d0a', '#a08f78'));
      for (let q = -1; q < 2; q++) disc(q * 25, z * 58, 1.8, '#24221c', '#b9ac8e99', 0.7);
    }
    box(-29, -54, 58, 108, 14, grad(0, -54, 0, 54, '#181310', '#080504', '#0e0c08', '#1f1611'));
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let j = 9; j >= 0; j--) {
      at(((j % 3) - 1) * 1.3, (j - 4) * 0.65, 0.6 - j * 0.13, () => {
        c.scale(1.05, 1.12);
        curves(wireOf(j), '#271c154d', 2.5);
        curves(wireOf(j), '#ae795459', 0.74);
      });
    }
    box(
      -43,
      78,
      86,
      24,
      4,
      grad(-43, 0, 43, 0, '#161413', '#4c4540', '#786d5b', '#332f2c', '#191612', '#4a443b', '#161310'),
      '#0c0907',
      2,
    );
    for (let j = 0; j < 28; j++) line(-40 + j * 3, 80, -40 + j * 3, 101, '#0505057d', 1.75);
    for (const b of [75, 98]) {
      box(
        -44,
        b,
        88,
        6,
        2,
        grad(-44, 0, 44, 0, '#1b1918', '#ada18c', '#504838', '#1b1917', '#7f6f57', '#191a1b'),
        '#0b0907',
        1.1,
      );
    }
  });
}
function tubeReflections(x: number) {
  at(x, 229, 0, () => {
    c.save();
    box(-29, -54, 58, 108, 10, null);
    c.clip();
    c.beginPath();
    for (let j = -13; j <= 13; j++) {
      for (let i = -6; i <= 6; i++) {
        const X = i * 5.7 + (j % 2) * 2.85;
        const Y = j * 4.935;
        c.moveTo(X - 2.85, Y + 1.65);
        c.lineTo(X - 2.85, Y - 1.65);
        c.lineTo(X, Y - 3.3);
        c.lineTo(X + 2.85, Y - 1.65);
      }
    }
    draw(null, '#200c006c', 0.48);
    c.restore();
    curves(
      tubeShell,
      '#cac9bd70',
      1.25,
      grad(
        -42,
        0,
        42,
        0,
        '#f8f0dd32',
        '#59667325',
        '#e1e6f027',
        '#ffffff03',
        '#bfb49d00',
        '#ffffff04',
        '#c2e0eb15',
        '#48506422',
        '#ebe4c64f',
      ),
    );
    c.lineCap = 'round';
    curves('M-34 40V-47Q-34 -73 -12 -77', '#eef9ff38', 6.3);
    curves('M-36 19V-48Q-36 -72 -17 -77', '#f8fbff75', 1.75);
    curves('M37 30V-49Q37 -69 27 -74', '#cbe9fd59', 1.35);
    curves('M-25 -69Q-9 -81 16 -75', '#fff8ea69', 3.3);
    curves('M-28 64Q-7 73 25 64', '#f4e3bf28', 2.3);
    curves('M-31 -61 Q-16 -84 19 -73 Q1 -72 -20 -56Z', null, 0, '#d7eaff28');
    disc(-1, -93, 2.1, '#c7d2caac');
  });
}
function tubeMeter() {
  c.save();
  box(139, 354, 202, 76, 15, '#070805', '#080706', 3);
  c.clip();
  box(140, 355, 200, 74, 14, grad(0, 355, 0, 429, '#544839', '#b19b73', '#d4c195', '#bfa982', '#bca279', '#65543f'));
  for (let j = 0; j <= 60; j++) {
    const a = -43 + (j * 86) / 60;
    at(240, 488, a, () => {
      const length = j % 10 === 0 ? 13 : j % 5 === 0 ? 9 : 5;
      line(0, -124, 0, -124 + length, j >= 50 ? '#8f271e' : '#262019', j % 5 === 0 ? 1.8 : 1);
    });
    if (j % 10 === 0) {
      const color = j >= 50 ? '#832319' : '#29231c';
      label(j, 240 + Math.sin(a * deg) * 100, 488 - Math.cos(a * deg) * 100, 13, color, 700, tech, 0.1);
    }
  }
  label('СЕК', 240, 412, 11, '#3f3021', 700, ff, 1.8);
  grit(0.26);
  c.restore();
  box(137, 352, 206, 80, 17, null, steel(240, 400), 2);
  box(140, 355, 200, 74, 14, null, '#120e0b', 3);
}
function tubePlate() {
  dial(240, steel(240, 240));
  dial(237, '#272522', '#0d0e0e', 2);
  dial(234, null, '#c2af8a', 1.2);
  dial(231, '#0b0c0d', '#0d0d0d', 3);
  dial(225, radial(230, 192, 264, '#3c3b35', '#272a25', '#20211e', '#111210', '#1b1915'), '#918068', 1);
  for (let i = 0; i < 80; i++) axis(i * 4.5, () => line(0, -232, 0, -226, i % 2 ? '#b4a893' : '#585347', 1.2));
  for (let j = 0; j < 33; j++) {
    const y = 26 + j * 13.4;
    const w = Math.sqrt(Math.max(0, 220 ** 2 - (240 - y) ** 2));
    for (let i = -Math.floor(w / 14); i <= Math.floor(w / 14); i++)
      disc(240 + i * 14, y, 2, '#0f100f', '#a8a09227', 0.8);
  }
  grit(0.38);
  patina(3423, 0.38);
  wire('M75 186C80 102 139 125 164 93Q187 60 246 69C338 74 297 133 392 133', '#862219');
  wire('M156 152Q130 121 191 111C258 103 285 40 347 134', '#181718');
  wire('M90 321Q184 395 209 336C253 408 351 317 377 357', '#6a231b');
  for (const sx of [-1, 1]) {
    const x = 240 + sx * 85;
    at(x, 88, sx * 32, () => {
      line(0, -26, 0, 42, '#847861', 4);
      for (let j = 0; j < 2; j++) box(-19, -19 + j * 34, 38, 7, 2, steel(0, 0), '#141310', 1.3);
      box(-18, -16, 36, 32, 5, grad(-18, 0, 18, 0, '#411411', '#a83521', '#781b12', '#38130d'), '#180a08', 1.8);
      line(-12, -11, -12, 9, '#feae7c99', 1.6);
      label('К73', 1, 1, 10, '#dab685', 600, tech, 0.6);
    });
    screw(240 + sx * 136, 124, 11, sx * 31);
    screw(240 + sx * 121, 374, 12, sx * 47);
    for (let k = 0; k < 8; k++) line(240 + sx * (40 + k * 6), 120, 240 + sx * (40 + k * 6), 124, '#ae9663', 1);
  }
  disc(240, 72, 37, steel(240, 72), '#0c0d0d', 3);
  disc(240, 72, 31, '#151616', '#151515', 2);
  for (let i = 0; i < 6; i++) at(240, 72, i * 60, () => box(-2.2, -37, 4.4, 6, 0, '#111413'));
  lens(240, 72, 21, true, '#1774fc');
  disc(240, 72, 67, radial(240, 72, 67, '#b4fdff84', '#1379ff38', '#135bff00'));
  for (const j of [-1, 1]) {
    line(240 + j * 24, 72, 240 + j * 63, 72, grad(240 + j * 24, 72, 240 + j * 63, 72, '#66c6ff8c', '#0e60ff00'), 1.1);
  }
  label('ИН-14', 240, 123, 14, '#b8ab85', 700, tech, 2);
  for (const x of tubesX) tubePlinth(x);
  for (const y of [212, 246]) {
    disc(240, y, 6, '#161210', '#997452', 1);
    shine('#ff4504', 6);
    disc(240, y, 3.2, '#ff9348');
    clearShadow();
  }
}

// The cell is wider than the spacing between tubes, because the glow overlaps the neighbours.
const CELL: [number, number] = [142, 154];
function cell(fn: () => void) {
  at(CELL[0] / 2, CELL[1] / 2, 0, () => {
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.scale(1.045, 1.125);
    fn();
  });
}

export const art: FaceArt['art'] = {
  // The body without the meter, shared by every layout.
  plate: () => tubePlate(),
  meter: () => tubeMeter(),
  // The lower edge of the meter, laid over the needle. It replaces clipping, which WFF does not have.
  meterLip: {
    crop: [168, 427, 144, 34],
    draw() {
      tubePlate();
      tubeMeter();
    },
  },
  needle: {
    pivot: [240, 488],
    draw() {
      at(240, 488, 0, () => {
        shine('#16090699', 2, 1.2, 1);
        poly([-0.6, -129, 0.6, -129, 2.1, -52, -2.1, -52], '#b0200c', '#491b12', 0.5);
      });
    },
  },
  panel: () => box(140, 358, 200, 62, 7, '#090905', steel(240, 390), 3),
  glass: () => {
    for (const x of tubesX) tubeReflections(x);
  },
  dotsAmbient: () => {
    for (const y of [212, 246]) disc(240, y, 3.1, '#b44115');
  },
};

export const fonts: FaceArt['fonts'] = {
  neon: {
    cell: CELL,
    chars: '0123456789',
    draw(ch) {
      cell(() => {
        const d = wireOf(ch);
        disc(0, 0, 67, radial(0, 0, 67, '#ff3e001a', '#fc360017', '#e6380000'));
        shine('#ff3100', 16);
        curves(d, '#ff280078', 9);
        shine('#ff4903', 8);
        curves(d, '#ff4500d8', 5.9);
        shine('#fc5b13', 3);
        curves(d, '#ff7c23', 4);
        clearShadow();
        curves(d, '#ffde9e', 1.87);
      });
    },
  },
  wire: {
    cell: CELL,
    chars: '0123456789',
    draw(ch) {
      cell(() => curves(wireOf(ch), '#db612c', 3.4));
    },
  },
};
