import { arc, at, c, curves, disc, grad, line, poly, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { battery, chase, clock, colon, footprints, heartbeat, ice, white } from '../shared/sport13.ts';

const blue = '#0b83ff';
const warm = '#ff7923';

function dial() {
  colon(232, 21, 16);
  for (let i = 0; i < 60; i++) {
    const major = i % 15 === 0;
    at(240, 240, i * 6, () => {
      line(
        0,
        -232,
        0,
        major ? -212 : -222,
        major ? blue : i % 5 === 0 ? white : '#52565a',
        major ? 6 : i % 5 === 0 ? 2.4 : 2,
      );
    });
  }
  for (const x of [165, 315]) disc(x, 373, 53, null, '#3b3e40', 3);
  footprints(315, 352, 30, blue);

  at(85, 114, 0, () => {
    curves('M-5 5A10 10 0 1 0 5 5V-12A5 5 0 1 0 -5 -12Z', blue, 3);
    line(0, -8, 0, 12, blue, 3);
    disc(0, 12, 4, blue);
  });
  at(395, 114, 0, () => {
    curves('M0-15C-1-8-11-3-11 5A11 11 0 0 0 11 5C11-3 1-8 0-15Z', white, 2.7);
    curves('M-6 4Q-7 10 0 11', white, 2.3);
  });
  for (const x of [0, 480]) {
    at(x, 297, 0, () => {
      c.scale(x === 480 ? -1 : 1, 1);
      line(67, 0, 131, 0, blue, 2.5);
      poly([138, -7, 150, 0, 138, 7], blue);
    });
  }
  for (let i = 0; i < 12; i++) {
    const a = -57 + 9.5 * i;
    arc(240, 240, 133, a, a + 9, grad(104, 0, 358, 0, '#31caff', blue, '#1734ff'), 21);
  }
}

// A glint runs across the same arc as the daily step pointer.
function sweep(frame: number) {
  const t = frame / 41;
  const x = 65 + 360 * t;
  const beam = chase(x - 47, 92, x + 47, 92, t, '#c7e9ff');
  for (let i = 0; i < 12; i++) {
    const a = -57 + 9.5 * i;
    arc(240, 240, 133, a, a + 9, beam, 21);
  }
}

function rings(frame: number) {
  const a = (frame / 42) * 360;
  for (let i = 0; i < 2; i++) {
    const x = 165 + 150 * i;
    const start = i === 0 ? a : 180 - a;
    const ink = i === 0 ? warm : blue;
    for (let j = 0; j < 12; j++) {
      c.globalAlpha = (j + 1) / 12;
      const from = start + (i === 0 ? j : 11 - j) * 7;
      arc(x, 373, 53, from, from + 7.25, ink, 3.8);
    }
    const angle = ((start + (i === 0 ? 84 : 0)) * TAU) / 360;
    disc(x + 53 * Math.sin(angle), 373 - 53 * Math.cos(angle), 3, ink);
  }
}

function ambient() {
  colon(232, 21, 14, 0, true);
  for (const k of [0, 180]) {
    arc(240, 240, 174, k - 43, k + 43, blue, 2);
    at(240, 240, k, () => {
      line(0, -168, 0, -180, ice, 3);
    });
  }
}

export const art = {
  etch: etching([
    '#376da9',
    'M240 300 V323 L220 346 M240 323 L260 346 M226 327 Q203 300 193 354 Q188 379 210 369 L229 360 V340 M254 327 Q277 300 287 354 Q292 379 270 369 L251 360 V340',
    2.8,
  ]),
  dial,
  ambient,
  rings: { frames: 42, draw: rings },
  shine: { frames: 42, draw: sweep },
  battery: battery(201, 80, 38, white),
  heart: heartbeat(165, 353, 32, warm),
  pointer: {
    pivot: [240, 240] as [number, number],
    draw() {
      line(240, 91, 240, 123, white, 6);
    },
  },
};
export const fonts = clock({ width: 75, height: 82, cut: 'slim' });
