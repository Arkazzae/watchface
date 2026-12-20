import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { c as dial, type Paint, tech } from '@watchface/render/paint';
import { etching } from './etching.ts';

type Point = [number, number];
type Canvas = CanvasRenderingContext2D;
type KoiColor = 'jade' | 'indigo' | 'ink';

const { PI, sin, cos, hypot } = Math;
const tau = 2 * PI;
const palettes = {
  jade: {
    deep: '#031925',
    pool: '#0c6667',
    foam: '#54b1a2',
    gold: '#f7d99a',
    scale: '#ff5931',
    mark: '#b9210d',
    amber: '#ffc13a',
    shade: '#bf4a10',
    blossom: '#ffb9ab',
  },
  indigo: {
    deep: '#0c102d',
    pool: '#232464',
    foam: '#7296d9',
    gold: '#ffd8fc',
    scale: '#efafff',
    mark: '#b041ac',
    amber: '#97dcff',
    shade: '#4155b2',
    blossom: '#fdbee3',
  },
  ink: {
    deep: '#00070e',
    pool: '#061723',
    foam: '#5e7683',
    gold: '#eabe54',
    scale: '#eabe54',
    mark: '#99561d',
    amber: '#f45532',
    shade: '#771807',
    blossom: '#fff4d6',
  },
} as const;
type Palette = (typeof palettes)[KoiColor];
let paper: HTMLCanvasElement | undefined;
let previous: Palette | undefined;
const gradient = (g: CanvasGradient, ...stops: string[]) => {
  for (const [i, s] of stops.entries()) g.addColorStop(i / (stops.length - 1), s);
  return g;
};
function shape(c: Canvas, fill: Paint | null, ink?: Paint | null, w = 1) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (ink) {
    c.strokeStyle = ink;
    c.lineWidth = w;
    c.stroke();
  }
}
function dot(c: Canvas, x: number, y: number, r: number, fill: Paint | null, ink?: Paint, w?: number) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  shape(c, fill, ink, w);
}

