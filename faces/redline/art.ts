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

/** The dial without the data. `slot` is what sits in the middle below the centre. */
function plate(slot: Slot) {
  dial(240, '#000');
  grit(0.022, 480, 'lighter');
  for (let i = 0; i < 110; i++) dial(201 - i * 1.78, null, i % 3 ? '#9287650b' : '#0000001f', 0.55);
  const edge = [-7, 20, 47, 75];
  for (let i = 0; i < 3; i++) {
    arc(240, 240, 155, edge[i] as number, edge[i + 1] as number, ['#993025', '#a78534', '#467632'][i] as string, 85);
  }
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
  // A fixed red pointer at the start of the coloured scale, then the centre cap.
  marker: zoomed(() => {
    axis(-4, () => {
      shine('#080502d6', 2, 1.4, 2);
      line(0, -192, 0, 45, '#a8432c', 3.3);
      poly([-3, -185, 0, -200, 3, -185, 2, -65, -2, -65], '#d85140', '#56241b', 0.85);
      clearShadow();
      line(1, -186, 1, -66, '#ffb0a0', 0.7);
    });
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
  }),
  ambientHour: { pivot: [240, 240], draw: zoomed(() => axis(0, () => box(-5, -117, 10, 110, 1, '#8fbd83'))) },
  ambientMinute: { pivot: [240, 240], draw: zoomed(() => axis(0, () => box(-3.5, -177, 7, 170, 1, '#8fbd83'))) },
  ambientCap: zoomed(() => dial(5, '#8fbd83')),
};

export const fonts: FaceArt['fonts'] = {};
