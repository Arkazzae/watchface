// Pulsar: a pilot's dial in cream and navy with two sub-dials and the stripe colours.

import type { FaceArt } from '@watchface/render';
import {
  arc,
  at,
  axis,
  box,
  compassStar,
  dial,
  disc,
  ff,
  grit,
  label,
  line,
  poly,
  radial,
  shadowOnly,
  steel,
  tech,
} from '@watchface/render/paint';

const ivory = '#f3f1e5';
const navy = '#152b3e';
const tomato = '#de452e';

const pad = (n: number) => String(n).padStart(2, '0');

// Two tapered wing bars around the existing compass rose, like a pilot's badge.
function wings(ambient: boolean) {
  const ink = ambient ? '#698291' : navy;
  const r = ambient ? 17 : 23;
  compassStar(240, 104, r, ink);
  for (const s of [-1, 1]) {
    const x = 240 + s * (r + 6);
    poly([x, 101, x + s * 29, 98, x + s * 24, 103, x, 105], ink);
    poly([x, 108, x + s * 18, 106, x + s * 13, 110, x, 111], ink);
  }
  disc(240, 104, 3.8, ambient ? '#ae6248' : tomato);
}

/** The dial without data; the cream runs to the edge of the screen. */
function plate() {
  dial(240, '#eee9d9');
  dial(207, null, '#33404b', 1.3);
  dial(201, null, '#33404b', 0.7);
  for (let i = 0; i < 120; i++) {
    axis(i * 3, () => {
      const a = i % 10 === 0;
      const b = i % 2 === 0;
      line(0, -229, 0, a ? -208 : b ? -217 : -223, navy, a ? 4 : b ? 1.7 : 1.05);
      if (a) {
        if (i === 0) poly([-12, -196, 12, -196, 0, -176], tomato);
        else {
          box(-4, -196, 8, 19, 0.3, navy);
          box(-1.5, -194, 3, 11, 0.2, '#efe8d6');
        }
      }
    });
  }
  for (let i = 0; i < 12; i++) {
    if (i % 3 === 0) continue;
    const r = 154;
    label(
      pad(i * 5),
      240 + Math.sin((i * Math.PI) / 6) * r,
      240 - Math.cos((i * Math.PI) / 6) * r,
      20,
      navy,
      700,
      tech,
      1,
    );
  }
  for (let i = 0; i < 4; i++) box(217 + i * 11.5, 267, 11.65, 143, 0, ['#335d78', '#eda73a', '#ed6d2c', '#bb4131'][i]);
  wings(false);
  label('CONSTELLATION', 240, 149, 15, navy, 700, ff, 2.1);
  line(195, 165, 285, 165, navy, 1.3);
  arc(240, 240, 224, 29, 79, tomato, 5);
  for (let i = 0; i < 4; i++) {
    arc(240, 240, 236, 191 + i * 8, 199 + i * 8, [tomato, '#ee7932', '#f5b84c', '#5189aa'][i] as string, 6);
  }
  grit(0.14);
  // The date window; its text is a layer of its own.
  box(183, 312, 114, 42, 3, navy, '#ede8da', 3);
}

/** A sub-dial without its value and without the progress arc, which are layers of their own. */
function subDial(x: number, y: number, subtitle: string) {
  at(x, y, 0, () => {
    disc(0, 1.2, 53, '#fffefa');
    disc(0, 0, 52, '#172a39', '#6f7978', 1.3);
    disc(0, 1, 49, radial(0, 7, 56, '#243f56', '#12293d', '#091423'));
    for (let i = 1; i < 25; i++) disc(0, 0, i * 1.96, null, '#c2d7ee1b', 0.5);
    for (let i = 0; i < 31; i++)
      at(0, 0, -120 + i * 8, () => line(0, -45, 0, i % 5 ? -41 : -37, '#e4e6d9', i % 5 ? 1 : 2.1));
    label(subtitle, 0, 20, 12, '#d7e4ea', 700, ff, 0.8, 70);
  });
}

