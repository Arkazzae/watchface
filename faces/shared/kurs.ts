import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { c, TAU } from '@watchface/render/paint';
import { etching } from './etching.ts';

const palettes = [
  [
    '#0e0b2f',
    '#26216a',
    '#6342b4',
    '#d762b4',
    '#ff9c8b',
    '#ffe3aa',
    '#af5899',
    '#543e9a',
    '#282261',
    '#19153d',
    '#0d0b26',
    '#ff739e',
    '#70edff',
    '#fff5dc',
    '#52428c',
  ],
  [
    '#23122c',
    '#57234b',
    '#b74957',
    '#eb8250',
    '#ffc577',
    '#fff4ba',
    '#c96554',
    '#79384b',
    '#462443',
    '#271738',
    '#140d24',
    '#ff8d51',
    '#ffdf94',
    '#fff6da',
    '#884150',
  ],
  [
    '#031831',
    '#094464',
    '#116a8a',
    '#30aeac',
    '#94ebb9',
    '#e7ffd1',
    '#388996',
    '#1d5983',
    '#10325c',
    '#091e3c',
    '#060e23',
    '#66e4cd',
    '#83ccff',
    '#efffec',
    '#175073',
  ],
] as const;
const digits = [
  '0111110/1111111/1100011/1100011/1100011/1100011/1100011/1100011/1100011/1111111/0111110',
  '0001100/0011100/0111100/1101100/0001100/0001100/0001100/0001100/0001100/0111111/0111111',
  '0111110/1111111/1100011/0000011/0000111/0001110/0011100/0111000/1110000/1111111/1111111',
  '1111110/1111111/0000011/0000011/0011110/0011110/0000111/0000011/1100011/1111111/0111110',
  '0000110/0001110/0011110/0110110/1100110/1100110/1111111/1111111/0000110/0000110/0000110',
  '1111111/1111111/1100000/1100000/1111110/1111111/0000011/0000011/1100011/1111111/0111110',
  '0011110/0111110/1110000/1100000/1111110/1111111/1100011/1100011/1100011/1111111/0111110',
  '1111111/1111111/0000011/0000110/0000110/0001100/0001100/0011000/0011000/0110000/0110000',
  '0111110/1111111/1100011/1100011/0111110/0111110/1100011/1100011/1100011/1111111/0111110',
  '0111110/1111111/1100011/1100011/1100011/1111111/0111111/0000011/0000111/0111110/0111100',
].map((str) => str.split('/'));
const glyphs: Record<string, string> = {
  '0': '75557',
  '1': '26227',
  '2': '71747',
  '3': '71717',
  '4': '55711',
  '5': '74717',
  '6': '74757',
  '7': '71122',
  '8': '75757',
  '9': '75717',
  P: '75744',
  N: '57555',
  W: '55575',
  T: '72222',
  S: '74217',
  R: '75765',
  O: '75557',
  B: '65656',
  D: '65556',
  '%': '51245',
  C: '74447',
  Z: '71247',
  Ś: '74217',
  U: '55557',
  M: '57555',
  E: '74647',
  H: '55755',
  F: '74644',
  A: '25755',
  ' ': '00000',
};

type Ink = number | string | CanvasGradient;