// The vegetation is fixed throughout the loop, including the seeded glints on the water.
function pond(p: Palette) {
  if (previous === p && paper) return paper;
  paper = document.createElement('canvas');
  paper.width = paper.height = 960;
  const c = paper.getContext('2d') as Canvas;
  c.scale(2, 2);
  previous = p;
  c.fillStyle = p.deep;
  c.fillRect(0, 0, 480, 480);
  function glow(x: number, y: number, r: number, color: string) {
    c.fillStyle = gradient(c.createRadialGradient(x, y, 0, x, y, r), color, `${color.slice(0, 7)}00`);
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const [x, y, r] of [
    [169, 7, 212],
    [412, 115, 153],
    [366, 462, 218],
    [15, 312, 158],
  ] as const)
    glow(x, y, r, p.pool);
  let seed = 13;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 60; i++) {
    const a = rand() * tau,
      r = 162 + 90 * rand();
    glow(240 + r * cos(a), 240 + r * sin(a), 17 + 67 * rand(), `${i % 3 ? p.foam : p.deep}1f`);
  }
  glow(240, 240, 172, p.deep);
  glow(240, 240, 135, p.deep);
  for (const [x, y, rad] of [
    [56, 59, 94],
    [411, 397, 110],
    [-32, 259, 106],
    [505, 181, 125],
  ] as const) {
    for (let j = 0; j < 20; j++) {
      const a = rand() * tau;
      c.beginPath();
      c.arc(x, y, rad * rand() + 12, a, a + rand() * 2.9);
      shape(c, null, j % 4 ? `${p.foam}38` : `${p.gold}4f`, rand() * 0.82 + 0.36);
    }
  }
  for (let j = 0; j < 620; j++) {
    const a = rand() * tau,
      r = 98 + 145 * rand(),
      x = 240 + r * cos(a),
      y = 240 + r * sin(a);
    c.save();
    c.translate(x, y);
    c.rotate(-0.16);
    c.scale(1 + rand() * 1.7, 0.7);
    dot(c, 0, 0, 0.2 + rand() ** 4 * 1.35, j % 8 ? `${p.foam}71` : `${p.gold}bc`);
    c.restore();
  }
  function leaf(x: number, y: number, r: number, a: number) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, 0);
    for (let i = 0.18; i < tau - 0.11; i += 0.06) {
      const radius = r * (0.97 + 0.026 * sin(i * 11) + 0.018 * cos(i * 24));
      c.lineTo(radius * cos(i), radius * sin(i) * 0.89);
    }
    c.closePath();
    shape(c, gradient(c.createLinearGradient(-r, -r, r, r), p.foam, p.pool, p.deep), `${p.gold}57`, 0.8);
    for (let j = 1; j <= 16; j++) {
      const b = (j * tau) / 17;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(0.62 * r * cos(b + 0.11), 0.55 * r * sin(b + 0.11), 0.93 * r * cos(b), 0.82 * r * sin(b));
      shape(c, null, `${p.gold}46`, 0.8);
    }
    dot(c, 0, 0, r * 0.07, `${p.gold}aa`);
    for (const [u, v, b] of [
      [-8, 6, 3],
      [6, -12, 1.7],
      [-12, 11, 1.5],
    ] as const) {
      dot(c, u, v, b, `${p.deep}71`, `${p.foam}dd`, 0.7);
      dot(c, u - 0.8, v - 0.7, b * 0.42, '#ffffffcd');
    }
    c.restore();
  }
  leaf(20, 137, 42, 1.3);
  leaf(119, 28, 47, -0.25);
  leaf(33, 83, 47, 0.3);
  leaf(78, 61, 40, 2.1);
  leaf(464, 315, 38, 2);
  leaf(431, 389, 39, 4);
  leaf(362, 459, 44, -2);
  leaf(394, 426, 35, 3.8);
  leaf(27, 358, 31, 0.7);
  function lotus(x: number, y: number, size: number) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    glow(0, 0, 44, p.deep);
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 8; i++) {
        c.save();
        c.rotate((i * PI) / 4 + k * 0.45);
        const R = (30 + rand() * 8) * (1 - k * 0.27);
        c.beginPath();
        c.moveTo(0, 1);
        c.bezierCurveTo(-13, -12, -6, -R * 0.7, 0, -R);
        c.bezierCurveTo(5, -R * 0.68, 13, -12, 0, 1);
        shape(
          c,
          gradient(c.createLinearGradient(0, 0, 0, -R), k === 2 ? p.gold : p.mark, p.blossom, '#fff9e9'),
          p.blossom,
          0.5,
        );
        c.beginPath();
        c.moveTo(0, -3);
        c.quadraticCurveTo(2, -R * 0.5, 0, -R * 0.9);
        shape(c, null, '#fffdec9c', 0.75);
        c.restore();
      }
    }
    dot(c, 0, 0, 5, '#cd693a');
    for (let j = 0; j < 18; j++) {
      const a = j * 2.4,
        r = Math.sqrt(j) * 1.44;
      dot(c, r * sin(a), r * cos(a), 1.1, '#ffde84');
    }
    c.restore();
  }
  lotus(92, 88, 0.87);
  lotus(390, 398, 0.76);
  return paper;
}

