// Cathode: four glow tubes on a worn circuit board.
// The board runs to the edge of the screen, so the whole drawing is scaled up by K.

import type { FaceArt } from '@watchface/render';
import {
  at,
  box,
  c,
  clearShadow,
  curves,
  dial,
  disc,
  draw,
  grad,
  grit,
  lens,
  line,
  patina,
  radial,
  rng,
  screw,
  shine,
  steel,
  zoom,
} from '@watchface/render/paint';

// Digit outlines 0–9 as the cathode wires of a glow tube.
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
const K = 1.2;
const tubesX = [115, 198, 282, 365];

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

/** The instrument without digits. With `panel`, the blue lamp is lit and the readout frame is drawn. */
function board(panel: boolean) {
  dial(240, '#000');
  c.save();
  dial(200, null);
  c.clip();
  dial(200, radial(238, 237, 204, '#5b402a', '#4d3e2d', '#29231b', '#000000'));
  const R = rng(948);
  for (let i = 0; i < 160; i++) {
    const x = R() * 480;
    const y = R() * 480;
    const L = R() * 42 + 6;
    c.save();
    c.globalAlpha = 0.4 + R() * 0.38;
    curves(`M${x} ${y}h${L}l13 13v${L}`, '#897551', 2.2);
    disc(x, y, 3, '#1c1915', '#afa486', 1);
    c.restore();
  }
  for (let i = 0; i < 56; i++) {
    const x = R() * 364 + 55;
    const y = R() * 346 + 64;
    at(x, y, i % 2 ? 0 : 90, () => {
      box(-12, -4, 24, 8, 1, grad(0, -4, 0, 4, '#42392e', '#93825d', '#514339', '#191815'), '#000', 0.7);
      for (let q = 0; q < 4; q++) box(-8 + q * 4, -4, 1.8, 8, 0, ['#643828', '#97613d', '#181418', '#a89463'][q]);
    });
  }
  wire('M49 105C120 70 115 148 179 122Q237 96 290 112C400 149 348 65 449 97', '#642317');
  wire('M100 385C174 333 186 404 316 369S396 309 419 336', '#242825');
  for (let i = 0; i < 2; i++) {
    const x = i ? 343 : 137;
    at(x, 137, i ? 23 : -23, () => {
      disc(0, 0, 24, '#000', '#645c48', 2);
      disc(0, 0, 19, steel(0, 0), '#1b1b18', 1);
      disc(0, 0, 15, '#2d2924', '#000', 1);
      disc(0, 0, 13, grad(-13, 0, 13, 0, '#302e27', '#4b4842', '#27231d'));
      for (let k = 0; k < 8; k++) at(0, 0, k * 45, () => disc(0, -17, 1.55, '#1d1b17'));
      line(-9, 0, 9, 0, '#121210', 2);
      line(0, -9, 0, 9, '#151513', 2);
    });
    screw(x, 343, 9, i ? 60 : 125);
  }
  for (let i = 0; i < 2; i++) {
    at(240, 104 + i * 274, 0, () => {
      box(
        -51,
        -15,
        102,
        30,
        7,
        grad(0, -16, 0, 15, '#181815', '#9d8c6b', '#514838', '#342c21', '#110c08'),
        '#121211',
        1,
      );
      // Copper turns catch the light across the ceramic former. The panel
      // option places a blue indicator between the two banks of windings.
      for (const side of [-1, 1]) {
        for (let turn = 0; turn < 5; turn++) {
          const u = side * (21 + turn * 4);
          const coil = `M${u - 1} -14 Q${u + 4} -4 ${u + 1} 14`;
          curves(coil, '#2d1207', 4.4);
          curves(coil, grad(0, -14, 0, 14, '#5d280d', '#ffa259', '#bc5824', '#571e0d', '#d28241'), 3.3);
          line(u + 0.6, -10, u + 1, -6, '#ffe8bde6', 1.25);
        }
      }
      for (const j of [-44, 44])
        box(j - 4, -16, 8, 31, 2, grad(0, -16, 0, 16, '#21201d', '#b0af95', '#777766', '#171813'));
      line(-40, -9, 40, -9, '#c8d1c24a', 1);
    });
  }
  if (panel) {
    lens(240, 103, 13, true, '#587cff');
    box(159, 336, 162, 37, 3, '#000', '#847054', 2);
  }
  for (const x of tubesX) {
    for (let i = -2; i < 3; i++)
      box(x + i * 10 - 2, 157, 4, 162, 0, grad(x - 2, 0, x + 2, 0, '#71634a', '#bab4a2', '#4a4435'));
    for (const y of [168, 312]) {
      box(x - 26, y - 6, 52, 12, 2, grad(0, y - 6, 0, y + 6, '#000', '#817665', '#000'), '#000', 1);
    }
    box(x - 41, 164, 82, 153, 31, '#000', '#000', 2.3);
    box(
      x - 39,
      166,
      78,
      149,
      30,
      grad(x - 40, 0, x + 40, 0, '#221b11', '#534836', '#2d251d', '#131312', '#28241c', '#514636', '#171511'),
      '#6a5741',
      1.25,
    );
    box(x - 35, 170, 70, 141, 27, radial(x, 242, 80, '#3b2a1c', '#1d170f', '#000'), '#26221d', 2);
    for (let n = 0; n < 10; n++) at(x, 240, 0, () => curves(wireOf(n), '#bda87532', 0.88));
  }
  grit(0.38);
  patina(47, 0.28);
  dial(200, radial(240, 240, 200, '#00000000', [0.7, '#00000008'], [0.9, '#000000b0'], '#000000'));
  c.restore();
}

