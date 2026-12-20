// Perimeter: a monochrome instrument whose hours, minutes and seconds run round the rim
// as three markers, with a step gauge and a battery bar.

import type { FaceArt } from '@watchface/render';
import { arc, at, box, c, clearShadow, curves, dial, disc, line, shine } from '@watchface/render/paint';

// Stroke lettering in a 15 by 24 box.
const glyphs: Record<string, string> = {
  0: 'M3.3 0H11.7Q15 0 15 3.3V20.7Q15 24 11.7 24H3.3Q0 24 0 20.7V3.3Q0 0 3.3 0Z M1 19L14 5',
  1: 'M0 0H7.5V24M0 24H15',
  2: 'M0 4Q0 0 4 0H11Q15 0 15 4V6Q15 9 10 11L5 13Q0 15 0 19V24H15',
  3: 'M0 3Q0 0 3 0H11Q15 0 15 4V8Q15 12 11 12H6M11 12Q15 12 15 16V20Q15 24 11 24H3Q0 24 0 21',
  4: 'M12 24V0L0 14V16H15',
  5: 'M15 0H0V11H12L15 14V21L12 24H3L0 21',
  6: 'M7 0L.8 10.7Q0 12 0 14V20.5Q0 24 3.5 24H11.5Q15 24 15 20.5V14.5Q15 11 11.5 11H3.5Q0 11 0 14.5',
  7: 'M0 0H15V4L5 24',
  8: 'M3 12L0 9V3L3 0H12L15 3V9L12 12H3L0 15V21L3 24H12L15 21V15L12 12',
  9: 'M8 24L14.2 13.3Q15 12 15 10V3.5Q15 0 11.5 0H3.5Q0 0 0 3.5V9.5Q0 13 3.5 13H11.5Q15 13 15 9.5',
  A: 'M0 24V6L5 0H10L15 6V24M0 14H15',
  B: 'M0 0V24H12L15 21V15L12 12H0M0 0H12L15 3V9L12 12',
  C: 'M15 3L12 0H3L0 3V21L3 24H12L15 21',
  D: 'M0 0H11Q15 0 15 4V20Q15 24 11 24H0Z',
  E: 'M15 0H0V24H15M0 12H13',
  F: 'M0 24V0H15M0 12H13',
  G: 'M15 3L12 0H3L0 3V21L3 24H15V13H8',
  H: 'M0 0V24M15 0V24M0 12H15',
  I: 'M2 0H13M7.5 0V24M2 24H13',
  J: 'M15 0V21L12 24H3L0 21V17',
  K: 'M0 0V24M15 0L0 13M5 9L15 24',
  L: 'M0 0V24H15',
  M: 'M0 24V0L7.5 12L15 0V24',
  N: 'M0 24V0L15 24V0',
  O: 'M3 0H12L15 3V21L12 24H3L0 21V3Z',
  P: 'M0 24V0H12L15 3V10L12 13H0',
  Q: 'M3 0H12L15 3V21L12 24H3L0 21V3ZM10 18L16 25',
  R: 'M0 24V0H12L15 3V10L12 13H0M6 13L15 24',
  S: 'M15 3L12 0H3L0 3V8L3 11L12 13L15 16V21L12 24H3L0 21',
  T: 'M0 0H15M7.5 0V24',
  U: 'M0 0V21L3 24H12L15 21V0',
  V: 'M0 0V8L7.5 24L15 8V0',
  W: 'M0 0V24L7.5 12L15 24V0',
  X: 'M0 0L15 24M15 0L0 24',
  Y: 'M0 0L7.5 12L15 0M7.5 12V24',
  Z: 'M0 0H15L0 24H15',
  '-': 'M2 12H13',
  '+': 'M0 12H15M7.5 4.5V19.5',
};
// Letters with marks, for day names in other languages than English.
const ACUTE = 'M6 -3L10 -7';
const DOTS = 'M4 -4.5V-3.5M11 -4.5V-3.5';
const marked: Record<string, string> = {
  Á: `${glyphs.A} ${ACUTE}`,
  Ą: `${glyphs.A} M15 24Q11 26 13 29`,
  Ä: `${glyphs.A} ${DOTS}`,
  Ć: `${glyphs.C} ${ACUTE}`,
  É: `${glyphs.E} ${ACUTE}`,
  Ę: `${glyphs.E} M15 24Q11 26 13 29`,
  Í: `${glyphs.I} ${ACUTE}`,
  Ł: `${glyphs.L} M-2 15L6 9`,
  Ń: `${glyphs.N} ${ACUTE}`,
  Ó: `${glyphs.O} ${ACUTE}`,
  Ö: `${glyphs.O} ${DOTS}`,
  Ś: `${glyphs.S} ${ACUTE}`,
  Ú: `${glyphs.U} ${ACUTE}`,
  Ü: `${glyphs.U} ${DOTS}`,
  Ź: `${glyphs.Z} ${ACUTE}`,
  Ż: `${glyphs.Z} M7.5 -4.5V-3.5`,
};
Object.assign(glyphs, marked);

const white = '#f8f8f8';
/** The design is drawn on a 410 px grid and scaled to the face. */
const K = 480 / 410;
const inGrid = (fn: () => void) =>
  at(240, 240, 0, () => {
    c.scale(K, K);
    fn();
  });

