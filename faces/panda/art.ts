import { at, box, c, curves, disc, grad, line, radial, rng, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { colon, cycle, figures, once, painting } from '../shared/illustration.ts';
import { affection, blink, lights } from '../shared/pets.ts';

const scene = await painting('panda');

// Each toe bends a little later than the wrist. Short guard hairs follow the
// outline of each joint, with the same seed across poses to keep the fur still.
function fur(rx: number, ry: number, seed: number) {
  const random = rng(seed);
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, TAU);
  c.fillStyle = grad(0, -ry, 0, ry, '#624940', '#342725', '#130d0e');
  c.fill();
  c.lineCap = 'round';
  for (let i = 0; i < rx * 42; i++) {
    const theta = TAU * random();
    const u = Math.cos(theta),
      v = Math.sin(theta);
    const k = 0.24 + 0.81 * random();
    const x = rx * u * k,
      y = ry * v * k;
    const length = 3 + 9 * random();
    const color = i % 3 === 0 ? '#15090870' : v < -0.5 ? '#ffcfb432' : '#dec9bc2b';
    line(x - u * length, y - v * length, x + v * 2.4, y - u * 2.4, color, 0.35 + random() * 0.64);
  }
}

function wave(t: number) {
  const ease = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, v)));
  const lift = ease(t / 0.23) * ease((1 - t) / 0.27);
  if (!lift) return;
  const swing = Math.sin(TAU * (t - 0.23) * 2.8) * lift;
  const wrist = 144 - (17 + swing * 11) * lift;
  const y = 266 - 57 * lift;
  c.globalAlpha = Math.min(1, lift * 4);
  // The elbow stays on the ledge while the paw comes up to face the viewer.
  at(146, 264, 0, () => fur(55, 30, 365));
  const a = (Math.atan2(wrist - 146, 264 - y) * 180) / Math.PI;
  at((wrist + 146) / 2, (y + 264) / 2, a, () => fur(39, 21 + 31 * lift, 72));
  at(wrist, y, -13 - swing * 14, () => {
    fur(42, 33, 54);
    for (let i = -2; i <= 2; i++) {
      const bend = ease((t - (i + 2) * 0.011) / 0.23) * ease((1 - t) / 0.24);
      const stretch = bend * (0.94 + 0.06 * Math.sin(TAU * t * 3 - i * 0.7));
      at(i * (16 + stretch * 3), (i * i * 5 - 31) * stretch, i * (10 + stretch * 9), () => {
        curves('M-3 -14 Q0 -26 3 -14Z', '#2a1914', 1, '#c59973');
        fur(12.8, 15, 123 + i);
        c.save();
        c.globalAlpha *= bend;
        c.beginPath();
        c.ellipse(0, 0, 7.7, 9.1, 0, 0, TAU);
        c.fillStyle = radial(-1, -4, 14, '#f6bc93', '#b56954', '#643128');
        c.fill();
        disc(-2.2, -4, 1.8, '#ffe4baaa');
        c.restore();
      });
    }
    c.globalAlpha *= lift;
    curves(
      'M-23 11 C-23 4 -14 2 -12 -3 Q-7 -10 0 -9 Q9 -10 14 -1 C17 4 25 6 22 15 C19 25 8 19 0 19 C-10 18 -23 27 -23 11Z',
      '#170f0b',
      1.5,
      radial(-5, 0, 27, '#ffc59e', '#b6654f', '#67382a'),
    );
    curves('M-10 1 Q-6 -6 -1 -5', '#fff1be80', 1.5);
  });
}

