import type { FaceArt } from '@watchface/render';
import { arc, c, disc, radial, TAU } from '@watchface/render/paint';
import { ambientDigits } from '../shared/ambient.ts';
import { figures } from '../shared/warsztat-type.ts';

const lemon = '#fff900';
export const art: FaceArt['art'] = {
  calendar() {
    disc(418, 247, 39, lemon);
  },
  // One dot keeps time on the edge. The date gives a second, slower pulse.
  dot: {
    pivot: [240, 240],
    draw() {
      disc(240, 10, 9, '#000');
      disc(240, 10, 7.4, lemon);
    },
  },
  ripple: {
    frames: 24,
    draw(frame) {
      const t = frame / 24;
      c.globalAlpha = Math.sin(t * Math.PI) ** 2;
      arc(418, 247, 42 + 7 * t, 0, 360, lemon, 2.4 * (1 - t) + 0.7);
      disc(418, 247, 47, radial(418, 247, 47, '#ffffff00', [0.6, '#ffffff00'], [0.82, '#ffffff88'], '#ffff0000'));
    },
  },
  orbit: {
    frames: 33,
    draw(frame) {
      const t = frame / 32;
      c.globalAlpha = Math.sin(Math.PI * t) ** 2;
      for (let i = 0; i < 5; i++) {
        const a = TAU * (t - 0.032 * i);
        disc(418 + 48 * Math.cos(a), 247 + 48 * Math.sin(a), 6 - i, lemon);
      }
    },
  },
  dim() {
    disc(398, 240, 27, '#c5bf31');
  },
};
export const fonts: FaceArt['fonts'] = {
  white: figures(160, 180, '#fff'),
  dim: ambientDigits('soft', 107, 126, '#c6c8c9', 0, 9.5),
};
