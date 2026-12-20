import { at, box, c, clearShadow, curves, disc, grad, line, radial, rng, shine, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { cycle, figures, glow, once, painting } from '../shared/illustration.ts';
import { affection } from '../shared/pets.ts';

function ease(t: number, from: number, to: number) {
  const u = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

// The tip turns first and the cartilage follows, with the base fixed behind the cheek.
// The warm rim and the short strands on the inner surface are drawn separately.
function ear(t: number) {
  const flick = (u: number) => ease(u, 0, 0.13) - ease(u, 0.14, 0.42);
  const d = flick(t) + 0.55 * flick(t - 0.48);
  if (d < 0.001) return;
  const tip = 256 - d * 22;
  const top = 104 + d * 13;
  const left = 230 - d * 11;
  const right = 304;
  const rim = new Path2D();
  rim.moveTo(231, 197);
  rim.bezierCurveTo(left - 4, 179, tip - 21, top + 5, tip, top);
  rim.bezierCurveTo(tip + 14, top - 4, 283 - d * 16, 117 + d * 13, right, 152);
  const random = rng(731);
  // Hide only the silhouette that the tip vacated. The muzzle and head stay uncovered.
  curves('M210 85H301L311 151Q272 163 226 196L209 188Z', null, 0, '#000');
  shine('#ff7300', 6);
  c.strokeStyle = '#ff9921';
  c.lineWidth = 3;
  c.stroke(rim);
  clearShadow();
  const fur = grad(tip - 22, top + 36, tip + 36, top + 11, '#ffd584', '#c05a28', '#8e3d25', '#ff9c3d', '#fff19b');
  const shell = new Path2D(rim);
  shell.quadraticCurveTo(264, 172, 231, 197);
  c.fillStyle = fur;
  c.fill(shell);
  c.strokeStyle = '#fff8ac';
  c.lineWidth = 2.2;
  c.stroke(rim);
  c.save();
  c.clip(shell);
  // Underfur gets progressively darker towards the lower pinna.
  const inner = new Path2D();
  inner.moveTo(239, 191);
  inner.bezierCurveTo(left, 171, tip - 12, top + 11, tip + 1, top + 9);
  inner.bezierCurveTo(tip + 14, top + 7, 283 - d * 14, 139 + d * 8, 293, 162);
  c.fillStyle = radial(258 - d * 7, 174, 66, '#692815', '#bb6b4d', '#f9bb80');
  c.fill(inner);
  for (let j = 0; j < 620; j++) {
    const u = random();
    const y = top + u * (198 - top);
    const x = tip - 30 + random() * 101;
    const dx = (x > tip + 6 ? -8 : -3) - random() * 6 - d * 3;
    const dy = -3 - random() * 10;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + dx * 0.4, y + dy * 0.24, x + dx, y + dy);
    c.lineWidth = 0.3 + random() * 0.9;
    c.strokeStyle = j % 4 === 0 ? '#58231137' : '#ffecc62d';
    c.stroke();
  }
  c.restore();
  // Short backlit guard hairs projecting from both edges of the ear.
  for (let j = 0; j < 175; j++) {
    const u = random();
    const v = 1 - u;
    const s = j % 2 === 0 ? -1 : 1;
    const cubic = (a: number, b: number, g: number, h: number) =>
      a * v ** 3 + 3 * b * v * v * u + 3 * g * v * u * u + h * u ** 3;
    const x = s < 0 ? cubic(tip, tip - 21, left - 4, 231) : cubic(tip, tip + 14, 283 - d * 16, right);
    const y = s < 0 ? cubic(top, top + 5, 179, 197) : cubic(top, top - 4, 117 + d * 13, 152);
    const h = random() * 8;
    line(x - s * 3, y + 4, x + s * (1 + random() * 4), y - h, j % 3 ? '#ff890572' : '#fff69892', 0.7);
  }
  c.globalCompositeOperation = 'destination-in';
  c.globalAlpha = ease(d, 0, 0.21);
  c.fillStyle = grad(256, 169, 264, 183, '#fff', '#ffffff00');
  c.fillRect(190, 60, 170, 170);
}

function glance(t: number) {
  const turn = ease(t, 0.02, 0.12) - ease(t, 0.32, 0.42);
  const back = ease(t, 0.37, 0.48) - ease(t, 0.78, 0.93);
  const dx = 4.2 * turn - 3.5 * back;
  c.globalAlpha = Math.min(1, (turn + back) * 2);
  for (const [x, y, angle, width] of [
    [283, 212, -16, 10.2],
    [377, 201, 9, 12.6],
  ] as const) {
    at(x, y, angle, () => {
      c.scale(width / 12, 1);
      c.clip(new Path2D('M-12 3Q-6-12 4-7Q9-6 13 3Q3 10-12 3'));
      c.fillStyle = grad(0, -6, 0, 7, '#050102', '#56392d', '#937562');
      c.fillRect(-14, -10, 28, 22);
      const u = dx - 0.6;
      const v = 0.5 - turn * 2;
      disc(u, v, 9.5, radial(u - 1, v + 5, 10, '#9d4f24', '#451e12', '#0d0707'), '#110909', 1.1);
      disc(u, v - 1, 6.7, '#090405');
      disc(u - 2.5, v - 2, 5, radial(u - 3, v - 3, 5, '#acc7e29b', '#a8d1ff00'));
      disc(u - 3.2, v - 2.5, 1.8, '#d6efffee');
      disc(u + 1, v - 1, 0.88, '#ffefdf92');
      curves('M-12 4Q-4-16 13 3', '#0a0404a9', 3.5);
    });
  }
}

// Each breath keeps the tongue rooted inside the mouth. The edges curl up,
// while the centre of the tip hangs lower and follows the breath with a lag.
function pant(t: number) {
  const phase = t * TAU;
  const dy = 6 - 5 * Math.cos(2 * phase) + Math.sin(phase);
  if (dy < 1.2) return;
  const tip = 312 + dy;
  const x = 322 + 1.8 * Math.sin(phase - 1);
  c.save();
  c.lineCap = 'round';
  const tongue = new Path2D();
  tongue.moveTo(295, 292);
  tongue.bezierCurveTo(297, 286, 302, 288, 306, 281);
  tongue.bezierCurveTo(316, 266, 347, 271, 354, 289);
  tongue.bezierCurveTo(350, tip - 9, x + 23, tip - 1, x, tip);
  tongue.bezierCurveTo(x - 25, tip + 1, 299, tip - 13, 295, 292);
  c.fillStyle = grad(324, 272, 328, tip, '#170207', '#9d1432', '#f34e79', '#ff899c');
  shine('#2b0809dc', 5, 1, 3);
  c.fill(tongue);
  clearShadow();
  c.clip(tongue);
  c.fillStyle = grad(295, 0, 354, 0, '#ffdccf', '#ff9bac81', '#4b000c00', '#f496a159', '#e64a61');
  c.fillRect(295, 273, 61, 58);
  c.fillStyle = grad(324, 273, 322, 297, '#130104', '#3e030994', '#51000800');
  c.fillRect(295, 266, 62, 61);
  c.beginPath();
  c.moveTo(329, 274);
  c.bezierCurveTo(323, 281, x + 1, tip - 12, x, tip);
  c.strokeStyle = grad(324, 273, 328, tip, '#290008', '#8d0d28a3', '#ae163938');
  c.lineWidth = 2;
  c.stroke();
  c.strokeStyle = '#ffced28a';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(297, 292);
  c.quadraticCurveTo(300, tip - 6, 307, tip - 5);
  c.moveTo(351, 290);
  c.quadraticCurveTo(348, tip - 12, 341, tip - 8);
  c.stroke();
  disc(299, 297, 1.3, '#fff5e3a8');
  disc(350, 291, 1.6, '#fff5e3d0');
  c.restore();
  c.globalCompositeOperation = 'destination-in';
  c.globalAlpha = ease(dy, 1, 5);
  c.fillStyle = '#fff';
  c.fillRect(277, 261, 96, 95);
}

// When the tongue curls over the muzzle the dark lower lip and pale chin
// behind it become visible. Cover the whole reach of the independent pant.
function lowerJaw() {
  const wool = rng(17);
  curves(
    'M291 288 Q325 268 355 281 L354 301 C353 324 331 335 304 327 Q294 320 291 288',
    null,
    0,
    grad(314, 308, 316, 333, '#371310', '#9d745e', '#e6bc9d', '#dda77d00'),
  );
  for (let j = 0; j < 220; j++) {
    const x = 296 + wool() * 58;
    const y = 309 + wool() * 17 - (x - 324) ** 2 * 0.008;
    line(x, y, x + (x - 320) * 0.1 + wool() * 1.5, y + wool() * 9, j % 3 ? '#53180527' : '#fff1de4d', 0.68);
  }
  curves(
    'M289 284Q313 252 348 277L355 284Q362 300 351 307Q325 329 296 308Z',
    null,
    0,
    radial(327, 267, 54, '#090100', '#170407', '#280e0d', '#100303', '#6c493b'),
  );
  curves('M301 305 Q322 317 350 302 M302 310 Q319 318 336 313', '#ffbf8228', 1);
  for (let j = 0; j < 65; j++) {
    const x = 299 + wool() * 52;
    disc(x, 314 + wool() * 5 - (x - 324) ** 2 * 0.016, 0.5 + wool(), '#32160d5a');
  }
}

function lick(t: number) {
  const lift = ease(t, 0.07, 0.31) - ease(t, 0.39, 0.65);
  const reach = ease(t, 0, 0.12) - ease(t, 0.59, 0.72);
  if (reach <= 0) return;
  lowerJaw();
  // The left edge leads up the nose, then rolls over to the right as the
  // tongue returns. Both sides tuck into the same points inside the lip.
  const x = 322 + lift * (ease(t, 0.2, 0.51) * 31 - 23);
  const y = 285 - lift * 68;
  const width = 24 - 3 * lift;
  const flex = 15 * lift;
  const tongue = new Path2D();
  tongue.moveTo(302, 291);
  tongue.bezierCurveTo(300 - flex, 283 - flex, x - width - 12, y + 19, x - width, y + 6);
  tongue.bezierCurveTo(x - width + 6, y - 2, x + width - 4, y - 4, x + width, y + 8);
  tongue.bezierCurveTo(x + width + 4, y + 22, 344 - flex * 1.5, 277 - flex, 350, 289);
  tongue.bezierCurveTo(341, 300, 315, 311, 302, 291);
  c.fillStyle = grad(x, y, 324, 302, '#ff9ea9', '#ec5977', '#d23757', '#b2253f', '#3b050c');
  shine('#280810cf', 5, 2, 4);
  c.fill(tongue);
  clearShadow();
  c.save();
  c.clip(tongue);
  c.fillStyle = radial(x - 6, y + 4, 28, '#ffd6bd95', '#ffa2ac37', '#ff859000');
  c.fillRect(259, 199, 130, 130);
  c.fillStyle = grad(x - 24, y, x + 17, y - lift * 13, '#ffaca36e', '#e73c6109', '#6c0b2123', '#ffb9cf2c', '#9a132842');
  c.fillRect(259, 199, 130, 130);
  const pulp = rng(942);
  for (let i = 0; i < 270; i++) {
    disc(x - 24 + pulp() * 48, y + pulp() * 70, 0.35 + pulp() * 0.45, i % 2 ? '#ffdcc229' : '#48001617');
  }
  c.beginPath();
  c.moveTo(x, y + 5);
  c.bezierCurveTo(x - 3, y + 20, 310 - flex, 264, 325, 293);
  c.strokeStyle = grad(x, y + 3, 325, 293, '#8a153200', '#b91d414e', '#4400135f');
  c.lineWidth = 1.8;
  c.stroke();
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - width + 5, y + 10);
  c.quadraticCurveTo(x - width + 7, y + 4, x - width + 13, y + 4);
  c.strokeStyle = '#ffeadacc';
  c.lineWidth = 2.4;
  c.stroke();
  disc(x - width + 4, y + 14, 1.1, '#fff5e8bc');
  c.restore();
  c.globalCompositeOperation = 'destination-in';
  c.globalAlpha = reach;
  c.fillStyle = '#fff';
  c.fillRect(240, 185, 160, 182);
}

