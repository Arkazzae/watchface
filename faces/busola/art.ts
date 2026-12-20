import type { FaceArt } from '@watchface/render';
import { axis, c, clearShadow, curves, disc, grad, label, line, poly, shine, tech } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { alpha, clamp, colon, feet, figures, glint, mix, type Point } from '../shared/teren.ts';

const green = '#1eff57';
const profile: Point[] = [
  [113, 372],
  [131, 363],
  [146, 351],
  [154, 353],
  [176, 336],
  [185, 331],
  [207, 345],
  [220, 349],
  [241, 331],
  [250, 334],
  [267, 318],
  [278, 321],
  [308, 299],
  [335, 314],
  [347, 326],
  [360, 322],
  [383, 341],
  [392, 346],
];

function skyline() {
  c.lineJoin = 'round';
  c.beginPath();
  for (const [x, y] of profile) c.lineTo(x, y);
}

function dial() {
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    axis(i * 6, () => line(0, -232, 0, major ? -216 : -221, major ? green : '#ffffff', major ? 7 : 4));
  }
  for (const [t, x, y] of [
    ['N', 240, 45],
    ['S', 240, 436],
    ['W', 43, 239],
    ['E', 437, 239],
  ] as const)
    label(t, x, y, 39, t === 'N' ? green : '#ffffff', 700, tech);
}

function foothills() {
  skyline();
  c.lineTo(392, 375);
  c.lineTo(113, 375);
  c.closePath();
  c.fillStyle = grad(300, 299, 304, 371, '#17ea3eaa', '#08892777', '#011a0b00');
  c.fill();
  skyline();
  c.strokeStyle = grad(114, 0, 396, 0, '#043511', green, '#94ffba', green, '#05350a');
  c.lineWidth = 2.3;
  c.stroke();
  for (const [x, y] of [
    [185, 331],
    [308, 299],
  ] as const)
    disc(x, y, 4.2, green, '#fff', 1.8);
}

function traverse(frame: number) {
  const u = frame / 80;
  const p = u * (profile.length - 1);
  const a = profile[Math.floor(p)] as Point;
  const b = profile[Math.floor(p) + 1] as Point;
  const t = p % 1,
    x = mix(a[0], b[0], t),
    y = mix(a[1], b[1], t);
  c.globalAlpha = clamp(Math.min(u, 1 - u) * 7);
  skyline();
  c.strokeStyle = grad(x - 45, 0, x + 6, 0, '#6dff9000', '#83ffad', '#fff', '#acffba00');
  c.lineWidth = 3.1;
  c.stroke();
  glint(x, y, 3.8, green);
  const ripple = p < 9 ? p - 5 : p - 12;
  if (ripple >= 0 && ripple < 2) {
    const target = profile[p < 9 ? 5 : 12] as Point;
    disc(target[0], target[1], 5 + ripple * 9, null, alpha(green, 1 - ripple / 2), 2);
  }
}

// A compass rose for the seconds sweep. No heading sensor is assumed.
function pointer() {
  poly([240, 32, 220, 218, 240, 240, 260, 218], grad(240, 36, 240, 240, '#34ff43', '#11e849', '#023525'));
  poly([240, 32, 220, 218, 240, 240], grad(240, 36, 240, 235, '#9bffae', '#13ff4d', '#06402e'));
  line(240, 32, 220, 218, '#cdffde', 1.4);
  poly([240, 448, 220, 262, 240, 240, 260, 262], grad(240, 258, 240, 448, '#111a25', '#394650', '#94a6b0'));
  poly([240, 448, 220, 262, 240, 240], grad(240, 248, 240, 448, '#263541', '#7b8c99', '#b8c0ce'));
  line(240, 448, 220, 262, '#d3deeb', 1.3);
}

export const { art, fonts }: FaceArt = {
  art: {
    etch: etching(
      ['#4e8c60', 'M218 144 L240 82 L262 144 L240 129 Z M240 82 V129', 2.5],
      ['#446350', 'M231 153 L240 166 L249 153 M185 130 H198 M282 130 H295'],
    ),
    dial,
    needle: { draw: pointer, pivot: [240, 240] },
    info() {
      // Keep the text clear when the sweep is directly behind it.
      shine('#000', 7);
      c.fillStyle = '#000';
      c.fillRect(165, 74, 150, 38);
      c.fillRect(72, 194, 336, 92);
      clearShadow();
      colon(240, 8, '#fff', true);
      foothills();
      feet(194, 383, '#b7ffd1', 0.84);
    },
    pulse: { frames: 80, draw: traverse },
    ambient() {
      colon(240, 8, green, true, true);
      skyline();
      c.strokeStyle = '#258c4a';
      c.lineWidth = 1.5;
      c.stroke();
      for (let i = 0; i < 12; i++) axis(i * 30, () => line(0, -232, 0, -222, i === 0 ? green : '#59866d', 2.4));
      curves('M234 49L240 34L246 49Z', '#7fee8d', 1.5);
    },
  },
  fonts: { time: figures(70, 91, 'squircle'), dim: figures(70, 91, 'squircle', '#c9d2d7', true) },
};