function glass() {
  c.save();
  dial(200, null);
  c.clip();
  for (const x of tubesX) {
    at(x, 240, 0, () => {
      box(
        -38,
        -74,
        76,
        148,
        30,
        grad(-38, 0, 38, 0, '#e1e4f02b', '#e2f0f612', '#edd08900', '#dccab300', '#ccdce31b', '#d7dde000'),
        '#eee4c631',
        1,
      );
      c.save();
      box(-34, -67, 68, 134, 24, null);
      c.clip();
      c.beginPath();
      for (let j = -10; j <= 10; j++) {
        for (let i = -5; i <= 5; i++) {
          const X = i * 9 + (j % 2) * 4.5;
          const Y = j * 7.79;
          c.moveTo(X - 4.5, Y + 2.6);
          c.lineTo(X - 4.5, Y - 2.6);
          c.lineTo(X, Y - 5.2);
          c.lineTo(X + 4.5, Y - 2.6);
        }
      }
      draw(null, '#200e007b', 0.9);
      c.translate(0.1, 0.45);
      draw(null, '#fff6bb5e', 0.42);
      c.restore();
      curves('M-28 -29V-44Q-28 -63 -11 -65', '#ece5cd60', 2.9);
      curves('M-24 -53Q-19 -66 -2 -66', '#fff8dc99', 1.4);
      disc(-26, -47, 1.8, '#fff8ddbb');
      curves('M28 25V41Q28 59 12 62', '#fff2c834', 1.5);
      for (const a of [-1, 1]) box(a * 32 - 1.6, -40, 3.2, 80, 1.5, '#b79f6a56');
    });
  }
  at(241, 86, -6, () => {
    c.scale(1, 0.31);
    disc(0, 0, 103, radial(0, 0, 103, '#e2edf036', '#dddff100'));
  });
  patina(82, 0.19);
  c.restore();
}

// The glow reaches past the neighbouring tubes, so the cell is wider than their spacing.
const CELL: [number, number] = [180, 212];
function glow(light: string, core: string) {
  return (ch: string) =>
    at(CELL[0] / 2, CELL[1] / 2, 0, () => {
      c.lineJoin = 'round';
      c.lineCap = 'round';
      // The layers of light add up, as they do in a lit tube.
      c.globalCompositeOperation = 'lighter';
      c.scale(0.95 * K, 1.1 * K);
      const d = wireOf(ch);
      disc(0, 0, 73, radial(0, 0, 73, `${light}47`, `${light}29`, `${light}00`));
      shine(light, 19);
      curves(d, `${light}5c`, 12);
      shine(light, 9);
      curves(d, `${light}9a`, 7);
      shine(light, 4);
      curves(d, light, 4.6);
      clearShadow();
      curves(d, core, 2.9);
    });
}
// No halo in ambient mode, so only store pixels inside the tube.
const WIRE_CELL: [number, number] = [80, 136];
function bare(col: string) {
  return (ch: string) =>
    at(WIRE_CELL[0] / 2, WIRE_CELL[1] / 2, 0, () => {
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.scale(0.95 * K, 1.1 * K);
      curves(wireOf(ch), col, 3.4);
    });
}

export const art: FaceArt['art'] = {
  board: () => zoom(K, () => board(false)),
  // The lamp and the readout frame, cut from a full board so they line up with it.
  lamp: { crop: [192, 27, 96, 97], draw: () => zoom(K, () => board(true)) },
  readout: { crop: [138, 350, 204, 55], draw: () => zoom(K, () => board(true)) },
  glass: () => zoom(K, glass),
  tubeEnds: () =>
    zoom(K, () => {
      // Leave the wire centres black. Two faint reflections and the contact
      // pins preserve the outline of each tube without lighting the board.
      for (const x of tubesX)
        at(x, 240, 0, () => {
          curves('M-34 -25V-42Q-34 -68 -8 -68H8Q34 -68 34 -42 M34 25V42Q34 68 8 68H-8Q-34 68 -34 42', '#715936', 1.4);
          curves('M-29 -45Q-28 -61 -14 -63', '#8b7954', 1.6);
          for (const pin of [-9, 0, 9]) line(pin, 69, pin, 75, '#736044', 2.4);
        });
    }),
};

export const fonts: FaceArt['fonts'] = {
  amber: { cell: CELL, chars: '0123456789', draw: glow('#ffb817', '#ffffae') },
  orange: { cell: CELL, chars: '0123456789', draw: glow('#ff6023', '#ffde91') },
  amber_wire: { cell: WIRE_CELL, chars: '0123456789', draw: bare('#b09a57') },
  orange_wire: { cell: WIRE_CELL, chars: '0123456789', draw: bare('#c9663a') },
};
