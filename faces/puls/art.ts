import { arc, at, c, curves, disc, grad, line, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { battery, clock, footprints, heartbeat, ice, white } from '../shared/sport13.ts';

const red = '#ff3b22';

function colon(dim: boolean) {
  for (const y of [187, 245]) disc(240, y, dim ? 12 : 15, dim ? null : white, dim ? ice : null, 2);
}

// The two lights run in counterpoint, reflecting off the long arcs.
function ribbon(frame: number) {
  const phase = (frame / 48) * TAU;
  const x = 240 + 124 * Math.sin(phase);
  const ink = grad(50, 0, 430, 0, '#1c0300', [0.23, '#d72f17'], red, [0.77, '#d72f17'], '#1c0300');
  const bloom = grad(x - 86, 0, x + 86, 0, '#ff401200', '#ffb591', '#ff401200');
  arc(240, 240, 220, -50, 50, ink, 10);
  arc(240, 240, 220, -50, 50, bloom, 10);
  disc(x, 240 - Math.sqrt(220 ** 2 - (x - 240) ** 2), 9, white, '#070001', 3);
}

function dial() {
  colon(false);
  for (const x of [180, 300]) line(x, 300, x, 385, white, 2);
  footprints(118, 326, 38, white);
}

function cloud() {
  curves('M-16 12C-29 12-29-4-17-4C-14-19 6-20 9-7C25-8 26 12 13 12Z', white, 3, '#000');
}

function weather(mode: number) {
  at(361, 327, 0, () => {
    c.lineCap = 'round';
    if (mode === 0) {
      curves('M-15 0H15M-11 -7H11M-11 7H11', ice, 3);
      return;
    }
    if (mode === 1 || mode === 2) {
      at(mode === 1 ? 0 : 8, mode === 1 ? 0 : -7, 0, () => {
        disc(0, 0, 10, null, white, 3);
        for (let i = 0; i < 8; i++) {
          line(0, -16, 0, -21, white, 3);
          c.rotate(TAU / 8);
        }
      });
      if (mode === 2)
        at(-4, 7, 0, () => {
          c.scale(0.79, 0.79);
          cloud();
        });
    } else if (mode === 3) cloud();
    else if (mode === 4) {
      at(0, -5, 0, cloud);
      for (const x of [-10, 0, 10]) line(x, 13, x - 3, 19, white, 3);
    } else curves('M5-20A20 20 0 1 0 17 10A17 17 0 0 1 5-20Z', white, 3);
  });
}

function ambient() {
  colon(true);
  for (const a of [0, 180]) {
    arc(240, 240, 195, a - 27, a + 27, '#c23120', 2);
    disc(240, a === 0 ? 45 : 435, 5, white);
  }
}

export const art = {
  etch: etching(['#964336', 'M139 344 H189 L201 334 L215 350 L228 306 L247 371 L261 331 L272 348 L283 340 H341', 2.5]),
  dial,
  rise: { frames: 48, draw: ribbon },
  fall: {
    frames: 48,
    draw: (frame: number) =>
      at(240, 240, 180, () => {
        c.translate(-240, -240);
        ribbon(frame);
      }),
  },
  heart: heartbeat(198, 95, 52, red, true),
  charge: battery(240, 327, 58, white),
  weather: { frames: 6, draw: weather },
  ambient,
};
export const fonts = clock({ width: 86, height: 124, cut: 'round' });
