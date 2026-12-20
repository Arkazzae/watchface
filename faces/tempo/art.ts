import { at, c, curves, grad, line, poly } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { clock, colon, footprints, heartbeat, ice, white } from '../shared/sport13.ts';

const red = '#ff181a';
const slope = 0.276;
const beat = 'M278 124H294L299 117L307 132L318 100L324 144L332 118L339 130L344 124H361';

function dial() {
  colon(229, 24, 24, slope);
  c.lineCap = c.lineJoin = 'round';
  curves(beat, red, 3);
  footprints(122, 342, 46, white);
  at(302, 339, 0, () => {
    c.transform(1, 0, -0.25, 1, 0, 0);
    line(0, -16, 0, 18, red, 4);
  });
  at(338, 405, 0, () => {
    c.transform(1, 0, -0.52, 1, 0, 0);
    c.fillStyle = white;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) c.fillRect(i * 14 - 28, j * 10 - 15, 14, 10);
  });
  for (let i = 0; i < 4; i++) {
    const x = 180 + i * 28;
    const dx = 145 - i * 28;
    poly([x, 391, x + 23, 391, x + 23 - dx, 484, x - dx, 484], ['#480205', '#9c0007', '#d30b0c', red][i]);
  }
}

// The oblique blocks form an arc. Shorten both ends and send a hot spot
// from deep red to orange, in the same direction as the rising trace.
function crown(frame: number) {
  const progress = frame / 39;
  const radians = Math.PI / 180;
  const point = (angle: number, r: number) => [
    240 + r * Math.sin(angle * radians),
    240 - r * Math.cos(angle * radians),
  ];
  const base = grad(42, 0, 456, 0, '#920008', red, [0.59, '#ff2209'], '#ffb400');
  for (let i = 0; i < 25; i++) {
    const a = -61 + 5.25 * i;
    const depth = 44 * Math.min(1, (i + 2) / 7, (26 - i) / 9);
    const shift = -0.115 * depth;
    const block = [
      ...point(a, 228),
      ...point(a + 3.45, 228),
      ...point(a + 3.45 + shift, 228 - depth),
      ...point(a + shift, 228 - depth),
    ];
    poly(block, base);
    const f = Math.max(0, 1 - Math.abs(i - progress * 33 + 4) / 4);
    if (f > 0) {
      c.globalAlpha = f * 0.85;
      poly(block, white);
      c.globalAlpha = 1;
    }
  }
}

function ambient() {
  colon(229, 24, 20, slope, true);
  curves(beat, red, 2);
  line(136, 124, 245, 124, ice, 2);
  for (let x = 208; x <= 272; x += 16) poly([x, 330, x + 6, 330, x - 10, 352, x - 16, 352], red);
}

export const art = {
  etch: etching(['#913232', 'M151 99 H185 M196 99 H263 M116 111 H144 M155 111 H254', 2.4]),
  dial,
  crown: { frames: 40, draw: crown },
  heart: heartbeat(159, 124, 41, red),
  ambient,
};
export const fonts = clock({ width: 84, height: 124, slant: slope, cut: 'speed' }, red);
