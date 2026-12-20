// Redline: a field instrument with a coloured scale, a date window and lume hands.
// The dial runs to the edge of the screen, so the whole drawing is scaled up by K.

import type { FaceArt } from '@watchface/render';
import {
  arc,
  arcText,
  axis,
  box,
  c,
  clearShadow,
  dial,
  ff,
  grad,
  grit,
  label,
  line,
  patina,
  poly,
  radial,
  shadowOnly,
  shine,
  steel,
  zoom,
} from '@watchface/render/paint';

const K = 1.11;
const lume = '#cfdda1';

type Slot = 'none' | 'label' | 'readout';

const sectors = [
  [-7, 20, '#993025', '#9e4639'],
  [20, 47, '#a78534', '#927335'],
  [47, 75, '#467632', '#59784c'],
] as const;

// Recessed minute marks inside the coloured timer, with broader five-minute cuts.
function timerTicks(dim: boolean) {
  for (let i = 0; i <= 12; i++)
    axis(i * 6, () => {
      const major = i % 5 === 0;
      const length = major ? 10 : 5;
      const width = major ? 2.7 : 1.55;
      const y = dim ? -174 : -135;
      if (!dim) line(0.9, y, 0.9, y + length, '#1b170d', width + 1);
      line(0, y, 0, y + length, dim ? '#85825d' : '#f1dea5', width);
    });
}

/** The dial without the data. `slot` is what sits in the middle below the centre. */
function plate(slot: Slot) {
  dial(240, '#000');
  grit(0.022, 480, 'lighter');
  for (let i = 0; i < 110; i++) dial(201 - i * 1.78, null, i % 3 ? '#9287650b' : '#0000001f', 0.55);
  for (const [a, b, color] of sectors) arc(240, 240, 155, a, b, color, 85);
  timerTicks(false);
  for (const r of [112, 123, 136]) arc(240, 240, r, -7, 75, '#000000d9', 2.4);
  for (let i = 0; i < 60; i++) {
    axis(i * 6, () => {
      if (i > 3 && i < 10) line(0, -201, 0, -197, '#deddbf', 1.45);
      else if (i % 5 === 0) poly([-5, -198, 5, -198, 0, -189], lume);
      else line(0, -199, 0, -193, '#b3af95', 1.8);
    });
  }
  for (let i = 0; i < 12; i++) {
    if (i === 6) continue;
    const a = (i * Math.PI) / 6;
    const x = Math.sin(a);
    const y = -Math.cos(a);
    shine('#d9ff6527', 4);
    label(
      i < 3 ? ([15, 10, 5][i] as number) : i,
      240 + x * 163,
      240 + y * 163,
      i < 3 ? 30 : 41,
      i < 3 ? '#e9d596' : lume,
      700,
      ff,
      -0.9,
      53,
    );
    clearShadow();
    if (i > 2) label(i + 12, 240 + x * 118, 240 + y * 118, 16, '#bbb69e', 600, ff, 0.3);
  }
  arcText('ТАЙМЕР', 184, 5.2, 38, '#f1e4c4', 11);
  box(218, 385, 44, 41, 1, steel(244, 411), '#000', 2.4);
  box(221, 388, 38, 35, 0.6, grad(225, 390, 226, 425, '#4e4b40', '#b5b39a', '#d2cfb4'), '#1a1917', 1.5);
  line(220, 405, 260, 405, '#10110e42', 0.8);
  if (slot === 'label') label('АВТОПОДЗАВОД', 240, 303, 11, '#aba796', 600, ff, 1.25);
  if (slot === 'readout') box(149, 286, 182, 39, 2, '#000', '#98967b', 1.4);
  dial(203, radial(223, 238, 218, '#00000000', [0.69, '#00000000'], [0.89, '#00000038'], '#000000cc'));
  grit(0.31);
  patina(313, 0.35);
  // Keep the fixed pointer on the scale, clear of the calendar and below the hands.
  axis(-6, () => {
    shine('#080502d6', 2, 1.4, 2);
    poly([-3, -185, 0, -200, 3, -185, 2, -105, -2, -105], '#d85140', '#56241b', 0.85);
    clearShadow();
    line(1, -186, 1, -106, '#ffb0a0', 0.7);
    box(-4.3, -127, 8.6, 14, 1, '#481c13', '#dfa18b', 0.8);
    box(-2.5, -125, 5, 10, 0.5, lume);
  });
}