/** Text in the stroke lettering, centred on x and y, at a fixed pitch. */
function type(str: string, x: number, y: number, height: number, pitch: number, col: string, w: number) {
  const r = height / 24;
  at(x - (str.length - 1) * pitch * 0.5 - r * 7.5, y - height / 2, 0, () => {
    c.lineCap = 'square';
    c.lineJoin = 'round';
    for (let i = 0; i < str.length; i++) {
      const d = glyphs[str[i] as string];
      if (d) {
        at(i * pitch, 0, 0, () => {
          c.scale(r, r);
          curves(d, col, w);
        });
      }
    }
  });
}

function icons() {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  shine('#ffffff21', 2.4);
  const side = '#bcbcbc';
  curves('M-173 -78L-166 -85L-159 -78M-173 80L-166 87L-159 80', side, 1.9);
  curves('M129 -76H142V-66H139V-63L135 -66H129Z M132 -72H139', side, 1.8);
  disc(164, 83, 7.3, null, side, 2.05);
  curves('M164 78V83L167 84', side, 1.8);
  c.restore();
}

/** Everything inside the ring that does not move: the dial, the gauge track and its icons, the battery frame. */
function base() {
  dial(240, '#000');
  inGrid(() => {
    disc(0, 0, 169, '#000', '#dcdcdc', 1.25);
    arc(0, 0, 143, 90, 270, '#3c3c3c', 40);
    for (let i = 0; i < 60; i++) {
      at(0, 0, i * 6, () => line(0, -118, 0, i % 5 ? -111 : -109, i % 5 ? '#555555' : '#d6d6d6', i % 5 ? 1.03 : 2.1));
    }
    c.save();
    shine('#ffffff22', 2.6);
    disc(-140, -35, 3.4, white);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    curves(
      'M-151 -20L-146 -28L-140 -29L-136 -24L-131 -22M-141 -28L-143 -17L-138 -14L-138 -5M-143 -17L-152 -5',
      white,
      4.35,
    );
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) box(126 + i * 7, -22 + j * 5.25, 7, 5.25, 0, white);
    c.restore();
    icons();
    box(-29, 68, 58, 9, 0, null, '#9e9e9e', 1.4);
    shine('#ffffff19', 2.1);
    box(-4, 81, 8, 6, 0, '#dddddd');
    clearShadow();
  });
}

/** A marker on the rim, turned by the watch. */
function marker(w: number, body: string, tip: string) {
  inGrid(() => {
    // A clipped shoulder and chevrons distinguish the broad hour cursor
    // from the single minute pointer and narrow seconds dash.
    const half = w / 2;
    curves(`M${-half} -201 H${half}V-178L0 -171L${-half} -178Z`, '#000', 1, body);
    if (w > 7) {
      const notch = half - 2;
      for (let j = 0; j < (w > 13 ? 2 : 1); j++) {
        const y = -177 - j * 5;
        curves(`M${-notch} ${y - 5}L0 ${y}L${notch} ${y - 5}`, '#131313', 1.9);
      }
    }
    shine(tip, 3);
    box(-w / 2, -201, w, 8, 1, tip);
    clearShadow();
  });
}

const colon = (col: string) =>
  inGrid(() => {
    for (const y of [-9, 9.5]) box(-2.6, y, 5.2, 10, 1.7, col);
  });

// Glyph cells. The lettering cell is one pitch wide, so letters sit at the design's spacing.
const TEXT_CELL: [number, number] = [18, 36];
const CLOCK_CELL: [number, number] = [48, 64];
function glyphCell(cell: [number, number], height: number, col: string, w: number, glow?: [string, number]) {
  return (ch: string) => {
    at(cell[0] / 2, cell[1] / 2, 0, () => {
      c.scale(K, K);
      if (glow) shine(...glow);
      type(ch, 0, 0, height, 0, col, w);
    });
  };
}

export const art: FaceArt['art'] = {
  base,
  hourMarker: { pivot: [240, 240], draw: () => marker(28, '#8c8c8c', '#ffffff') },
  minuteMarker: { pivot: [240, 240], draw: () => marker(13, '#616161', '#ededed') },
  secondMarker: { pivot: [240, 240], draw: () => marker(7, '#d8d8d8', '#ffffff') },
  numerals: () => {
    inGrid(() => {
      shine('#ffffff23', 2.3);
      type('12', 0, -184, 16, 15, '#cccccc', 3.3);
      type('6', 0, 185, 16, 15, '#cccccc', 3.3);
      type('9', -184, 1, 16, 15, '#cccccc', 3.3);
      type('3', 184, 1, 16, 15, '#cccccc', 3.3);
      clearShadow();
    });
    c.save();
    shine('#ffffff24', 4.4);
    colon('#ffffff');
    c.restore();
  },
  ambientTrack: () => {
    colon('#9d9d9d');
    arc(240, 240, 138, 90, 270, '#383838', 2);
    for (let i = 1; i < 4; i++) at(240, 240, 90 + i * 45, () => line(0, -144, 0, -150, '#737373', 2));
    disc(102, 230, 3.8, '#959595');
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) box(366 + i * 5, 218 + j * 4, 5, 4, 0, '#979797');
  },
};

export const fonts: FaceArt['fonts'] = {
  lettering: {
    cell: TEXT_CELL,
    chars: `${Object.keys(glyphs).join('')}`,
    draw: glyphCell(TEXT_CELL, 16.9, white, 3.85, ['#ffffff23', 2.3]),
  },
  clock: {
    cell: CLOCK_CELL,
    chars: '0123456789',
    draw: glyphCell(CLOCK_CELL, 38, '#ffffff', 3.67, ['#ffffff24', 4.4]),
  },
  clock_dim: { cell: CLOCK_CELL, chars: '0123456789', draw: glyphCell(CLOCK_CELL, 38, '#9d9d9d', 2.45) },
};
