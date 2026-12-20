import type { ArtEntry } from '@watchface/render';
import { axis, box, c, clearShadow, disc, line, shine, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { cycle, glow, painting, star } from '../shared/illustration.ts';

const hand = (draw: () => void): ArtEntry => ({ pivot: [240, 240], draw });
function ivory(length: number, width: number) {
  return hand(() => {
    shine('#200517ba', 6, 1, 6);
    box(240 - width / 2, 240 - length, width, length + width / 2, width / 2, '#fffaf8');
    clearShadow();
  });
}
function dew(angle: number, phase: number) {
  return cycle(24, (t) => {
    const f = (t + phase) % 1;
    const r = 15 + 166 * f;
    axis(angle + 17 * Math.sin(f * Math.PI), () => {
      c.globalAlpha = 0.78 * Math.sin(f * Math.PI);
      const y = -r;
      glow(0, y, 33, '#ffb4c9d5');
      star(0, y, 6, '#ffe9ed');
      for (let j = 1; j <= 4; j++) disc(-j * 2, y + 7 * j, 2.4 - 0.49 * j, '#ffddde');
    });
  });
}
export const art = {
  etch: etching(
    [
      '#87465f',
      'M240 184 C185 112 240 102 240 56 C240 102 295 112 240 184 Z M240 296 C185 368 240 378 240 424 C240 378 295 368 240 296 Z M184 240 C112 185 102 240 56 240 C102 240 112 295 184 240 Z M296 240 C368 185 378 240 424 240 C378 240 368 295 296 240 Z',
    ],
    ['#604051', 'M240 112 V164 M240 316 V368 M112 240 H164 M316 240 H368'],
  ),
  petals: await painting('dalia'),
  first: dew(13, 0),
  second: dew(144, 0.35),
  third: dew(250, 0.7),
  marks() {
    for (let i = 0; i < 12; i++) axis(i * 30, () => disc(0, -225, i % 3 === 0 ? 5 : 3.3, '#fff9f9'));
  },
  hours: ivory(122, 26),
  minutes: ivory(192, 15),
  sweep: hand(() => {
    line(240, 38, 240, 278, '#ffa0bc', 3);
    disc(240, 38, 7, '#fff9f9');
  }),
  centre() {
    disc(240, 240, 15, '#fffaf8', '#8f193d', 2);
  },
  dimHour: hand(() => box(235, 118, 10, 128, 5, '#cfa4ac')),
  dimMinute: hand(() => box(237, 48, 6, 196, 3, '#b88895')),
  dimMarks() {
    for (let i = 0; i < 4; i++) axis(i * 90, () => disc(0, -223, 3, '#99637a'));
  },
  pollen: cycle(28, (t) => {
    c.globalAlpha = Math.sin(t * Math.PI);
    for (let j = 0; j < 20; j++)
      axis(j * 18 + 15 * Math.sin(t * TAU), () => {
        const y = -(130 + (j % 5) * 19) * Math.sqrt(t);
        star(0, y, 6 - t * 5, '#ffdeae');
      });
  }),
};

export const fonts = {};