const paw = once(46, wave);
const hearts = affection(248, 168, 108);
export const art = {
  etch: etching(
    [
      '#ad5835',
      'M151 141 Q122 96 147 73 Q164 61 202 103 Q240 91 278 103 Q317 60 334 75 Q357 95 330 141 L343 183 L352 191 L342 194 Q340 227 298 238 M182 238 Q139 227 138 194 L128 191 L137 183 L151 141',
      3,
    ],
    [
      '#96603f',
      'M153 115 Q139 72 176 102 M303 102 Q340 72 327 115 M200 107 L216 131 L225 110 M255 110 L264 131 L280 107',
    ],
    [
      '#af926a',
      'M148 183 Q169 180 177 147 Q184 127 202 142 M278 142 Q296 127 303 147 Q311 180 332 183 M164 186 Q182 189 200 212 M280 212 Q298 189 316 186 M214 193 Q240 176 266 193',
      3,
    ],
    [
      '#edbd8c',
      'M181 171 Q193 184 206 171 M274 171 Q287 184 299 171 M232 197 Q240 193 248 197 L240 204 Z M240 204 Q232 217 224 209 M240 204 Q248 217 256 209',
      3,
    ],
    [
      '#985032',
      'M90 253 H145 M335 253 H390 M194 253 H286 M144 253 C144 222 196 222 196 253 Q170 261 144 253 M284 253 C284 222 336 222 336 253 Q310 261 284 253 M157 252 V246 M171 253 V246 M297 252 V246 M311 253 V246',
      3,
    ],
  ),
  portrait() {
    scene();
    box(186, 65, 108, 32, 16, '#052629bb');
    colon(240, 341, 10, 17, '#ffdc4f');
  },
  // Saccades lag the moth slightly. Keep the specular highlights on the
  // cornea in place as the pupil looks from side to side.
  gaze: cycle(40, (t) => {
    const a = TAU * (t - 0.04);
    for (const side of [-1, 1]) {
      at(252 + side * 42.5, 179 - side * 10, -13, () => {
        disc(0, 0, 13.9, '#1b0905');
        c.clip();
        const x = 4.1 * Math.sin(a) - side * 0.7;
        const y = 1.1 + 1.7 * Math.sin(2 * a);
        disc(x, y, 13.8, radial(x, y, 13.8, '#24120a', '#9c511b', '#391304'));
        disc(x, y, 10.9, radial(x, y + 12, 17, '#452413', '#150706', '#070305'));
        disc(-4, -5, 3.2, '#fffce9ed');
        disc(3, -6.5, 1.1, '#ffefc2b9');
        disc(6, 6, 1.8, '#ffda905e');
      });
    }
  }),
  blink: blink(
    [
      [209, 190, 17, 17, -16],
      [295, 169, 17, 17, -11],
    ],
    '#a74119',
    '#542517',
  ),
  fireflies: lights(
    [
      [135, 158],
      [358, 112],
      [368, 218],
      [125, 209],
    ],
    '#fff9a7',
  ),
  // A little moth settles above the tail; the two wings close on alternate strokes.
  moth: cycle(40, (t) => {
    const a = 2 * Math.PI * t;
    at(240 + 77 * Math.sin(a), 419 + 10 * Math.sin(2 * a), -18 * Math.cos(a), () => {
      const stretch = 0.27 + 0.73 * Math.abs(Math.cos(a * 4));
      for (const side of [-1, 1])
        at(0, 0, 0, () => {
          c.scale(side * stretch, 1);
          curves(
            'M0 1 Q-10 -25 -19 -15 Q-22 -8 -12 0 Q-16 8 -8 8 Q-2 8 0 1Z',
            '#43200e',
            1.5,
            grad(0, -18, 0, 8, '#ffef9f', '#ffb43d'),
          );
          disc(-13, -10, 2.4, '#a54525');
        });
      box(-1.6, -7, 3.2, 15, 2, '#462119');
    });
  }),
  // Wear sends a tap to the animated element. Keep the paw and the hearts
  // together so a touch on the nose or the raised paw replays both.
  wave: {
    ...paw,
    draw(frame: number) {
      paw.draw(frame);
      const heartFrame = Math.round(((frame - 6) * 20) / 24);
      if (heartFrame >= 0 && heartFrame < 26) hearts.draw(heartFrame);
    },
  },
  dots() {
    colon(240, 341, 6, 16, '#805d21');
  },
};
export const fonts = { time: figures(83, 95, '#ffdc4f'), dim: figures(83, 95, '#b3a27c', 'outline') };