// The upper lid sweeps down over the iris. The cheek rises to meet it
// partway, keeping a narrow, curved lash line between two rows of fur.
function squint(k: number) {
  if (k <= 0) return;
  for (const [x, y, angle, width] of [
    [282, 211, -17, 15],
    [377, 201, 9, 18],
  ] as const) {
    at(x, y, angle, () => {
      c.scale(width / 16, 1);
      c.clip(new Path2D('M-17 6Q-14-12 0-12Q13-13 18 7Q5 15-17 6'));
      const soft = rng(214);
      for (const side of [-1, 1]) {
        const opening = (side === -1 ? -14 : 9) * (1 - k);
        const lid = new Path2D();
        lid.moveTo(-18, 20 * side);
        lid.lineTo(-18, 5 + opening);
        lid.quadraticCurveTo(-2, -4 + opening, 18, 5 + opening);
        lid.lineTo(18, 20 * side);
        c.fillStyle =
          side < 0
            ? grad(0, -12, 0, 3, '#f19549', '#d8742a', '#913b12', '#3b180d')
            : grad(0, 0, 0, 10, '#7c3313', '#da803b', '#f2a361');
        c.fill(lid);
        c.save();
        c.clip(lid);
        for (let i = 0; i < 136; i++) {
          const xx = soft() * 40 - 20;
          const yy = soft() * 23 - 12;
          line(xx, yy, xx + Math.sign(x - 300) * soft() * 6, yy + soft() * 3, i % 3 ? '#ffdfab51' : '#58270959', 0.66);
        }
        c.restore();
        if (side < 0) {
          c.beginPath();
          c.moveTo(-16, 4 + opening);
          c.quadraticCurveTo(-1, -4 + opening, 17, 5 + opening);
          c.strokeStyle = '#1c0906';
          c.lineWidth = 2.1;
          c.stroke();
        }
      }
    });
  }
}