export function kurs(variant: 0 | 1 | 2): FaceArt {
  const p = palettes[variant];
  let seed = 127;
  function rand(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed * n) / 4294967296);
  }
  const pick = (inks: number[]) => inks[rand(inks.length)] as number;
  function r(x: number, y: number, w: number, h: number, k: Ink) {
    c.fillStyle = typeof k === 'number' ? (p[k] as string) : k;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function line(x: number, y: number, X: number, Y: number, k: Ink, size = 1) {
    const n = Math.max(Math.abs(X - x), Math.abs(Y - y), 1);
    for (let i = 0; i <= n; i++) r(x + ((X - x) * i) / n, y + ((Y - y) * i) / n, size, size, k);
  }
  function oval(x: number, y: number, a: number, b: number, k: Ink) {
    for (let i = -b; i <= b; i++) {
      const n = Math.round(a * Math.sqrt(1 - (i * i) / ((b + 0.2) * (b + 0.2))));
      r(x - n, y + i, n * 2 + 1, 1, k);
    }
  }
  function glow(x: number, y: number, a: number, hue: number) {
    const g = c.createRadialGradient(x, y, 0, x, y, a);
    g.addColorStop(0, `${p[hue]}bb`);
    g.addColorStop(1, `${p[hue]}00`);
    r(x - a, y - a, 2 * a, 2 * a, g);
  }

  function sky() {
    seed = 127;
    const g = c.createLinearGradient(0, 0, 0, 97);
    [0, 0.38, 0.65, 0.85, 1].forEach((v, i) => {
      g.addColorStop(v, p[i] as string);
    });
    r(0, 0, 160, 160, g);
    for (let i = 0; i < 103; i++) {
      c.globalAlpha = 0.12 + rand(45) * 0.01;
      r(rand(160), rand(76), 1, 1, 13);
    }
    c.globalAlpha = 1;
    (
      [
        [46, 20],
        [23, 59],
        [111, 16],
        [91, 66],
        [132, 31],
        [122, 62],
      ] as const
    ).forEach(([x, y]) => {
      r(x - 1, y, 3, 1, 12);
      r(x, y - 1, 1, 3, 13);
    });
    glow(45, 76, 31, 4);
    glow(45, 76, 15, 5);
    oval(45, 76, 11, 11, 5);
    oval(45, 74, 10, 9, 13);
    r(37, 80, 18, 1, 5);
    r(36, 83, 19, 1, 4);
  }
  function horizon() {
    seed = 307;
    for (let i = 0; i < 25; i++) {
      const x = rand(160),
        y = 58 + rand(30);
      c.globalAlpha = 0.15 + rand(30) / 100;
      r(x, y, 6 + rand(32), 1, i % 2 ? 4 : 2);
      r(x + 4, y - 1, 6 + rand(14), 1, i % 2 ? 4 : 2);
    }
    c.globalAlpha = 1;
    for (let x = 0; x < 160; ) {
      const h = 7 + rand(13),
        w = 3 + rand(7);
      r(x, 100 - h, w, h, 6);
      r(x + 1, 98 - h, 1 + rand(w - 1), 3, 6);
      if (rand(4) === 1) r(x + 2, 94 - h, 1, 6, 6);
      x += w + 1;
    }
  }
  function skyline() {
    seed = 632;
    for (let x = 0; x < 160; ) {
      const h = 12 + rand(11),
        w = 5 + rand(9);
      r(x, 104 - h, w, h, 7);
      r(x + 2, 102 - h, 3, 2, 7);
      r(x, 104 - h, 1, h, 6);
      for (let y = 106 - h; y < 101; y += 3)
        for (let col = 1; col < w - 1; col += 3) if (rand(4)) r(x + col, y, 1 + rand(2), 1, pick([2, 11, 4, 12, 6]));
      x += w + 1;
    }

    const x = 72;
    for (let i = -1; i <= 1; i += 2) {
      line(x, 66, x + i * 2, 80, 11);
      line(x + i * 2, 80, x + i * 7, 96, 11, 2);
      line(x + i * 2, 80, x - i * 4, 89, 4);
      line(x + i * 4, 89, x - i * 2, 84, 5);
      line(x, 77, x + i * 2, 81, 5);
    }
    r(x, 60, 1, 17, 11);
    r(x, 64, 1, 2, 13);
    r(x - 2, 72, 5, 2, 8);
    r(x - 2, 72, 5, 1, 5);
    r(x - 4, 80, 9, 3, 8);
    r(x - 4, 80, 9, 1, 11);
    r(x - 3, 81, 7, 1, 5);
    glow(x, 60, 4, 11);
    r(x, 60, 1, 1, 13);
  }

  function waterfront() {
    seed = 612;
    for (let x = 0; x < 160; ) {
      const w = 10 + rand(12),
        y = 86 + rand(12);
      r(x, y, w, 106 - y, 8);
      r(x + 2, y - 2, 4, 2, 8);
      r(x + w - 4, y, 4, 106 - y, 9);
      r(x, y, w - 4, 1, 7);
      r(x + 2, y - 2, 1, 1, 11);
      for (let row = y + 2; row < 104; row += 3)
        for (let a = 1; a < w - 5; a += 3) {
          const hue = pick([12, 11, 5, 7, 7, 9, 9]);
          r(x + a, row, 2, 1, hue);
          if (hue === 12 && rand(2)) glow(x + a, row, 3, 12);
        }
      if (rand(3) === 0) r(x + 2, y + 2, w - 5, 1, 12);
      x += w + 1;
    }
    for (const [x, hue] of [
      [22, 11],
      [139, 12],
    ] as const) {
      const y = 76 + rand(9);
      r(x - 2, y - 2, 11, 26, 9);
      r(x - 1, y - 1, 9, 24, hue);
      r(x, y, 7, 22, 8);
      [
        '001000/111111/001001/010001/010001/100011',
        '000000/111111/000001/000010/000100/011000',
        '000000/011110/000100/000100/000100/111111',
      ].forEach((s, i) => {
        s.split('/').forEach((row, j) => {
          [...row].forEach((v, a) => {
            if (v === '1') r(x + a, y + 1 + i * 7 + j, 1, 1, hue);
          });
        });
      });
      glow(x + 3, y + 10, 14, hue);
    }
    r(0, 104, 160, 5, 9);
    r(0, 106, 160, 1, 7);
    for (let x = 0; x < 160; x += 4) r(x, 105, rand(3) + 1, 1, rand(4) ? 12 : 11);

    c.translate(0, 109);
    r(0, 0, 160, 15, 8);
    for (let i = 0; i < 205; i++) r(rand(160), rand(15), 2 + rand(8), 1, pick([7, 9, 7, 8, 7, 9]));
    for (let i = 0; i < 17; i++) {
      const x = rand(160),
        hue = pick([11, 2, 12, 4, 7]);
      for (let j = 0; j < 7; j++) {
        c.globalAlpha = 0.25 + 0.7 * (1 - j / 7);
        r(x + rand(6), rand(2) + 2 * j, rand(5) + 1, 1, hue);
      }
    }
  }
  function tracks() {
    r(0, 119, 160, 2, 10);
    r(0, 118, 160, 1, 14);
    for (let x = 0; x < 160; x += 32) r(x, 119, 3, 6, 10);
    const pole = 124;
    for (let x = 0; x < 160; x++) {
      const q = ((x + 160 - pole) % 160) / 160;
      const y = Math.round(60 + 56 * q * (1 - q));
      r(x, y, 1, 1, 9);
      r(x, y + 3, 1, 1, 8);
    }
    r(pole, 56, 4, 69, 10);
    r(pole, 56, 1, 69, 14);
    r(pole - 6, 59, 16, 2, 10);
    r(pole - 4, 63, 12, 1, 10);
    for (let j = -1; j < 2; j++) r(pole + 1 + j * 5, 57, 2, 2, 9);
    r(pole + 1, 72, 3, 3, 11);
    r(pole + 1, 73, 3, 1, 13);
  }
  function rain() {
    seed = 921;
    for (let i = 0; i < 94; i++) {
      const x = rand(160),
        y = rand(157);
      c.globalAlpha = 0.1 + rand(23) / 100;
      r(x, y, 1, rand(5) + 1, 13);
      if (i % 4 === 0) {
        r(x - 1, y + 1, 1, 1, 13);
        r(x - 1, y + 2, 2, 1, 9);
      }
    }
  }
  function carriage() {
    seed = 100;
    // Reflections of the carriage lamps and the window seals.
    for (let i = 0; i < 2; i++) {
      c.save();
      if (i) {
        c.translate(160, 0);
        c.scale(-1, 1);
      }
      for (let y = 31; y < 125; y++) {
        const w = Math.round(13 - (y - 31) * 0.066 + Math.max(0, y - 111) ** 2 * 0.052);
        r(0, y, w, 1, 10);
        r(w - 4, y, 2, 1, 14);
        r(w + 1, y, 1, 1, 8);
      }
      c.globalAlpha = 0.26;
      r(16, 25, 2, 65, 12);
      r(20, 33, 1, 32, 12);
      c.globalAlpha = 0.7;
      r(27, 14, 25, 1, 12);
      r(32, 16, 18, 1, 12);
      c.restore();
    }
    r(0, 124, 160, 36, 10);
    r(0, 124, 160, 1, 11);
    r(0, 125, 160, 6, 14);
    r(0, 126, 160, 1, 8);
    r(0, 131, 160, 2, 9);
    r(0, 134, 160, 1, 8);
    for (let x = 0; x < 160; x += 13) r(x, 128, rand(8), 1, 7);
    r(28, 124, 28, 1, 5);
    r(123, 124, 15, 1, 12);

    oval(98, 128, 26, 2, 9);
    dots(false);
    // Keep the rectangular strips inside the dial on the unmasked Android preview.
    c.beginPath();
    c.rect(0, 0, 160, 160);
    c.arc(80, 80, 80, 0, TAU);
    c.fillStyle = '#000';
    c.fill('evenodd');
  }
  function tail(frame: number) {
    const phase = (frame * TAU) / 60;
    const tail: [number, number][] = [];
    for (let i = 0; i <= 44; i++) {
      const a = i / 44;
      const x = 99 - i - 0.15 * i * Math.sin(a * 2.7 + phase);
      const y = 126 + a * 2 - 4 * a * a * Math.sin(a * 5 + phase) - a ** 7 * (6 + 4 * Math.sin(phase));
      tail.push([x, y]);
    }
    for (const [x, y] of tail) r(x - 2, y - 3, 5, 5, 14);
    tail.forEach(([x, y], i) => {
      r(x - 2, y - 2, 5, 5, i > 41 ? 13 : i > 39 ? 5 : i % 10 < 3 ? 9 : 10);
    });
  }
  function cat(frame: number) {
    const tap = frame / 12;
    const look = tap > 0.12 && tap < 3.12;
    const turn = tap < 0.15 || (tap > 3.1 && tap < 3.25);
    const lift = tap < 3 ? Math.max(0, Math.sin(Math.min(1, tap * 2) * Math.PI)) * 3 : 0;
    oval(101, 117, 15, 11, 10);
    oval(101, 109, 12, 15, 10);
    oval(90, 122, 6, 5, 10);
    oval(113, 122, 5, 5, 10);
    line(90, 105, 85, 118, 11);
    line(86, 117, 84, 119, 11);
    line(112, 106, 116, 118, 14);
    line(113, 108, 116, 116, 12);
    oval(99, 115, 10, 10, 9);
    oval(101, 113, 10, 10, 10);
    if (look) {
      oval(101, 108, 6, 9, 13);
      oval(101, 111, 4, 8, 5);
      r(94, 117, 3, 10, 9);
      r(105, 117, 3, 10, 9);
      oval(95, 127, 3, 1, 13);
      oval(107, 127, 3, 1, 13);
    } else {
      line(109, 115, 112, 118, 9, 2);
      line(110, 119, 113, 121, 9, 2);
    }
    r(89, 101, 24, 4, 11);
    r(91, 104, 20, 2, 3);
    if (look) {
      oval(101, 106, 2, 2, 5);
      r(100, 105, 2, 1, 13);
    } else {
      line(92, 103, 84, 113, 11, 3);
      r(84, 112, 5, 1, 5);
    }
    c.save();
    const x = look ? 101 : 99,
      y = 89 - Math.round(lift) + Math.round(0.76 * Math.sin(tap * 2));
    c.translate(x, y);
    if (turn) c.scale(0.86, 1);
    const ear = Math.sin(tap * 1.75) > 0.96 ? 2 : 0;
    for (const d of [-1, 1]) {
      const rim = d < 0 ? 11 : 12;
      for (let i = 0; i < 15; i++) {
        const h = i + (d < 0 ? ear : 0),
          w = 2 + Math.floor(i * 0.81);
        const b = d < 0 ? -14 - Math.floor(i / 7) : 15 - w + Math.floor(i / 7);
        r(b, h - 17, w, 1, 10);
        r(d < 0 ? b : b + w - 1, h - 17, 1, 1, rim);
        if (look && i >= 4 && i < 12)
          r(d < 0 ? b + 2 : b + w - 2 - Math.floor((i - 3) * 0.65), h - 17, Math.floor((i - 3) * 0.65), 1, 3);
      }
    }
    oval(0, 1, 17, 12, 10);
    r(-16, -4, 1, 4, 11);
    r(-17, 0, 1, 5, 11);
    r(-16, 5, 1, 2, 11);
    r(-14, -7, 4, 1, 11);
    r(-10, -9, 4, 1, 11);
    r(-6, -11, 11, 1, 4);
    r(14, -6, 2, 1, 12);
    r(16, -4, 1, 3, 12);
    r(17, 0, 1, 5, 12);
    for (const xx of [-4, 0, 4]) r(xx, -10, 2, xx === 0 ? 5 : 3, 9);
    if (look) {
      const blink = (tap > 0.88 && tap < 1.09) || (tap > 2.32 && tap < 2.48);
      for (const d of [-1, 1]) {
        const u = d * 8;
        if (blink) {
          r(u - 2, 0, 5, 1, 5);
          r(u - 3, 1, 1, 1, 5);
          r(u + 3, 1, 1, 1, 5);
        } else {
          oval(u, 0, 3, 3, 5);
          oval(u, 0, 1, 3, 10);
          r(u - 2, -2, 2, 2, 13);
        }
        line(d * 12, 5, d * 20, 3, 13);
        line(d * 12, 7, d * 19, 8, 14);
        r(u - 2, 5, 4, 1, 11);
        oval(d * 2, 7, 3, 2, 13);
      }
      r(-1, 4, 3, 2, 11);
      r(0, 7, 1, 2, 10);
    } else {
      r(-14, -1, 2, 3, 5);
      r(-14, -1, 1, 1, 13);
      line(-12, 5, -21, 3, 13);
      line(-13, 6, -21, 7, 14);
      line(-14, 8, -10, 10, 14);
      line(9, 10, 14, 7, 14);
    }
    c.restore();
    if (look) {
      c.globalAlpha = Math.max(0, Math.min(1, tap * 3, (3.12 - tap) * 3));
      const y0 = 79 - Math.round(tap * 5);
      ['01100110', '11111111', '11111111', '01111110', '00111100', '00011000'].forEach((row, j) => {
        [...row].forEach((v, a) => {
          if (v === '1') r(121 + a, y0 + j, 1, 1, a === 1 && j === 1 ? 13 : 11);
        });
      });
      c.globalAlpha = 1;
    }
  }

  function numerals(aod: boolean): BitmapFontArt {
    return {
      cell: [69, 108],
      chars: '0123456789',
      draw(ch) {
        c.scale(3, 3);
        const g = c.createLinearGradient(0, 0, 0, 34);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(1, p[13]);
        const pat = digits[Number(ch)] as string[];
        for (const pass of aod ? [2] : [0, 1, 2]) {
          pat.forEach((row, j) => {
            for (let l = 0; l < 7; l++)
              if (row[l] === '1') {
                const x = 1 + 3 * l,
                  y = j * 3;
                if (aod) {
                  if (row[l - 1] !== '1') r(x, y, 1, 3, 12);
                  if (row[l + 1] !== '1') r(x + 2, y, 1, 3, 12);
                  if (pat[j - 1]?.[l] !== '1') r(x, y, 3, 1, 12);
                  if (pat[j + 1]?.[l] !== '1') r(x, y + 2, 3, 1, 12);
                } else if (!pass) r(x - 1, y, 5, 6, 9);
                else if (pass === 1) r(x, y + 1, 3, 4, 11);
                else r(x, y, 3, 3, g);
              }
          });
        }
      },
    };
  }
  function small(ink: number, chars: string): BitmapFontArt {
    return {
      cell: [12, 21],
      chars,
      draw(ch) {
        c.scale(3, 3);
        const rows = glyphs[ch] as string;
        if (ch === 'Ś') r(1, 0, 1, 1, ink);
        for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if (Number(rows[i]) & (4 >> j)) r(j, i + 2, 1, 1, ink);
      },
    };
  }
  function dots(aod: boolean) {
    for (const y of [33, 44]) {
      if (!aod) r(77, y + 2, 6, 6, 9);
      r(77, y, 6, 6, aod ? 12 : 11);
      if (aod) r(78, y + 1, 4, 4, 'black');
    }
  }

  function ambient() {
    dots(true);
    for (const d of [-1, 1]) {
      line(80 + d * 14, 94, 80 + d * 13, 79, 14);
      line(80 + d * 13, 79, 80 + d * 6, 85, 14);
      line(80 + d * 6, 85, 80, 84, 14);
      line(80 + d * 14, 94, 80 + d * 9, 99, 14);
      line(80 + d * 9, 99, 80 + d * 14, 118, 14);
      line(80 + d * 14, 118, 80 + d * 10, 123, 14);
      r(80 + d * 7 - 2, 92, 4, 1, 5);
    }
    r(48, 123, 64, 1, 14);
  }
  function gauges() {
    r(76, 139, 1, 7, 14);
    r(85, 140, 10, 5, 12);
    r(95, 141, 1, 3, 12);
    r(86, 141, 8, 3, 10);
  }

  // Moving strips must keep their corners until they reach the carriage mask.
  function layer(paint: (frame: number) => void, rectangular = false, frames?: number) {
    return {
      pixel: true,
      frames,
      pivot: rectangular ? ([0, 0] as [number, number]) : undefined,
      draw(frame: number) {
        c.scale(3, 3);
        paint(frame);
      },
    };
  }
  return {
    art: {
      etch: etching(
        [
          p[14],
          'M78 329 H153 V317 H180 M120 336 H177 M303 325 H357 V313 H393 M312 337 H366 M87 284 H123 M342 283 H369',
          3,
        ],
        [p[12], 'M132 284 H153 M153 301 H169 M310 301 H326 M366 337 H373', 3],
      ),
      sky: layer(sky),
      horizon: layer(horizon, true),
      skyline: layer(skyline, true),
      waterfront: layer(waterfront, true),
      tracks: layer(tracks, true),
      rain: layer(rain, true),
      carriage: layer(carriage, true),
      tail: layer(tail, false, 60),
      cat: layer(cat, false, 40),
      gauges: layer(gauges),
      ambient: layer(ambient),
    },
    fonts: {
      dial: numerals(false),
      dim: numerals(true),
      calendar: small(13, '0123456789 PNWTSROBDCZŚUMEHFA'),
      battery: small(12, '0123456789%'),
    },
  };
}
