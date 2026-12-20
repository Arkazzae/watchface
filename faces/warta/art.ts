import type { BitmapFontArt } from '@watchface/render';
import { c, rng, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { cycle, glow, once, painting } from '../shared/illustration.ts';

const masks = [
  ['01110', '11011', '11011', '11011', '11011', '11011', '01110'],
  ['00110', '01110', '00110', '00110', '00110', '00110', '11111'],
  ['11110', '00011', '00011', '01110', '11000', '11000', '11111'],
  ['11110', '00011', '00011', '01110', '00011', '00011', '11110'],
  ['11011', '11011', '11011', '11111', '00011', '00011', '00011'],
  ['11111', '11000', '11000', '11110', '00011', '00011', '11110'],
  ['01111', '11000', '11000', '11110', '11011', '11011', '01110'],
  ['11111', '00011', '00011', '00110', '00110', '01100', '01100'],
  ['01110', '11011', '11011', '01110', '11011', '11011', '01110'],
  ['01110', '11011', '11011', '01111', '00011', '00011', '11110'],
];
function stamp(pattern: string[], x: number, y: number, step: number, color: string) {
  c.fillStyle = color;
  pattern.forEach((row, j) => {
    [...row].forEach((value, i) => {
      if (value === '1') c.fillRect(x + step * i, y + step * j, step, step);
    });
  });
}
function font(dim: boolean): BitmapFontArt {
  return {
    cell: [60, 80],
    chars: '0123456789',
    draw(ch) {
      const glyph = masks[Number(ch)] ?? [];
      if (!dim) stamp(glyph, 3, 7, 11, '#1b0c35');
      stamp(glyph, 3, 2, 11, dim ? '#938567' : '#ffe9b5');
    },
  };
}
const watch = await painting('warta');
function dots(color: string) {
  c.fillStyle = color;
  c.fillRect(231, 122, 17, 17);
  c.fillRect(231, 155, 17, 17);
}
const life = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];

const ink = '#100a23';
const gold = '#ffb348';
const glint = '#fff6b8';
const { sin, cos, abs, round, hypot } = Math;
const ease = (lo: number, hi: number, t: number) => {
  const u = Math.max(0, Math.min(1, (t - lo) / (hi - lo)));
  return u * u * (3 - 2 * u);
};

// Sample each rigid plate in local coordinates on the same two-pixel grid.
// Only the joint angles and the light change. No rotated bitmap edges.
function plate(
  cx: number,
  cy: number,
  angle: number,
  range: number,
  shade: (x: number, y: number) => string | undefined,
) {
  const co = cos(angle),
    si = sin(angle);
  for (let j = -range; j <= range; j += 2) {
    for (let i = -range; i <= range; i += 2) {
      const color = shade(i * co + j * si, j * co - i * si);
      if (!color) continue;
      c.fillStyle = color;
      c.fillRect(round(cx) + i, round(cy) + j, 2, 2);
    }
  }
}

// Continue the distant ridge just behind the moving helmet and forearm.
function behindKnight() {
  const clouds = ['#745191', '#67427e', '#845393', '#945e96', '#9c6299', '#b173a0'];
  const bands = [256, 262, 266, 273, 277, 300];
  for (let x = 102; x < 184; x += 2) {
    const ridge = round(268 + (x - 102) * 0.24 + sin(x / 8) * 3);
    if (x < 162) {
      const top = x >= 118 && x < 128 ? 243 : x < 110 ? 259 : x <= 146 ? 250 : x < 156 ? 261 : 263;
      for (let y = top; y < 298; y += 2) {
        const cloud = y + 2 * sin(x / 7) + cos(x);
        const band = bands.findIndex((limit) => cloud < limit);
        const hill = y < ridge + 9 ? '#31255b' : '#2b2050';
        c.fillStyle = y >= ridge ? hill : (clouds[band] ?? hill);
        c.fillRect(x, y, 2, 2);
      }
    }
    if (x >= 138 && x < 160) {
      c.fillStyle = ink;
      c.fillRect(x, 298, 2, 41 - round((x - 138) / 4));
      for (let row = 0; row < 3; row++) {
        const y = 316 + row * 6 - round((x - 138) / 5);
        c.fillStyle = x > 154 ? '#9e5261' : x > 150 ? '#604263' : '#302440';
        c.fillRect(x, y, 2, 4);
      }
    } else if (x >= 160) {
      c.fillStyle = '#302351';
      c.fillRect(x, 316, 2, 17);
      c.fillStyle = '#432a58';
      c.fillRect(x, 326 + round(sin(x / 3) * 2), 2, 4);
    }
  }
}

