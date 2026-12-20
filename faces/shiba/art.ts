import { at, box, c, curves, disc, grad, line, TAU } from '@watchface/render/paint';
import { cycle, figures, glow, painting } from '../shared/illustration.ts';
import { affection, blink } from '../shared/pets.ts';

export const art = {
  portrait: await painting('shiba'),
  blink: blink(
    [
      [282, 211, 12, 10, -16],
      [376, 201, 15, 10, 9],
    ],
    '#b56521',
    '#813918',
  ),
  // Draw a new tongue contour for every pant. Anchor its root behind the lips.
  pant: cycle(28, (t) => {
    const phase = t * TAU;
    const dy = 6 - 5 * Math.cos(2 * phase) + Math.sin(phase);
    if (dy < 1.2) return;
    at(324, 290, -6, () => {
      const tip = 22 + dy;
      c.globalAlpha = Math.min(1, (dy - 1) / 4);
      c.beginPath();
      c.moveTo(-28, -3);
      c.bezierCurveTo(-21, -14, -13, -16, 0, -13);
      c.bezierCurveTo(17, -15, 29, -10, 28, -1);
      c.bezierCurveTo(26, tip - 3, 14, tip, 0, tip);
      c.bezierCurveTo(-20, tip, -27, tip - 9, -28, -3);
      c.fillStyle = grad(0, -16, 0, tip, '#580f1b', '#d83958', '#ff8290');
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = '#742632';
      c.stroke();
      c.beginPath();
      c.moveTo(1, -11);
      c.quadraticCurveTo(-3, 4, 0, tip - 6);
      c.strokeStyle = '#b729464e';
      c.stroke();
      curves('M-22 8 Q-21 17 -16 18', '#ffd8cf92', 1.6);
    });
  }),
  sun: cycle(20, (t) => {
    at(250, 81, 45 * t, () => {
      const yellow = '#ffcc19';
      glow(0, 0, 28, '#ffb20e30');
      disc(0, 0, 13, yellow);
      c.lineCap = 'round';
      for (let j = 0; j < 8; j++) {
        c.rotate(TAU / 8);
        line(18, 0, 24, 0, yellow, 4);
      }
    });
  }),
  // A cloud replaces the sun on overcast days.
  cloud() {
    disc(250, 80, 13, '#fff8df');
    disc(240, 84, 8, '#fff8df');
    disc(261, 84, 9, '#fff8df');
    box(240, 83, 21, 10, 4, '#fff8df');
  },
  love: affection(331, 190, 70),
};
export const fonts = { time: figures(81, 125, '#fff8e6'), dim: figures(81, 125, '#bbb2a4', 'outline') };
