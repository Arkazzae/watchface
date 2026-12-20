import {
  at,
  c,
  clearShadow,
  curves,
  disc,
  draw,
  grad,
  line,
  type Paint,
  radial,
  rng,
  shine,
  TAU,
} from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { colon, cycle, figures, glow, once, painting } from '../shared/illustration.ts';
import { affection } from '../shared/pets.ts';

const scene = await painting('szop');
const hearts = affection(233, 201, 84);

// Paint the exposed cheek, collar, sleeve and soup behind the moving hand once.
// The fur is static here. The fingers, sticks and noodles are drawn from their joints.
function coat(d: string, ink: Paint, x: number, y: number, w: number, h: number, n: number, dx: number, dy: number) {
  curves(d, null, 0, ink);
  const rand = rng(415);
  c.save();
  c.clip(new Path2D(d));
  for (let i = 0; i < n; i++) {
    const u = x + w * rand(),
      v = y + h * rand(),
      l = 0.5 + rand();
    line(u, v, u + dx * l + rand() * 2 - 1, v + dy * l, i % 3 ? '#ffc4831c' : '#3512012b', 0.3 + rand() * 0.55);
  }
  c.restore();
}
function undercoat() {
  // Continue the blue of the alley in the gaps between the steam and the sleeve.
  c.save();
  c.clip(new Path2D('M75 328Q76 319 84 318L115 322L135 353L72 343Z'));
  c.translate(0, 29);
  scene();
  c.restore();
  // A folded collar and the left apron strap lead to the bowl rim.
  curves(
    'M81 367 Q109 336 164 337 L239 367L240 391Q168 387 129 399Q126 378 81 367Z',
    '#1b0e0a',
    1,
    grad(112, 349, 104, 371, '#5b4b49', '#25283a', '#11111d', '#332c31'),
  );
  curves('M76 368 Q95 340 145 342', '#bc7a4d', 1.3);
  curves(
    'M126 377Q137 345 148 351L165 391Q148 395 128 396Z',
    '#0b0c1a',
    1,
    grad(124, 371, 154, 365, '#090918', '#272735', '#1a1927', '#11121c'),
  );
  curves('M144 356Q143 374 152 392', '#3b3e50', 1.6);
  curves('M127 382Q141 341 155 350Q172 368 178 390M154 374Q165 349 182 359L216 393', '#100e13', 9);
  curves('M154 350L173 391 M179 358L218 390 L244 375', '#795543', 1.8);
  curves(
    'M148 346L163 346L175 394L161 397Z',
    '#1c1112',
    1,
    grad(156, 350, 154, 391, '#3f261c', '#8c5741', '#e6ac81', '#edbd94'),
  );
  curves('M150 358L164 391', '#eec5987d', 1);
  curves('M190 396Q209 383 241 392L237 402Q215 398 189 406Z', null, 0, '#742407');
  curves('M129 406Q153 390 241 390', '#ffbd83', 3.1);
  curves('M130 405Q149 391 226 390', '#fff5d5', 1);
  for (let i = 0; i < 5; i++) {
    const x = 184 + i * 7,
      y = 407 - 2 * Math.sin(i);
    const loop = `M${x} ${y}q11 -15 23 -4`;
    curves(loop, '#b44b08', 7);
    curves(loop, '#ffc333', 5);
    curves(loop, '#fff59d', 1.6);
  }
  // Match the irregular fringe along the bottom of the chin.
  const chin =
    'M107 318L122 320L136 313L147 320L157 319L161 324L184 324L190 321L198 313L208 309L221 308Q244 309 248 325L245 324L248 335L244 332L247 345L244 344L249 359L245 356L250 371L239 369L245 374L228 373L229 376L214 372L215 375L196 368L197 371L172 359L175 362L143 348L129 345L103 329L114 330Z';
  shine('#2b100a95', 2.4, 0, 3);
  curves('M119 334Q203 383 241 371', '#3b2216', 3);
  clearShadow();
  coat(
    chin,
    radial(
      218,
      254,
      123,
      '#fff5dc',
      [0.44, '#facaa0'],
      [0.64, '#e9af85'],
      [0.76, '#d59b72'],
      [0.88, '#b07551'],
      '#724734',
    ),
    106,
    305,
    144,
    72,
    1900,
    -1.6,
    2.6,
  );
  // Individual tufts catch the lantern light around the underside of his muzzle.
  const fur = rng(278);
  for (let i = 0; i < 190; i++) {
    const u = fur(),
      x = 112 + u * 137,
      y = 371 - 41 * (1 - u) ** 1.6;
    const dx = 1.5 + 5 * fur() + 4 * (1 - u),
      dy = 1 + 3 * fur();
    line(x, y - 3, x - dx, y + dy, i % 3 ? '#713c2690' : '#eeaf794d', 0.5 + 0.8 * fur());
  }
  // Paint across the seam with fine hairs following the muzzle's growth.
  for (let i = 0; i < 320; i++) {
    const x = 203 + 55 * fur(),
      y = 309 + 54 * fur();
    line(x, y, x + (x - 224) * 0.16, y + fur() * 5, i % 3 ? '#ffe9c62a' : '#aa602f1c', 0.48 + 0.38 * fur());
  }
  curves('M219 301Q218 308 218 316', '#391706', 1.9);
  // Side of the arm stays behind the apron and the bowl.
  coat(
    'M81 390Q105 355 122 343Q136 355 135 379L130 396Q123 428 94 432Q75 417 81 390Z',
    grad(85, 383, 128, 410, '#f1b87e', '#b37c52', '#925f3f', '#523522'),
    78,
    345,
    60,
    90,
    1060,
    -3,
    5,
  );
}

