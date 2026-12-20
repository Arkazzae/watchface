import { at, box, c, curves, disc, line, poly } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { clock, colon, heartbeat, ice, stopwatch, white } from '../shared/sport13.ts';

const lime = '#daff04';

function dial() {
  colon(243, 23, 23);
  for (let i = 0; i < 31; i++) {
    at(240, 240, -61 + (122 * i) / 30, () => {
      line(0, -217, 0, -197, lime, 5.8);
      line(0, -181, 0, -169, '#657214', 4.4);
    });
  }
  stopwatch(184, 138, 52, lime);
  box(77, 337, 204, 54, 23, lime);
  at(118, 363, -8, () => {
    curves(
      'M-25 7L-14-15Q-11-3-1-12L4-14L9-8L5-4L8-2L13-5L18 0Q25 1 25 7ZM-24 10H24L19 15H-2L-10 12L-14 15H-25Z',
      null,
      0,
      '#000',
    );
  });
}

// A travelling flash moves under the real seconds cursor. The inner
// segments fill independently, from the daily step target.
function ripple(frame: number) {
  for (let i = 0; i < 31; i++) {
    const level = Math.max(0, 1 - Math.abs(4 + i - frame) / 4);
    if (!level) continue;
    at(240, 240, -61 + (122 * i) / 30, () => {
      c.globalAlpha = level;
      line(0, -222, 0, -192, white, 6);
    });
  }
}

function inner(count: number) {
  for (let i = 0; i < count; i++) {
    at(240, 240, -61 + (122 * i) / 30, () => {
      line(0, -181, 0, -169, lime, 4.4);
    });
  }
}

function stripes(frame: number) {
  for (let i = 0; i < 3; i++) {
    const x = 206 + 28 * i;
    const age = Math.abs(frame - 6 * i - 8) / 7;
    const gap = Math.max(0, 1 - age);
    const y = 419 - 8 * gap;
    poly([x, y, x + 16, y, x - 1, y + 22, x - 17, y + 22], gap > 0.68 ? white : lime);
  }
}

function ambient() {
  colon(243, 23, 20, 0, true);
  for (let i = -6; i <= 6; i++) {
    at(240, 240, 8 * i, () => {
      line(0, -179, 0, -167, i % 3 === 0 ? lime : ice, 3);
    });
  }
  line(206, 366, 274, 366, lime, 3);
}

export const art = {
  etch: etching(['#96aa46', 'M193 333 L203 339 L193 345 M287 333 L277 339 L287 345 M214 339 H266 M240 328 V350', 2.6]),
  dial,
  ambient,
  seconds: {
    pivot: [240, 240] as [number, number],
    draw() {
      disc(240, 33, 10, white, '#070a01', 3.5);
    },
  },
  flags: { frames: 29, draw: stripes },
  shimmer: { frames: 39, draw: ripple },
  stepRing: { frames: 32, draw: inner },
  heart: heartbeat(316, 362, 34),
};
export const fonts = clock({ width: 84, height: 125 });
