import { c, grad, line, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { clock, footprints, heartbeat, white } from '../shared/sport13.ts';

const tracks = [
  { x: 30, end: 273, color: '#ff6504', dark: '#ff8400' },
  { x: 76, end: 228, color: '#ffcc00', dark: '#ff9f00' },
  { x: 122, end: 185, color: '#ff5255', dark: '#ff343a' },
];

function lanes(phase?: number, dim = false) {
  c.lineCap = 'round';
  tracks.forEach(({ x, end, color, dark }, i) => {
    c.beginPath();
    c.moveTo(x, 470);
    c.lineTo(x, 237);
    const radius = 228 - x;
    const turn = TAU / 4 + Math.asin((end - 228) / radius);
    c.arc(228, 237, radius, Math.PI, Math.PI + turn);
    if (phase === undefined) {
      c.strokeStyle = grad(0, 0, 0, 450, color, dark);
      c.lineWidth = dim ? 3 : 37;
    } else {
      // The runners chase up the homestretch one after another.
      const distance = 233 + radius * turn;
      const t = phase * 1.35 - i * 0.165;
      c.globalAlpha = Math.max(0, Math.min(1, 6 * t, 6 * (1 - t)));
      c.strokeStyle = '#fffbde';
      c.lineWidth = 8;
      c.setLineDash([35, 900]);
      c.lineDashOffset = -t * (distance - 30);
    }
    c.stroke();
  });
}

function dial() {
  lanes();
  footprints(166, 408, 32, white);
}

function ambient() {
  lanes(undefined, true);
  line(168, 406, 323, 406, '#ff7b05', 2);
}

export const art = {
  etch: etching(
    ['#a2a3a2', 'M31 297 H76 M76 277 H122 M122 256 H159', 3],
    ['#ac6328', 'M53 268 L53 246 M45 252 L53 243 L61 252', 2.7],
  ),
  dial,
  ambient,
  relay: { frames: 48, draw: (frame: number) => lanes(frame / 47) },
  heart: heartbeat(306, 408, 32, '#ff3748'),
};
export const fonts = clock({ width: 86, height: 110, slant: 0.26, cut: 'speed' }, '#ff7200');