function paw(closed: number, front: boolean) {
  if (!front) {
    const palm = 'M-17 32Q-35 22 -21 -7Q-16 -23 2 -21Q18 -21 19 -11Q18 7 11 22Q-3 40 -17 32Z';
    coat(palm, radial(-19, -18, 53, '#e9a656', '#653819', '#352013', '#170e0a'), -27, -21, 48, 57, 560, -2, 3);
    curves('M-25 4Q-19 -25 4 -21Q15 -20 18 -13', '#ffdf9a', 1.7);
    return;
  }
  // Each finger wraps forward over a stick. The index leads the grip.
  for (const [x, y, a] of [
    [5, 13, -21],
    [9, 0, -8],
    [6, -13, 15],
  ] as const) {
    at(x, y - closed * Math.sign(y) * 2.5, a - closed * 4, () => {
      const digit = 'M-16 -5Q-4 -13 10 -7C18 -3 16 6 8 7Q-5 5 -18 10Q-21 1 -16 -5Z';
      coat(digit, radial(-3, -8, 19, '#94623b', '#593920', '#322016', '#170d09'), -18, -10, 34, 19, 116, -3, 1.3);
      curves('M-14 -6Q-3 -12 9 -7Q21 -1 11 6Q-8 5 -16 10', '#1b0c08', 1.65);
      curves('M-14 -7Q-6 -11 4 -9', '#d9965c9c', 0.95);
    });
  }
}
function stick(x: number, y: number, offset: number, spread: number) {
  // The bamboo tapers at the food end. Opening both tips around the same grip
  // lets the long ends swing in the opposite direction behind the paw.
  at(0, offset, (Math.atan2(y + spread - offset, x) * 360) / TAU, () => {
    const len = Math.hypot(x, y + spread - offset);
    const shape = `M-55 -4L${len} -2.25Q${len + 3} 0 ${len} 2.25L-55 4Q-59 0 -55 -4Z`;
    curves(shape, '#703115', 0.9, grad(0, -3.7, 0, 3.8, '#fff39d', '#ffbf3a', '#ea8821', '#8b3009', '#531b06'));
    line(-54, -2.8, len, -1.7, '#fff5b0', 1.25);
    for (const k of [-51, -47]) line(k, -3, k, 3, '#9b351cb8', 1.6);
  });
}

const smooth = (t: number, a: number, b: number) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

