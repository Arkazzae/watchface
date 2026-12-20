import { c, curves, grad, line, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { battery, clock, footprints, heartbeat, ice, white } from '../shared/sport13.ts';

const magenta = '#ff00a3';
const lilac = '#f4a1ed';

// Each lane pinches to a vanishing point behind the hour. The light passes
// through the bends at staggered times and clears the track before looping.
const lanes = [
  'M90 123C37 143 24 248 123 248L482 248',
  'M90 123C14 151 19 264 130 264L482 261',
  'M90 123C-9 160 4 282 111 282L482 274',
  'M90 123C-35 169-10 301 104 301L482 288',
];
function lane(index: number, beam?: number) {
  const path = lanes[index] as string;
  c.save();
  if (beam !== undefined) {
    c.setLineDash([80, 900]);
    c.lineDashOffset = 105 - beam * 850 + index * 46;
    c.lineCap = 'round';
    curves(path, '#ffc1ecb0', 3 + index * 0.8);
  } else {
    const ink = grad(25, 0, 480, 0, magenta, '#da00f9', '#6400dc');
    curves(path, ink, 8 + index * 1.6);
  }
  c.restore();
}

function dial() {
  for (let i = 0; i < lanes.length; i++) lane(i);
  line(235, 315, 215, 363, lilac, 3);
  footprints(266, 340, 36, white);
  c.fillStyle = white;
  for (const y of [156, 200]) {
    const x = 263 - (y - 178) * 0.21;
    c.beginPath();
    c.moveTo(x - 9, y - 10);
    c.lineTo(x + 13, y - 10);
    c.lineTo(x + 9, y + 10);
    c.lineTo(x - 13, y + 10);
    c.fill();
  }
}

function bars(frame: number) {
  const t = (TAU * frame) / 36;
  const heights = [12, 15, 20, 23, 26, 32, 36, 42, 45, 53, 56, 59, 48, 41, 33];
  c.fillStyle = grad(110, 0, 385, 0, '#7c39ff', magenta, '#ff8153');
  heights.forEach((base, i) => {
    const h = base * 0.9 + Math.sin(t - i * 0.5) * 6 + Math.sin(2 * t + i * 0.52) * 3;
    if (i === 14) c.fillStyle = white;
    c.fillRect(115 + 17 * i, 429 - h, 13, h);
  });
}

function ambient() {
  curves(lanes[2] as string, grad(25, 0, 480, 0, magenta, '#6400dc'), 3);
  for (const y of [156, 200]) {
    const x = 263 - (y - 178) * 0.21;
    line(x - 7, y, x + 7, y, ice, 4);
  }
}

export const art = {
  etch: etching(
    [
      '#b33684',
      'M214 384 L230 302 Q258 314 283 304 L275 340 Q251 347 223 335 M226 318 Q251 331 279 321 M243 307 L236 340 M264 307 L256 341',
      2.6,
    ],
    ['#624784', 'M188 384 H255 M204 396 H227'],
  ),
  dial,
  ambient,
  race: {
    frames: 44,
    draw(frame: number) {
      for (let i = 0; i < lanes.length; i++) lane(i, frame / 43);
    },
  },
  bars: { frames: 36, draw: bars },
  heart: heartbeat(110, 340, 39, magenta),
  battery: battery(289, 89, 44, lilac),
};
export const fonts = clock({ width: 72, height: 104, slant: 0.21 });
