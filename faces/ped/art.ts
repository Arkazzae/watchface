import { at, c, grad, line, poly, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { clock, heartbeat } from '../shared/sport13.ts';

const lime = '#cdff00';

// Two mirrored groups share an angle with the italic numerals. Keep the
// space swept by the four glyphs clear even at 22:28.
function streaks(frame: number, dim = false) {
  at(0, 255, -21, () => {
    const t = (TAU * frame) / 36;
    const phase = frame / 36;
    const fronts = [102 + 13 * Math.cos(t), 81 + 12 * Math.sin(t), 68 + 17 * Math.cos(t - 0.7)];
    const tails = [-20, -24, -20];
    for (let i = 0; i < 3; i++) {
      const end = fronts[i] as number;
      const start = tails[i] as number;
      const y = (i - 1) * 32;
      const h = dim ? 1.5 : i === 1 ? 10 : 2.5;
      const spot = (1 - phase) * 180 - 45;
      const color = dim ? '#8fba0d' : grad(spot - 40, 0, spot + 40, 0, lime, '#ffffb9', lime);
      poly([start, y - h, end + 6, y - h, end - 5, y + h, start, y + h], color);
    }
  });
}

function ambient() {
  streaks(0, true);
  at(240, 240, 180, () => {
    c.translate(-240, -240);
    streaks(0, true);
  });
  line(196, 66, 284, 66, '#8fba0d', 2);
  line(196, 422, 284, 422, '#8fba0d', 2);
}

export const art = {
  etch: etching(['#91a538', 'M258 39 L270 50 L252 59 M230 39 L242 50 L224 59 M202 39 L214 50 L196 59', 3.3]),
  ambient,
  left: { frames: 36, draw: streaks },
  right: {
    frames: 36,
    draw: (frame: number) =>
      at(240, 240, 180, () => {
        c.translate(-240, -240);
        streaks((frame + 16) % 36);
      }),
  },
  heart: heartbeat(198, 421, 32),
};
export const fonts = clock({ width: 122, height: 144, slant: 0.36, cut: 'speed' }, lime);