// A strand passes from the lips through the chopstick tips and falls under
// gravity to the soup. Unequal lengths make the free ends disappear in turn.
function strand(d: string) {
  curves(d, '#b6500a', 7.8);
  curves(d, grad(0, 315, 0, 404, '#e57618', '#ffce58', '#ffab15', '#f38818'), 6.2);
  c.save();
  c.translate(-0.65, 0);
  curves(d, grad(0, 315, 0, 404, '#ffd45b', '#fff59e', '#ffde5b', '#ffbc20'), 3.3);
  c.restore();
}
function noodles(t: number, tipX: number, tipY: number, mouthX: number, mouthY: number) {
  if (t > 0.36 && t < 0.58) return;
  // Start at the grip when raising the sticks, then pinch the bundle at
  // the mouth as the hand draws back. Let go before the last noodle is eaten.
  const raising = t >= 0.58;
  const delivery = raising ? smooth(t, 0.78, 0.85) : 1;
  const slipped = raising ? 0 : smooth(t, 0.085, 0.2);
  const x = tipX + (mouthX - tipX) * slipped,
    y = tipY + (mouthY - tipY) * slipped;
  for (let i = 0; i < 5; i++) {
    const idx = i % 2 ? 4 - (i - 1) / 2 : i / 2;
    const k = idx - 2,
      seed = 1.6 * idx;
    const draw = raising ? 0 : smooth(t, 0.055 + 0.026 * i, 0.25 + 0.023 * i);
    if (draw >= 0.995) continue;
    const u = x + 4.4 * k,
      v = y + Math.abs(k) * 2;
    const sx = mouthX + 3.1 * k,
      sy = mouthY + 0.6 * Math.abs(k);
    const startX = u + (sx - u) * delivery,
      startY = v + (sy - v) * delivery;
    const ex = (1 - draw) * (211 + 6 * k + 6 * Math.cos(seed)) + draw * sx;
    const ey = Math.max(v, (401 + 4 * Math.sin(seed)) * (1 - draw) + draw * sy);
    const phase = t * TAU * 5 + seed;
    const count = Math.ceil(Math.max(0, ey - v) / 2);
    let path = `M${startX} ${startY} C${startX - 2 + Math.sin(phase)} ${startY + 4} ${u + 3 * Math.sin(phase)} ${v - 5} ${u} ${v}`;
    for (let j = 1; j <= count; j++) {
      const p = j / count;
      const wave = (2.6 * Math.sin(10 * p + phase) + 2.4 * Math.cos(4 * p + seed)) * Math.min(1, (ey - v) / 34);
      const bend = wave * Math.sin(p * Math.PI) + Math.sin(phase * 0.6 + p * 4) * p * draw * 8;
      path += `L${(1 - p) * u + p * ex + bend} ${v + (ey - v) * p}`;
    }
    strand(path);
  }
}
function muzzle(x: number, y: number, opening: number, chew: number) {
  // Shape the cheeks separately to keep the nose fixed above the moving jaw.
  at(x, y, 11, () => {
    const w = 4 + opening * 9,
      h = 2 + 5 * opening;
    c.beginPath();
    c.ellipse(0, 4, w + 2, h + 4, 0, 0, TAU);
    draw('#b8673229');
    c.beginPath();
    c.ellipse(0, 2, w, h, 0, 0, TAU);
    draw(grad(0, 0, 0, 7, '#2b0904', '#6e170c', '#d74b36'), '#2d1209', 1.2);
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      const out = 1.8 * chew,
        curve = `M-2 -3Q9 -12 ${22 + out} -1Q${20 + out} 11 2 0Z`;
      curves(curve, null, 0, radial(12, -2, 14, '#fff1d2', '#ffe1b388', '#ffe4b600'));
      curves(`M0 -2Q${11 + out} ${8 - chew * 3} ${20 + out} -2`, '#4e210c', 2);
      for (let j = 0; j < 3; j++) disc(18 + j * 4, 2 - j * 3, 0.86, '#ab7547b8');
      c.restore();
    }
  });
}
function meal(t: number) {
  c.lineCap = c.lineJoin = 'round';
  // Lift, pull the last few strands in, chew and dip back into the broth.
  // Rest pose is halfway through a slurp for the watch picker and static preview.
  const pull = smooth(t, 0.03, 0.19) - smooth(t, 0.28, 0.45);
  const dip = smooth(t, 0.36, 0.56) - smooth(t, 0.61, 0.85);
  const offer = smooth(t, 0.59, 0.84) - smooth(t, 0.85, 0.99);
  const open = smooth(t, 0.29, 0.45) - smooth(t, 0.51, 0.59);
  const chew = (smooth(t, 0.3, 0.34) - smooth(t, 0.67, 0.75)) * (0.5 + 0.5 * Math.cos(t * TAU * 8));
  const puff = smooth(t, 0.78, 0.85) + 1 - smooth(t, 0.28, 0.35);
  const rhythm = Math.sin(t * TAU * 4);
  const mouthX = 219 + 1.6 * rhythm * puff;
  const mouthY = 317 + 1.2 * rhythm + 3.2 * chew;
  const tipX = 217 - 13 * pull - 19 * dip + 3 * offer;
  const tipY = 348 - 19 * pull + 54 * dip - 28 * offer - 2 * rhythm;
  const handX = 133 - 10 * pull - 10 * dip + 7 * offer;
  const handY = 337 - 8 * pull + 28 * dip - 12 * offer + 1.3 * rhythm;
  const angle = 7 + 13 * dip - 7 * pull - 7 * offer;
  const grip = (dir: number) => {
    at(handX, handY, 0, () => stick(tipX - handX, tipY - handY, dir * (6.6 + 1.4 * open), dir * (3 + 7 * open)));
  };
  muzzle(mouthX, mouthY, puff * (0.82 + 0.17 * rhythm), chew);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const x = mouthX + s * 25;
      const y = mouthY - 9 + i * 7;
      const endX = mouthX + s * (83 + 6 * i);
      const endY = y + 13 * s + i * 8 + 8 * chew + 3.6 * rhythm;
      curves(
        `M${x} ${y}Q${x + s * 36} ${y - 4 + 7 * s} ${endX} ${endY}`,
        grad(x, y, endX, endY, '#e7b78440', '#ffdfa0ce', '#ffdfa000'),
        1.1,
      );
    }
  }
  // Wrist and fingertips use separate pivots. The upper arm remains planted.
  const sleeve = `M81 390Q${handX - 27} ${handY + 6} ${handX} ${handY}L${handX + 9} ${handY + 16}Q${handX + 2} 390 122 402Q109 422 89 411Z`;
  coat(sleeve, grad(85, 383, 128, 410, '#f1b87e', '#b37c52', '#925f3f', '#523522'), 81, 330, 63, 90, 690, -4, 6);
  curves(`M81 390 Q${handX - 27} ${handY + 6} ${handX} ${handY}`, '#ffdea6', 1.5);
  shine('#160a0294', 3.3, 1, 3);
  at(handX, handY, angle, () =>
    curves('M-16 29Q-33 22 -21 -7Q-16 -23 2 -21Q18 -21 19 -11Q18 7 11 22Q-3 40 -16 29Z', null, 0, '#190d09'),
  );
  clearShadow();
  at(handX, handY, angle, () => paw(1 - open, false));
  shine('#290f0675', 2, 1, 2);
  grip(-1);
  clearShadow();
  noodles(t, tipX, tipY, mouthX, mouthY);
  shine('#290f0675', 2, 1, 2);
  grip(1);
  clearShadow();
  at(handX, handY, angle, () => paw(1 - open, true));
}