const HOUR = { r: 106, w: 13 };
const MINUTE = { r: 177, w: 9 };
function handBody({ r, w }: typeof HOUR) {
  box(-w, -r, w * 2, r + 34, 0.9, grad(-w, 1, w, 1, '#686d6b', '#afb7ad', '#8c938f', '#555754'), '#181918', 1.2);
}
function hand(size: typeof HOUR) {
  const { r, w } = size;
  axis(0, () => {
    handBody(size);
    line(-w + 1, -r + 1, -w + 1, 32, '#dcdad8', 1);
    shine('#bed8645c', 6);
    box(-w * 0.54, -r + 5, w * 1.08, r - 56, 0.6, grad(-w, 1, w, 1, '#7f9637', '#ccdb81', '#8da74d'), '#424532', 1);
    clearShadow();
    line(w * 0.6, -r + 4, w * 0.6, -50, '#dedec6', 1);
  });
}
function secondBody() {
  line(0, -195, 0, 30, '#81837b', 3);
  box(-6.5, -169, 13, 16, 1, '#adbd76', '#666a5f', 3);
}

/** Shadows are offset down and to the right at every angle, so they turn about a shifted pivot. */
const HAND_SHADOW: [number, number] = [2.4, 4];
const SECOND_SHADOW: [number, number] = [1, 1.4];
const shifted = ([x, y]: [number, number]): [number, number] => [240 + x * K, 240 + y * K];
const zoomed = (fn: () => void) => () => zoom(K, fn);

export const art: FaceArt['art'] = {
  plate: zoomed(() => plate('none')),
  // The parts of the dial that differ between layouts, cut from a full dial so they line up.
  autoLabel: { crop: [162, 297, 156, 26], draw: zoomed(() => plate('label')) },
  readout: { crop: [135, 287, 210, 52], draw: zoomed(() => plate('readout')) },
  hourShadow: {
    pivot: shifted(HAND_SHADOW),
    draw: zoomed(() => shadowOnly('#040300e3', 4, ...HAND_SHADOW, () => axis(0, () => handBody(HOUR)))),
  },
  hourHand: { pivot: [240, 240], draw: zoomed(() => hand(HOUR)) },
  minuteShadow: {
    pivot: shifted(HAND_SHADOW),
    draw: zoomed(() => shadowOnly('#040300e3', 4, ...HAND_SHADOW, () => axis(0, () => handBody(MINUTE)))),
  },
  minuteHand: { pivot: [240, 240], draw: zoomed(() => hand(MINUTE)) },
  secondShadow: {
    pivot: shifted(SECOND_SHADOW),
    draw: zoomed(() => shadowOnly('#040608a2', 1.8, ...SECOND_SHADOW, () => axis(0, secondBody))),
  },
  secondHand: { pivot: [240, 240], draw: zoomed(() => axis(0, secondBody)) },
  cap: zoomed(() => {
    dial(11, steel(240, 240), '#242321', 1);
    dial(5, '#161818', '#81817b', 1.4);
    dial(3, '#76574c');
  }),
  // Scratches on the glass.
  glass: zoomed(() => {
    dial(204, null);
    c.clip();
    patina(912, 0.125);
  }),
  ambientMarks: zoomed(() => {
    for (let i = 0; i < 12; i++) axis(i * 30, () => poly([-5, -196, 5, -196, 0, -186], '#899d69'));
    for (const [a, b, , color] of sectors) arc(240, 240, 179, a + 0.5, b - 0.5, color, 4);
    timerTicks(true);
    axis(-6, () => line(0, -185, 0, -157, '#aa4b35', 2.8));
  }),
  ambientHour: { pivot: [240, 240], draw: zoomed(() => axis(0, () => box(-6, -HOUR.r, 12, HOUR.r - 7, 1, '#8fbd83'))) },
  ambientMinute: {
    pivot: [240, 240],
    draw: zoomed(() => axis(0, () => box(-3, -MINUTE.r, 6, MINUTE.r - 7, 1, '#779c6e', '#000', 1))),
  },
  ambientCap: zoomed(() => dial(5, '#8fbd83')),
};

export const fonts: FaceArt['fonts'] = {};