const HOUR = { r: 117, w: 10 };
const MINUTE = { r: 177, w: 7 };
function handBody({ r, w }: typeof HOUR) {
  poly([0, -r - 11, w, -r + 6, w, 27, -w, 27, -w, -r + 6], navy, '#fcfbf2', 1.45);
}
function hand(size: typeof HOUR) {
  const { r, w } = size;
  axis(0, () => {
    handBody(size);
    // A polished spine catches the edge of the luminous inlay.
    poly([0, -r - 9, w - 1, -r + 6, w - 1, 26, 0, 26], '#385268');
    poly([0, -r + 1, w * 0.54, -r + 8, w * 0.54, -33, -w * 0.54, -33, -w * 0.54, -r + 8], ivory);
    line(0, -r + 2, 0, -34, '#c6c7bf', 0.95);
    line(-w + 1.4, -r + 7, -w + 1.4, 25, '#accaeb', 0.9);
  });
}
function secondHand() {
  const col = '#e44925';
  line(0, 59, 0, -203, col, 2.4);
  disc(0, 54, 9, navy, col, 4);
  poly([0, -208, 5, -176, -5, -176], col);
  disc(0, 0, 10, col, '#262727', 1.4);
  disc(0, 0, 5, steel(0, 0), '#3f392c', 0.7);
}

const HAND_SHADOW: [number, number] = [2, 4];
const SECOND_SHADOW: [number, number] = [1.2, 2];

export const art: FaceArt['art'] = {
  plate,
  numerals: () => {
    label('9', 111, 244, 67, navy, 700, tech);
    label('3', 369, 244, 67, navy, 700, tech);
  },
  dialsWeather: () => {
    subDial(132, 240, 'BATTERY');
    subDial(348, 240, 'TEMP.');
  },
  dialsBody: () => {
    subDial(132, 240, 'STEPS');
    subDial(348, 240, 'PULSE');
  },
  shade: () => dial(240, radial(206, 184, 277, '#ffffff00', '#ffffff00', '#65563f0a', '#43261338')),
  hourShadow: {
    pivot: [240 + HAND_SHADOW[0], 240 + HAND_SHADOW[1]],
    draw: () => shadowOnly('#040608a6', 3, ...HAND_SHADOW, () => axis(0, () => handBody(HOUR))),
  },
  hourHand: { pivot: [240, 240], draw: () => hand(HOUR) },
  minuteShadow: {
    pivot: [240 + HAND_SHADOW[0], 240 + HAND_SHADOW[1]],
    draw: () => shadowOnly('#040608a6', 3, ...HAND_SHADOW, () => axis(0, () => handBody(MINUTE))),
  },
  minuteHand: { pivot: [240, 240], draw: () => hand(MINUTE) },
  secondShadow: {
    pivot: [240 + SECOND_SHADOW[0], 240 + SECOND_SHADOW[1]],
    draw: () => shadowOnly('#0a0d1955', 2, ...SECOND_SHADOW, () => axis(0, secondHand)),
  },
  secondHand: { pivot: [240, 240], draw: () => axis(0, secondHand) },
  ambientMarks: () => {
    axis(0, () => poly([-10, -197, 10, -197, 0, -180], '#ad5139'));
    for (let i = 1; i < 12; i++) axis(i * 30, () => box(-2.2, -200, 4.4, i % 3 ? 11 : 21, 1, '#808b91'));
    wings(true);
  },
  ambientHour: { pivot: [240, 240], draw: () => axis(0, () => box(-6, -HOUR.r, 12, HOUR.r - 7, 1, '#a0afba')) },
  ambientMinute: {
    pivot: [240, 240],
    draw: () => axis(0, () => box(-3, -MINUTE.r, 6, MINUTE.r - 7, 1, '#85949e', '#000', 1)),
  },
  ambientCap: () => dial(5, '#a0afba'),
};

export const fonts: FaceArt['fonts'] = {};
