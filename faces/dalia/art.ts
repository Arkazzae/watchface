import type { ArtEntry } from '@watchface/render';
import { axis, box, c, clearShadow, curves, disc, line, shine, TAU } from '@watchface/render/paint';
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
  dimHour: hand(() => box(232, 118, 16, 130, 8, '#e0b0bc')),
  dimMinute: hand(() => box(236, 48, 8, 196, 4, '#e5c4cb')),
  dimMarks() {
    for (let i = 0; i < 12; i++)
      axis(i * 30, () => {
        if (i % 3) disc(0, -213, 3.8, '#895368');
        else curves('M0 -226 Q-14 -213 0 -200 Q14 -213 0 -226Z', null, 0, '#d67090');
      });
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