const eyes = once(23, (t) => {
  const close = (u: number) => ease(u, 0.06, 0.23) - ease(u, 0.24, 0.43);
  squint(close(t) + close(t - 0.48));
});
const hearts = affection(331, 190, 70);
const kiss = once(26, lick);

export const art = {
  etch: etching(
    [
      '#ad6b37',
      'M238 205 Q238 145 259 117 Q267 108 302 157 Q328 150 355 157 Q391 108 400 119 Q420 145 420 203 Q451 276 404 310 Q379 329 350 331 M303 331 Q274 327 249 308 Q208 274 238 205',
      3,
    ],
    [
      '#966342',
      'M253 179 Q255 156 264 143 L281 165 M379 165 L395 143 Q402 155 405 177 M251 262 Q277 267 298 249 Q328 223 358 249 Q374 264 406 261',
    ],
    [
      '#c5ac83',
      'M262 226 Q274 208 290 223 M366 223 Q383 208 395 226 M276 197 L285 194 M371 194 L380 197 M317 253 Q328 248 339 253 Q328 270 317 253Z M328 262 V273 Q316 288 298 273 M328 273 Q341 288 358 273',
      3.6,
    ],
    ['#bd6351', 'M306 280 Q306 319 329 318 Q350 318 350 280 M329 285 V297', 3],
    ['#b98851', 'M209 159 V183 M197 171 H221 M409 332 V352 M399 342 H419'],
  ),
  portrait: await painting('shiba'),
  perk: once(30, ear),
  glance: once(50, glance),
  blink: eyes,
  pant: cycle(28, pant),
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
  // One tap target for the entire expression so the lick, squint and hearts coincide.
  love: {
    frames: 26,
    draw(frame: number) {
      kiss.draw(frame);
      squint(ease(frame, 3, 7) - ease(frame, 10, 14));
      hearts.draw(frame);
    },
  },
};
export const fonts = { time: figures(81, 125, '#fff8e6'), dim: figures(81, 125, '#bbb2a4', 'outline') };