function carp(c: Canvas, phase: number, p: Palette, k: number, ambient: boolean) {
  // All oscillations complete a whole number of cycles at the WebP loop boundary.
  const a = phase + 0.09 * sin(phase * 2) - 0.31 + k * PI;
  const beat = phase * 10 + k * 1.7;
  // The local frame follows the curved spine. Each fin has its own stroke.
  const spine: Point[] = [];
  for (let u = -8; u < 298; u++) {
    const ang = a - u / 175;
    const r = 173 + 4 * sin(1.6 * k + 3 * phase - u * 0.025) + (0.38 + (u * u) / 4440) * sin(beat - u * 0.034);
    spine.push([240 + r * cos(ang), 240 + r * sin(ang)]);
  }
  const P = (u: number, v: number): Point => {
    const i = Math.round(u) + 8,
      pt = spine[i] as Point,
      f = spine[i + 1] as Point,
      b = spine[i - 1] as Point;
    const dx = f[0] - b[0],
      dy = f[1] - b[1],
      m = v / hypot(dx, dy);
    return [pt[0] - dy * m, pt[1] + dx * m];
  };
  function path(q: number[], fill: Paint | null, line?: Paint | null, w?: number, close = true) {
    const at = (i: number) => P(q[i] as number, q[i + 1] as number);
    c.beginPath();
    c.moveTo(...at(0));
    for (let i = 2; i < q.length; i += 6) c.bezierCurveTo(...at(i), ...at(i + 2), ...at(i + 4));
    if (close) c.closePath();
    shape(c, fill, line, w);
  }
  const line = (q: number[], color: string, w: number) => path(q, null, color, w, false);
  const grad = (start: Point, end: Point, ...stops: string[]) =>
    gradient(c.createLinearGradient(...P(...start), ...P(...end)), ...stops);
  const tint = k ? p.amber : p.scale,
    shade = k ? p.shade : p.mark,
    cream = '#fff4d6';
  const body = [
    0, 0, 0, 14, 24, 26, 54, 30, 78, 33, 111, 25, 132, 19, 159, 12, 175, 8, 198, 7, 211, 4, 211, -4, 198, -7, 171, -8,
    152, -14, 131, -20, 108, -27, 80, -32, 54, -30, 25, -26, 0, -14, 0, 0,
  ];
  const tail = [
    185, 0, 208, 3, 226, 32, 266, 37, 278, 37, 281, 36, 286, 34, 270, 30, 246, 11, 234, 1, 253, -7, 264, -25, 285, -28,
    271, -35, 250, -36, 225, -21, 208, -10, 201, -4, 185, 0,
  ];
  if (ambient) {
    const ink = k ? `${p.gold}9a` : '#dbf4fa88';
    path(
      body
        .slice(0, 20)
        .concat(
          [
            220, 15, 243, 40, 283, 34, 269, 29, 245, 8, 234, 1, 253, -7, 264, -25, 285, -28, 258, -40, 216, -14, 198,
            -7,
          ],
          body.slice(26),
        ),
      null,
      ink,
      1.55,
    );
    for (const d of [-1, 1]) {
      line([47, d * 29, 48, d * 53, 71, d * 60, 101, d * 51, 88, d * 46, 82, d * 34, 74, d * 31], ink, 1.3);
      line([29, d * 19, 48, d * 20, 48, d * 4, 37, d * 2], ink, 1.25);
      dot(c, ...P(20, d * 16), 2.1, ink);
    }
    line([60, 0, 84, -10, 109, -10, 146, 1], ink, 1.2);
    return;
  }
  c.save();
  c.translate(5, 12);
  path(body, '#00111956');
  path(tail, '#00111944');
  c.restore();
  const fin = (base: number, end: number) =>
    grad([base, 0], [end, 0], `${shade}c4`, `${tint}cf`, `${cream}a5`, `${cream}39`);
  path(tail, fin(198, 281), `${cream}bb`, 1.05);
  c.save();
  c.clip();
  for (const d of [-1, 1]) {
    for (let j = 0; j < 13; j++) {
      const f = j / 13;
      line(
        [198, d * 4, 223, d * (7 + 14 * f), 238 + f * 10, d * (5 + 24 * f), 235 + f * 48, d * (2 + 28 * f)],
        j % 3 ? `${cream}96` : `${shade}8a`,
        j % 3 ? 0.77 : 1.6,
      );
    }
  }
  c.restore();
  for (const d of [-1, 1]) {
    const A = 5 * sin(phase * 7 + k * 1.16 + d),
      B = 3 * cos(phase * 9 + k * 1.56);
    for (const [u, v, len, H] of [
      [117, 16, 45, 19 + B],
      [42, 23, 59, 29 + A],
    ] as const) {
      path(
        [
          u,
          d * v,
          u - 1,
          d * (v + 13),
          u + 16,
          d * (v + H + 6),
          u + len,
          d * (v + H - 3),
          u + len - 17,
          d * (v + H - 14),
          u + len - 22,
          d * (v - 2),
          u,
          d * v,
        ],
        fin(u, u + len),
        `${cream}cc`,
        1,
      );
      c.save();
      c.clip();
      for (let j = 1; j < 10; j++) {
        const f = j / 10;
        line(
          [
            u + 4,
            d * v,
            u + 4 + f * 12,
            d * (v + 13),
            u + 16 + f * 11,
            d * (v + H * (1 - f * 0.41)),
            u + len - 2,
            d * (v + H - 3 - f * 6),
          ],
          `${cream}95`,
          0.77,
        );
      }
      c.restore();
    }
  }
  path(
    body,
    grad(
      [74, -35],
      [74, 36],
      k ? shade : '#c28c68',
      k ? tint : '#ffe9ca',
      k ? '#ffe696' : '#fffff7',
      k ? tint : '#ffebdf',
      k ? shade : '#b99e8e',
    ),
    `${cream}b0`,
    0.85,
  );
  c.save();
  c.clip();
  path([166, -13, 189, -3, 182, 5, 170, 11, 218, 14, 230, -10, 166, -13], grad([176, 0], [205, 0], `${tint}00`, tint));
  if (!k) {
    const red = grad([74, -31], [74, 33], shade, tint, tint, shade);
    path([8, 3, 2, -18, 35, -20, 35, -4, 40, 13, 13, 18, 8, 3], red);
    path(
      [
        41, -26, 42, -12, 56, -17, 50, -6, 50, 5, 63, 7, 66, 2, 81, 1, 67, 17, 84, 21, 92, 26, 107, 6, 97, -3, 92, -7,
        107, -13, 102, -24, 87, -41, 70, -26, 62, -34, 50, -36, 49, -29, 41, -26,
      ],
      red,
    );
    path([38, 24, 42, 14, 59, 11, 61, 24, 73, 28, 72, 37, 75, 42, 51, 43, 32, 30, 38, 24], red);
    path(
      [
        107, 15, 113, 8, 105, -3, 119, -3, 141, -4, 132, 8, 150, 7, 168, 18, 144, 31, 133, 30, 114, 32, 102, 25, 107,
        15,
      ],
      red,
    );
    path(
      [
        138, -21, 148, -12, 133, -4, 152, -6, 162, 2, 160, -3, 166, 2, 178, 6, 179, -10, 181, -14, 170, -24, 160, -20,
        138, -21,
      ],
      red,
    );
    for (const [x, y, r] of [
      [40, 4, 2],
      [65, -1, 4],
      [112, -15, 5],
      [107, -11, 2],
      [158, 6, 2],
      [183, 0, 4],
      [187, 5, 3],
    ] as const)
      dot(c, ...P(x, y), r, tint);
  }
  for (let i = 0; i < 21; i++) {
    const u = 41 + i * 7;
    for (let j = -4; j <= 4; j++) {
      const v = (j + (i % 2) * 0.5) * 6.8;
      if (Math.abs(v) > 30 - (u - 80) * 0.2) continue;
      if (k && sin(i * 2.34 + j * 9.1) > 0.38) dot(c, ...P(u + 2, v), 3.35, `${shade}7d`);
      line([u, v - 3.5, u + 6, v - 3.5, u + 6, v + 3.5, u, v + 3.5], i % 4 ? '#fffbd76a' : '#5f260d47', 0.8);
    }
  }
  c.restore();
  const wave = 3 * sin(beat - 0.8);
  path(
    [61, 0, 78, wave + 4, 94, 5, 120, 0, 128, -1, 142, -1, 150, 2, 127, -9 + wave, 77, -14, 61, 0],
    grad([70, 0], [143, 0], `${cream}df`, `${tint}ad`, `${cream}70`),
    `${cream}bc`,
    1.04,
  );
  c.save();
  c.clip();
  line([54, 0, 77, -1, 120, -1, 151, 1], `${cream}ce`, 1.45);
  for (let j = 0; j < 15; j++) {
    const u = 65 + 4 * j;
    line([u, 0, u + 4, -4, u + 9, -6, u + 16, -6 + wave * 0.4 + j * 0.18], `${cream}aa`, 0.84);
  }
  c.restore();
  for (const d of [-1, 1]) {
    line([24, d * 22, 40, d * 22, 47, d * 12, 34, d * 6], `${shade}99`, 1.25);
    line([25, d * 23, 40, d * 23, 47, d * 14, 37, d * 8], cream, 1.12);
    line([4, d * 8, -3, d * 13, 1, d * 22, 10, d * 25], `${cream}d0`, 1.1);
    dot(c, ...P(21, d * 17), 4.6, shade);
    dot(c, ...P(21, d * 17), 3.65, '#131416', cream, 0.88);
    dot(c, ...P(20, d * 16), 1.35, '#fff');
    dot(c, ...P(9, d * 10), 1.36, shade);
  }
  line([3, -5, 2, -3, 2, 3, 3, 5], `${shade}ab`, 1.07);
  line([12, -5, 16, -11, 26, -11, 28, -10], '#fffae39c', 1.6);
}