// Follow the diagonal of the mask. Lower eyelids lift into a broad smile
// on a tap, while a relaxed blink closes downward.
function eyelids(k: number, smile: boolean) {
  if (k <= 0) return;
  for (const [x, y, angle, mask] of [
    [196, 269, 3, 'M175 275Q178 253 199 247Q218 242 216 268Q215 283 191 288Q173 290 175 275Z'],
    [274, 288, 18, 'M251 283Q254 263 273 266Q297 271 298 296Q299 316 266 307Q250 303 251 283Z'],
  ] as const) {
    c.save();
    c.clip(new Path2D(mask));
    at(x, y, angle, () => {
      const lid = 28 * (1 - k);
      const inner = smile ? -13 : 10,
        outer = smile ? 6 : -4;
      for (const sign of [-1, 1]) {
        const d = `M-27 ${sign * 34} V${sign * lid + outer}Q0 ${sign * lid + inner} 27 ${sign * lid + outer}V${sign * 34}Z`;
        coat(d, radial(0, -5, 25, '#4d3224', '#392319', '#2c1e16'), -23, -23, 48, 46, 242, 3, -1.5);
      }
      c.lineCap = 'round';
      curves(`M-19 ${outer - lid}Q0 ${inner - lid} 19 ${outer - lid}`, '#120703', 4.1);
      curves(
        `M-14 ${outer * 0.6 - lid + 1.5}Q0 ${inner * 0.8 - lid + 2} 14 ${outer * 0.6 - lid + 1.5}`,
        '#d4914f92',
        1,
      );
    });
    c.restore();
    if (!smile) continue;
    c.save();
    c.globalAlpha = k;
    const cheek = x + (x < 220 ? -24 : 24);
    glow(cheek, y + 17, 19, '#ff644ca6');
    for (let i = -1; i <= 1; i++) line(cheek + 5 * i, y + 15, cheek + 5 * i - 2, y + 19, '#ffa080cc', 1.3);
    c.restore();
  }
}

