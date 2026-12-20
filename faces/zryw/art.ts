import { arc, at, box, c, curves, disc, grad, line, type Paint, poly, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { clock, colon, heartbeat, white } from '../shared/sport13.ts';

const lime = '#dbff00';
const ink = '#070f00';

// Per ankle, a full contact, push, flight and recovery cycle. At contact
// the planted foot moves back while the hip continues to move forward.
const stride = [
  [15, 25, -0.15],
  [19, 34, 0.02],
  [12, 42, 0],
  [0, 42, 0.03],
  [-14, 41, 0.25],
  [-31, 31, 0.85],
  [-39, 13, 1.35],
  [-33, 3, 1.5],
  [-18, 8, 1.28],
  [-1, 18, 0.5],
];

function runner(frame: number) {
  const phase = frame / 20;
  const shadow = '#89b900';
  function leg(offset: number, color: string) {
    const t = ((phase + offset) % 1) * stride.length;
    const i = Math.floor(t);
    const from = stride[i] as number[];
    const to = stride[(i + 1) % stride.length] as number[];
    const blend = (j: number) => (from[j] as number) * (1 - t + i) + (to[j] as number) * (t - i);
    const x = blend(0),
      y = blend(1);
    // Two equal segments with a forward bending knee.
    const d = Math.hypot(x, y);
    const h = Math.sqrt(Math.max(0, 22.5 ** 2 - d ** 2 / 4));
    const kx = x / 2 + (h * y) / d,
      ky = y / 2 - (h * x) / d;
    line(0, 0, kx, ky, color, 9);
    line(kx, ky, x, y, color, 5);
    line(kx, ky, kx * 0.65 + x * 0.35, ky * 0.65 + y * 0.35, color, 7);
    at(x, y, (blend(2) * 360) / TAU, () => {
      curves('M-3 -2Q1 -4 5 0L11 2L10 4H-3Z', null, 0, color);
    });
  }
  function arm(offset: number, color: Paint) {
    const angle = Math.cos((phase + offset) * TAU);
    const a = angle * 1.1 - 0.27;
    const elbowX = 8 + Math.sin(a) * 16;
    const elbowY = -25 + Math.cos(a) * 16;
    const handX = elbowX + Math.cos(angle * 1.02) * 16;
    const handY = elbowY - Math.sin(angle * 1.02) * 16;
    line(9, -25, elbowX, elbowY, color, 6.8);
    line(elbowX, elbowY, handX, handY, color, 4.6);
    disc(handX, handY, 3.3, color);
  }

  for (let i = 0; i < 3; i++) {
    const length = [53, 38, 78][i] as number;
    const x = 216 - 14 * Math.sin(TAU * phase + i * 1.6);
    const y = 76 + i * 11;
    poly([x - length, y, x - 13, y - 1.6, x, y, x - 13, y + 1.6], grad(x - length, y, x, y, '#b3ff0000', lime, ink));
  }
  at(249, 87 + 3 * Math.sin(TAU * phase * 2 - 0.92), 0, () => {
    c.lineCap = c.lineJoin = 'round';
    leg(0.5, shadow);
    arm(0, shadow);
    curves('M-6 2C-6-4 0-9 0-19Q-1-30 9-30L14-36L20-32L17-27Q20-22 11-13L6-3L6 4Z', null, 0, lime);
    curves('M12-38Q14-47 23-45Q29-43 27-37L29-34L26-33L25-29L20-30Z', null, 0, lime);
    curves('M14-39Q16-44 24-43L27-40L20-41L19-34Z', null, 0, ink);
    curves('M1-9L5-21L11-20L5-13L6-9Z', null, 0, '#527200');
    leg(0, lime);
    arm(0.5, lime);
    curves('M6-28Q9-31 13-27M-6-4L6-3', ink, 1.5);
  });
}

function rim(level: number) {
  const paint = grad(42, 0, 450, 0, lime, '#a4ef00');
  for (let i = 0; i < 44; i++) {
    const a = 180 + (i * 360) / 44;
    arc(240, 240, 221, a + 0.31, a + 360 / 44 - 0.31, i < level * 2 ? paint : '#242725', 15);
  }
  for (const x of [19, 461]) line(x - 13, 240, x + 13, 240, '#000', 13);
  for (const x of [19, 461]) line(x - 11, 240, x + 11, 240, white, 4);
}

function dial() {
  colon(242, 20, 20, 0.14);
  line(223, 308, 223, 352, white, 2);
  at(266, 328, 9, () => {
    line(-16, -15, -16, 16, white, 2.4);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = white;
      for (let j = 0; j < 3; j++) {
        if ((i + j) % 2 === 0) c.fillRect(-15 + 6 * i, -15 + 7 * j + 2 * Math.sin(i * 1.6), 6, 7);
      }
    }
  });
  box(171, 369, 138, 46, 16, lime);
}

function ambient() {
  colon(242, 20, 17, 0.14, true);
  for (const x of [0, 180]) {
    for (let i = -3; i <= 3; i++) arc(240, 240, 206, x + i * 7 - 3, x + i * 7 + 3, lime, 2);
  }
}

export const art = {
  etch: etching(
    [
      '#859b32',
      'M272 93 A9 9 0 1 1 290 93 A9 9 0 1 1 272 93 M200 110 L234 95 L267 105 L281 123 L307 109 M264 106 L235 130 L264 144 L247 165 M236 130 L206 153 L172 149',
      4,
    ],
    ['#646d43', 'M176 122 H225 M160 132 H194'],
  ),
  dial,
  ambient,
  rim: { frames: 23, draw: rim },
  runner: { frames: 20, draw: runner },
  heart: heartbeat(105, 330, 34, lime),
};
export const fonts = clock({ width: 78, height: 102, slant: 0.14 });