function water(c: Canvas, phase: number, p: Palette) {
  for (let i = 1; i <= 38; i++) {
    const a = i * 10.17 + 0.085 * sin(phase),
      r = 115 + 103 * sin(i * 10.4) ** 2;
    const x = 240 + r * cos(a),
      y = 240 + r * sin(a) + 5 * sin(3 * phase + i);
    const alpha = 0.5 + 0.4 * cos(phase * 5 + i * 3.1);
    c.globalAlpha = alpha;
    if (i % 5 === 0) {
      c.save();
      c.translate(x, y);
      c.rotate(i + sin(phase + i));
      c.beginPath();
      c.moveTo(0, 6);
      c.bezierCurveTo(-7, -3, -3, -6, 0, -5);
      c.bezierCurveTo(5, -8, 4, 3, 0, 6);
      shape(c, p.blossom);
      c.restore();
    } else if (i % 3 === 0) {
      dot(c, x, y, 3 + (i % 4), null, '#dbfeff7f', 1.1);
      dot(c, x - 1, y - 2, 1.1, '#fff');
    } else dot(c, x, y, 0.6 + (i % 3) * 0.65, p.gold);
  }
  c.globalAlpha = 1;
}

// Render frames 0..239 on a 960 px canvas clipped to a circle on black.
// Downsample each frame to 288 px with high quality smoothing. Encode
// full replacement WebP frames at 12 fps, quality 0.94, looping forever.
export function swim(c: Canvas, color: KoiColor, frame: number, ambient = false) {
  const p = palettes[color];
  const phase = (tau * (frame % 240)) / 240;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (!ambient) c.drawImage(pond(p), 0, 0, 480, 480);
  carp(c, phase, p, 0, ambient);
  carp(c, phase, p, 1, ambient);
  if (!ambient) water(c, phase, p);
  c.restore();
}