export const art = {
  etch: etching(
    [
      '#898581',
      'M163 245 C128 211 161 173 198 217 Q240 203 282 217 C319 173 352 211 317 245 Q352 281 339 310 Q325 328 302 332 M178 332 Q155 328 141 310 Q128 281 163 245',
      3,
    ],
    [
      '#645f5a',
      'M159 224 Q157 201 178 219 M302 219 Q323 201 321 224 M146 264 C179 229 206 242 226 277 M254 277 C274 242 301 229 334 264 M152 284 Q170 318 195 303 L218 288 M262 288 L285 303 Q310 318 328 284',
      3,
    ],
    [
      '#b6a582',
      'M175 278 Q185 265 197 278 M283 278 Q295 265 305 278 M231 286 Q240 281 249 286 Q240 300 231 286Z M225 299 Q232 309 240 298 Q248 309 255 299',
      3.5,
    ],
    [
      '#a45939',
      'M160 345 H320 Q304 388 258 393 H222 Q176 388 160 345 Z M178 362 H302 M193 345 L119 300 M212 345 L137 297 M232 310 Q222 320 232 339 M246 310 Q236 320 246 339',
      3,
    ],
  ),
  stall() {
    scene();
    undercoat();
    colon(240, 112, 10, 19, '#fff4d2');
  },
  blink: once(24, (t) => {
    const blink = (start: number) => smooth(t, start, start + 0.14) - smooth(t, start + 0.18, start + 0.36);
    eyelids(blink(0.04) + blink(0.55), false);
  }),
  lantern: cycle(20, (t) => {
    glow(52, 190, 43 + 5 * Math.sin(t * TAU), '#ffb72b90');
  }),
  night: cycle(20, (t) => {
    glow(441, 205, 44 - 6 * Math.sin(t * TAU), '#ffb72b90');
  }),
  meal: cycle(96, meal),
  // One hit area covers both the eyes and the hearts floating above the head.
  happy: once(32, (t) => {
    eyelids(smooth(t, 0, 0.16) - smooth(t, 0.72, 0.98), true);
    hearts.draw(Math.round(t * 25));
  }),
  steam: cycle(32, (t) => {
    for (let i = 0; i < 2; i++) {
      const u = (t + i / 2) % 1;
      const y = 390 - 76 * u,
        x = 278 + 18 * i + 10 * Math.sin(5 * u + i);
      c.globalAlpha = 0.65 * Math.sin(Math.PI * u);
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 18, y - 12, x - 24, y - 18, x + 2, y - 36);
      c.strokeStyle = grad(x, y, x, y - 36, '#fff1c600', '#fff2c3dd', '#fff1c600');
      c.lineWidth = 4 + 3 * u;
      c.stroke();
    }
  }),
  dim() {
    colon(240, 112, 6, 19, '#92886d');
  },
};
export const fonts = { time: figures(71, 94, '#fff4d2'), dim: figures(71, 94, '#afa790', 'outline') };