function helmet(t: number) {
  // A short dip, a look up at the stars, then the weight settles forward.
  const dip = ease(0, 0.1, t) - ease(0.1, 0.22, t);
  const look = ease(0.1, 0.26, t) - ease(0.65, 0.91, t);
  const open = ease(0.19, 0.33, t) - ease(0.55, 0.66, t);
  const blink = ease(0.405, 0.438, t) - ease(0.45, 0.485, t);
  const a = 0.16 * dip - 0.18 * look;
  const cx = 128 + 13 * sin(a),
    cy = 273 - 4 * look + 2 * dip;
  plate(cx, cy, a, 34, (x, y) => {
    if (y < -21 && y > -31 && x >= -8 && x < -2) return x < -6 ? ink : x >= -4 ? glint : gold;
    const r = hypot(x, y * 1.07);
    if (x > 3 && x < 28 && y >= -10 && y < 18 && x + y * 0.65 < 34) {
      if (y > 13 || x > 25) return x > 16 ? gold : '#583d4e';
      if (y > 10) return '#251530';
      if (abs(y - 4) < 4.9 - 4.9 * blink && ((x >= 10 && x <= 14.5) || (x >= 20 && x <= 23.8))) {
        return y < 5 ? '#fffcc6' : '#ffba3f';
      }
      return ink;
    }
    if (r > 25) return;
    if (r > 22) return x - y > 16 ? glint : ink;
    if (r > 19 && x - y > 21) return gold;
    if (x < -16 && y < 8) return x < -19 ? '#76608e' : '#21173d';
    const shine = hypot((x - 7) * 0.83, y + 11);
    if (shine < 4) return glint;
    if (shine < 8) return '#ddd2e3';
    if (shine < 13) return '#aaa4c6';
    if (x < -11 || y > 14) return '#35254e';
    if (x < -7 || y > 8) return '#54416b';
    return '#796e94';
  });
  // The face guard hinges on a brass pin just below the temple.
  const hx = cx + 5 * cos(a) - 2 * sin(a),
    hy = cy + 5 * sin(a) + 2 * cos(a);
  plate(hx, hy, a - 1.18 * open, 32, (x, y) => {
    const pin = hypot(x, y);
    if (pin < 4) return pin < 2 ? glint : '#683f3d';
    if (x < -6 || x > 27 || abs(y) > (x < 14 ? 8 : 10)) return;
    if (abs(y) > (x < 14 ? 5 : 8) || x < -4) return y < 0 && x > 6 ? glint : ink;
    if (x > 14) {
      if (x > 25) return '#ffcd69';
      if (y > 6) return '#ad5338';
      if ((x < 18 || (x > 20 && x < 23)) && abs(y) < 5) return ink;
      return y > 1 ? gold : glint;
    }
    if (x > 11) return gold;
    if (y < -3) return '#f9dab5';
    return y > 2 ? '#463457' : x < 4 ? '#736284' : '#b29bb0';
  });
}

function warming(t: number) {
  const a = TAU * t;
  const lift = ease(0.06, 0.31, t) - ease(0.63, 0.87, t);
  const tilt = sin(a * 2);
  const x = 144 + lift * 4,
    y = 314 + 1.4 * tilt - lift * 2;
  const upper = 0.86 - lift * 0.7;
  const elbowX = x + 16 * cos(upper),
    elbowY = y + 16 * sin(upper);
  const lower = -0.12 - lift * (0.32 + tilt * 0.12);
  const wristX = elbowX + 17 * cos(lower),
    wristY = elbowY + 17 * sin(lower);

  // The scarf is pinned at the gorget. The wave travels down the loose fold.
  for (let i = 0; i < 38; i++) {
    const u = i / 37;
    const sx = 140 - 2 * i;
    const sy = round(303 + u * 52 + sin(9 * u - 2 * a) * (1 + u * 4) + tilt);
    const edge = round(2 * sin(u * 18 - 2 * a) + cos(u * 41));
    for (const [j, h, color] of [
      [-7, 8, '#70132c'],
      [-3, 5, '#ab1a2a'],
      [edge, 3, '#2b0f2c'],
      [edge + 3, 5, '#dd201b'],
      [edge + 7, 2, '#fa3821'],
    ] as const) {
      c.fillStyle = color;
      c.fillRect(sx, sy + j, 2, h);
    }
  }
  plate(125, 298 + tilt, 0, 38, (i, j) => {
    if (i < -31 || i > 30 || j < -12 + 0.006 * i * i || j > 11 - 0.22 * i) return;
    if (j < -8 + 0.006 * i * i || j > 8 - 0.22 * i) return ink;
    if (i > 23) return gold;
    if (j < -4 + 0.005 * i * i) return i > 3 ? '#ff6523' : '#911430';
    if (j < 1 - 0.16 * i) return '#410e2c';
    return j > 6 - 0.2 * i ? '#e32322' : '#a61523';
  });

  // Pauldron, elbow, vambrace and articulated fingers warming by the fire.
  plate(elbowX, elbowY, upper, 26, (i, j) => {
    if (i < -20 || i > 8 || abs(j) > 10 || hypot(Math.max(i, 0), j) > 11) return;
    if (abs(j) > 7 || i > 6) return ink;
    return j > 2 ? '#393052' : j < -4 ? '#e29b63' : '#81758e';
  });
  plate(elbowX, elbowY, lower, 26, (i, j) => {
    if (i < -6 || i > 19 || abs(j) > (i < 9 ? 9 : 8)) return;
    if (j > 6 || i < -4 || abs(i - 9) < 1.4) return ink;
    if (j < -6) return glint;
    if (j < -3) return '#facb7f';
    if (j > 2) return '#4f3a5c';
    return i > 10 ? gold : '#a38b98';
  });
  plate(x, y, upper - 0.86, 20, (i, j) => {
    const r = hypot(i, j);
    if (r > 15) return;
    if (r > 13) return i - j > 9 ? glint : ink;
    if (j > 5 && i < 7) return j > 9 ? '#31264b' : '#67527d';
    if (i > 7) return j < 1 ? gold : '#914732';
    if (hypot(i - 3, j + 5) < 5) return '#eadbcd';
    return i < -6 ? '#423158' : j > 1 ? '#736a95' : '#aaa1bd';
  });
  plate(wristX, wristY, lower - lift * 0.55, 22, (i, j) => {
    const thumb = hypot(i - 6, j + 6 + lift * 4);
    if (thumb < 4) return thumb > 3 ? '#6d2e33' : glint;
    const finger = Math.floor((j + 7) / 4);
    const end = 11 + lift * (9 - 2 * abs(finger - 1));
    if (i < -3 || i > end || abs(j) > 7 || i + abs(j) > end + 5) return;
    if (i < -1 || j > 6) return ink;
    if (i > end - 2.5 || j < -5) return glint;
    if (i > 6 && (j + 7) % 4 < 1.4) return '#963d2a';
    return i > 5 || j < 1 ? gold : '#94563f';
  });
}