// The watch reports a tap anywhere in the sequence's crop. Rings spread
// from the lotus beneath the time while the fish keep swimming underneath.
function ripple(c: Canvas, p: Palette, frame: number) {
  const t = (frame + 1) / 17;
  c.save();
  c.translate(240, 313);
  for (let j = 0; j < 3; j++) {
    const u = (t - 0.105 * j) / 0.79;
    if (u <= 0 || u >= 1) continue;
    const r = 6 + 177 * u;
    c.globalAlpha = 0.88 * (1 - u) ** 1.55;
    dot(c, 0, 0, r, null, p.gold, 2.65 - u * 1.5);
    dot(c, 0, 0, r + 5, null, '#c7ffff', 1.18);
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 + 0.3 * j + u;
      c.beginPath();
      c.arc(0, 0, r + 2, a, a + 0.26);
      shape(c, null, '#f1ffff', 1.65);
    }
  }
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4,
      tide = Math.min(t * 1.42, 1);
    const r = 14 + (41 + 55 * (sin(i * 4.6) + 1)) * (1 - (1 - tide) ** 2);
    c.globalAlpha = 0.94 * (1 - tide);
    const x = r * cos(a),
      y = r * sin(a) - 18 * sin(tide * PI);
    dot(c, x, y, 1 + (i % 4), `${p.foam}99`, '#dcffff', 1);
    dot(c, x - 0.7, y - 0.8, 0.8, '#fff');
  }
  c.restore();
}

function crest(c: Canvas, p: Palette) {
  c.save();
  c.lineCap = 'round';
  c.translate(240, 320);
  for (let j = -2; j <= 2; j++) {
    c.save();
    c.rotate(j * 0.67);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(-10, -12, 0, -23);
    c.quadraticCurveTo(10, -12, 0, 0);
    shape(c, j === 0 ? p.gold : null, p.gold, 1.62);
    c.restore();
  }
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(d * 34, -4);
    c.lineTo(d * 57, -4);
    shape(c, null, `${p.gold}9c`, 1.44);
    dot(c, d * 62, -4, 1.66, p.gold);
  }
  c.restore();
}

function numerals(ambient: boolean): BitmapFontArt {
  return {
    cell: [56, 84],
    chars: '0123456789',
    draw(ch) {
      dial.font = `700 91px ${tech}`;
      dial.textAlign = 'center';
      dial.textBaseline = 'alphabetic';
      if (ambient) {
        dial.strokeStyle = '#eee4c6';
        dial.lineWidth = 1.5;
        dial.strokeText(ch, 28, 73, 51);
      } else {
        dial.fillStyle = '#fff9e7';
        dial.fillText(ch, 28, 73, 51);
      }
    },
  };
}

export function koi(color: KoiColor): FaceArt {
  const p = palettes[color];
  return {
    art: {
      etch: etching([
        p.gold,
        'M92 101 C61 76 56 113 99 118 C140 123 161 105 145 95 M88 135 Q111 142 134 132 M100 92 Q111 68 117 92 Q121 107 109 107 Q95 106 100 92Z',
      ]),
      poster: { crop: [0, 0, 480, 480], draw: () => swim(dial, color, 0) },
      ripples: { crop: [0, 0, 480, 480], frames: 17, draw: (frame) => ripple(dial, p, frame) },
      detail() {
        for (const y of [228, 254]) dot(dial, 240, y, 4.6, p.gold);
        crest(dial, p);
      },
      outline() {
        swim(dial, color, 0, true);
        for (const y of [228, 254]) dot(dial, 240, y, 4.6, '#ddc492');
      },
    },
    fonts: { dial: numerals(false), dim: numerals(true) },
  };
}