// The visor and the tap reward share the knight's touch target, including his hand.
const tapBox: [number, number, number, number] = [84, 200, 120, 156];
export const art = {
  etch: etching(
    [
      '#7a8793',
      'M178 347 V272 H190 V253 H210 V243 H264 V253 H284 V272 H296 V347 H282 V359 H257 V369 H217 V359 H192 V347 Z M179 293 H295 M182 310 H225 V328 H249 V310 H292 M199 328 V344 M213 333 V350 M261 333 V350 M275 328 V344',
      4,
    ],
    [
      '#af763a',
      'M229 243 V225 H240 V215 H271 V221 H291 V229 H314 V245 H325 V273 H313 V260 H303 V248 H285 V238 H261 V243 M101 371 H134 V359 H116 V345 H126 V331 H137 V310 H148 V331 H160 V344 H167 V361 H152 V371 H176 M310 372 H366',
      4,
    ],
    [
      '#a19769',
      'M346 270 H376 M361 255 V285 M96 261 H115 M106 251 V271 M333 360 V321 H327 V312 H350 V321 H344 V360 L339 370 Z M318 321 H359 M339 312 V300 M333 300 H345 M134 345 H148',
      3,
    ],
  ),
  watch() {
    watch();
    behindKnight();
    dots('#ffe9b5');
  },
  flame: {
    ...cycle(24, (t) => {
      const rand = rng(43),
        a = TAU * t;
      glow(229, 345, 48 + 9 * Math.sin(a * 3), '#ff762da0');
      for (let i = 0; i < 11; i++) {
        const x = 209 + i * 4;
        const h = Math.round((1 - Math.abs(i - 5) / 6) * (9 + 4 * Math.sin(a * 3 + i * 0.7) + 4 * rand()));
        for (let j = 0; j < h; j++) {
          c.fillStyle = j < h * 0.4 ? '#ffffa3' : j < h * 0.7 ? '#ffcb42' : j < h * 0.92 ? '#ff8017' : '#f74412';
          c.fillRect(
            x + 3 * Math.round((Math.sin(0.41 * j + a * 2) * j) / 10),
            357 - j * 4 + Math.round(3 * Math.sin(i + a)),
            4,
            5,
          );
        }
      }
      for (let i = 0; i < 16; i++) {
        const u = (t + rand()) % 1;
        c.globalAlpha = Math.sin(Math.PI * u);
        c.fillStyle = i % 2 ? '#ffd150' : '#ff6119';
        c.fillRect(212 + Math.round(46 * rand() + 13 * Math.sin(u * 6 + i)), Math.round(351 - 119 * u), 3, 5);
      }
    }),
    pixel: true,
  },
  knight: { ...cycle(76, warming), pixel: true },
  visor: { ...once(54, helmet), pixel: true, crop: tapBox },
  courage: {
    crop: tapBox,
    ...once(32, (t) => {
      const x = round(168 + 12 * sin(t * Math.PI)),
        y = round(272 - t * 70);
      c.globalAlpha = ease(0, 0.18, t) - ease(0.76, 1, t);
      stamp(life, x, y + 3, 3, ink);
      stamp(life, x, y, 3, '#ff4a30');
      c.fillStyle = glint;
      c.fillRect(x + 3, y + 3, 4, 3);
    }),
    pixel: true,
  },
  lives: {
    frames: 4,
    pixel: true,
    draw(count: number) {
      for (let i = 0; i < 3; i++) stamp(life, 195 + i * 33, 437, 3.5, i < count ? '#ff4936' : '#5d435c');
    },
  },
  dim() {
    dots('#7b745f');
  },
};
export const fonts = { time: font(false), dim: font(true) };
