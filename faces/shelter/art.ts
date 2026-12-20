// Shelter: a wrist terminal with a green phosphor tube. The whole dial is the tube face.
// Everything is set on one raster, a scanline every 5 px, bent by the curve of the tube, drawn as
// beam strips that widen with brightness and bloomed from a blurred copy of the same strips.
// The watch only stacks images, so every lit part is baked as light on black: alpha is the
// brightest channel, which composes over the black tube the way light adds.

import type { FaceArt } from '@watchface/render';
import { at, box, c, dial, radial, scale, setContext } from '@watchface/render/paint';

/** Barrel strength of the tube and the scanline pitch. */
const K = 0.11;
const PITCH = 5;

/** A lit run on one scanline: x, top of the scanline, width, intensity 0 to 1. */
type Seg = [number, number, number, number];

/** Where a point of the flat picture lands on the curved tube, the local scale, and r². */
function warp(u: number, v: number): [number, number, number, number] {
  const dx = (u - 240) / 240;
  const dy = (v - 240) / 240;
  const r2 = dx * dx + dy * dy;
  const f = 1 - K * r2;
  return [240 + dx * 240 * f, 240 + dy * 240 * f, 1 - 2 * K * r2, r2];
}

// 5 by 7 terminal lettering, our own grid. Rows run top to bottom, five cells each.
const LETTERS: Record<string, string> = {
  A: '.111.1...11...1111111...11...11...1',
  B: '1111.1...11...11111.1...11...11111.',
  C: '.111.1...11....1....1....1...1.111.',
  D: '1111.1...11...11...11...11...11111.',
  E: '111111....1....1111.1....1....11111',
  F: '111111....1....1111.1....1....1....',
  G: '.111.1...11....1.1111...11...1.1111',
  H: '1...11...11...1111111...11...11...1',
  I: '.111...1....1....1....1....1...111.',
  J: '..111...1....1....1....1.1..1..11..',
  K: '1...11..1.1.1..11...1.1..1..1.1...1',
  L: '1....1....1....1....1....1....11111',
  M: '1...111.111.1.11.1.11...11...11...1',
  N: '1...11...111..11.1.11..111...11...1',
  O: '.111.1...11...11...11...11...1.111.',
  P: '1111.1...11...11111.1....1....1....',
  Q: '.111.1...11...11...11.1.11..1..11.1',
  R: '1111.1...11...11111.1.1..1..1.1...1',
  S: '.11111....1.....111.....1....11111.',
  T: '11111..1....1....1....1....1....1..',
  U: '1...11...11...11...11...11...1.111.',
  V: '1...11...11...11...11...1.1.1...1..',
  W: '1...11...11...11.1.11.1.11.1.1.1.1.',
  X: '1...11...1.1.1...1...1.1.1...11...1',
  Y: '1...11...1.1.1...1....1....1....1..',
  Z: '11111....1...1...1...1...1....11111',
  0: '.111.1...11..111.1.111..11...1.111.',
  1: '..1...11....1....1....1....1...111.',
  2: '.111.1...1....1...1...1...1...11111',
  3: '11111...1...1.....1....11...1.111.',
  4: '...1...11..1.1.1..1.11111...1....1.',
  5: '111111....1111.....1....11...1.111.',
  6: '..11..1...1....1111.1...11...1.111.',
  7: '11111....1...1...1...1....1....1...',
  8: '.111.1...11...1.111.1...11...1.111.',
  9: '.111.1...11...1.1111....1...1..11..',
  '%': '11...11..1...1...1...1...1..11...11',
  '/': '....1...1....1...1...1....1...1....',
  ':': '......11...11.......11...11........',
  '-': '...............11111...............',
  '°': '.11..1..1.1..1..11................',
  '.': '.........................11...11...',
  ',': '....................11...11....1...',
  Ł: '1....1....1.1..11...1....1....11111',
  Ø: '.11111..111.1.11.1.11.1.111..11111.',
  ' ': '...................................',
};
// Marks above (row -2, a few use -3) or below (rows 7 and 8) the letter, for day and month names.
// One row where it can be, so the marks keep clear of the clock above.
const MARKS: Record<string, [number, string][]> = {
  acute: [[-2, '...11']],
  grave: [[-2, '11...']],
  circumflex: [[-2, '.111.']],
  tilde: [[-2, '.1.11']],
  diaeresis: [[-2, '.1.1.']],
  dot: [[-2, '..1..']],
  caron: [
    [-3, '.1.1.'],
    [-2, '..1..'],
  ],
  ring: [
    [-3, '..1..'],
    [-2, '.1.1.'],
  ],
  ogonek: [
    [7, '...1.'],
    [8, '....1'],
  ],
  cedilla: [
    [7, '..1..'],
    [8, '.11..'],
  ],
};
const MARKED: Record<string, [string, keyof typeof MARKS]> = {
  À: ['A', 'grave'],
  Á: ['A', 'acute'],
  Â: ['A', 'circumflex'],
  Ã: ['A', 'tilde'],
  Ä: ['A', 'diaeresis'],
  Å: ['A', 'ring'],
  Ą: ['A', 'ogonek'],
  Ć: ['C', 'acute'],
  Č: ['C', 'caron'],
  Ç: ['C', 'cedilla'],
  Ď: ['D', 'caron'],
  È: ['E', 'grave'],
  É: ['E', 'acute'],
  Ê: ['E', 'circumflex'],
  Ë: ['E', 'diaeresis'],
  Ę: ['E', 'ogonek'],
  Ě: ['E', 'caron'],
  Ì: ['I', 'grave'],
  Í: ['I', 'acute'],
  Î: ['I', 'circumflex'],
  Ï: ['I', 'diaeresis'],
  Ń: ['N', 'acute'],
  Ň: ['N', 'caron'],
  Ñ: ['N', 'tilde'],
  Ò: ['O', 'grave'],
  Ó: ['O', 'acute'],
  Ô: ['O', 'circumflex'],
  Õ: ['O', 'tilde'],
  Ö: ['O', 'diaeresis'],
  Ř: ['R', 'caron'],
  Ś: ['S', 'acute'],
  Š: ['S', 'caron'],
  Ť: ['T', 'caron'],
  Ù: ['U', 'grave'],
  Ú: ['U', 'acute'],
  Û: ['U', 'circumflex'],
  Ü: ['U', 'diaeresis'],
  Ů: ['U', 'ring'],
  Ý: ['Y', 'acute'],
  Ÿ: ['Y', 'diaeresis'],
  Ź: ['Z', 'acute'],
  Ż: ['Z', 'dot'],
  Ž: ['Z', 'caron'],
};

/** Rows of a letter as [row, five cells], marks included. */
function letterRows(ch: string): [number, string][] {
  const mark = MARKED[ch];
  const base = LETTERS[mark ? mark[0] : ch] ?? (LETTERS[' '] as string);
  const rows: [number, string][] = Array.from({ length: 7 }, (_, r) => [r, base.slice(r * 5, r * 5 + 5)]);
  return mark ? [...rows, ...(MARKS[mark[1]] ?? [])] : rows;
}

/** Lettering as beam runs, `cw` px per cell, top of row 0 at y. */
function lettering(out: Seg[], str: string, x: number, y: number, I: number, cw = 4) {
  [...str].forEach((ch, k) => {
    for (const [r, row] of letterRows(ch)) {
      let run = -1;
      for (let q = 0; q <= 5; q++) {
        const on = q < 5 && row[q] === '1';
        if (on && run < 0) run = q;
        if (!on && run >= 0) {
          out.push([x + k * cw * 6 + run * cw, y + r * PITCH, (q - run) * cw, I]);
          run = -1;
        }
      }
    }
  });
}

// 6 by 10 clock digits with one-cell strokes.
const DIGITS: Record<string, string[]> = {
  0: ['.1111.', '1....1', '1....1', '1....1', '1....1', '1....1', '1....1', '1....1', '1....1', '.1111.'],
  1: ['...1..', '..11..', '.1.1..', '...1..', '...1..', '...1..', '...1..', '...1..', '...1..', '.11111'],
  2: ['.1111.', '1....1', '.....1', '.....1', '....1.', '...1..', '..1...', '.1....', '1.....', '111111'],
  3: ['111111', '....1.', '...1..', '..1...', '.1111.', '.....1', '.....1', '.....1', '1....1', '.1111.'],
  4: ['....1.', '...11.', '..1.1.', '.1..1.', '1...1.', '1...1.', '111111', '....1.', '....1.', '....1.'],
  5: ['111111', '1.....', '1.....', '11111.', '.....1', '.....1', '.....1', '.....1', '1....1', '.1111.'],
  6: ['..111.', '.1....', '1.....', '1.....', '11111.', '1....1', '1....1', '1....1', '1....1', '.1111.'],
  7: ['111111', '.....1', '....1.', '....1.', '...1..', '...1..', '..1...', '..1...', '..1...', '..1...'],
  8: ['.1111.', '1....1', '1....1', '1....1', '.1111.', '1....1', '1....1', '1....1', '1....1', '.1111.'],
  9: ['.1111.', '1....1', '1....1', '1....1', '1....1', '.11111', '.....1', '.....1', '....1.', '.111..'],
};
// Drawn 12 rows tall: two straight rows of each digit are doubled, so strokes stay one cell wide.
const DOUBLED: Record<string, number[]> = {
  0: [3, 6],
  1: [4, 6],
  2: [2, 3],
  3: [5, 7],
  4: [5, 8],
  5: [1, 5],
  6: [3, 6],
  7: [1, 8],
  8: [2, 6],
  9: [2, 6],
};
const DIGIT_CELL = 11;
/** Left edge of each clock digit and the top of the clock, in the flat picture. */
const CLOCK_X = [68, 146, 268, 346];
const CLOCK_Y = 134;
/** The Plain layout sets the clock a little higher. */
const PLAIN_LIFT = 4;

function clockDigit(out: Seg[], ch: string, x: number, y: number) {
  const rows: string[] = [];
  (DIGITS[ch] ?? []).forEach((row, r) => {
    rows.push(row);
    if (DOUBLED[ch]?.includes(r)) rows.push(row);
  });
  rows.forEach((row, r) => {
    let run = -1;
    for (let q = 0; q <= 6; q++) {
      const on = q < 6 && row[q] === '1';
      if (on && run < 0) run = q;
      if (!on && run >= 0) {
        for (const s of [0, 1]) out.push([x + run * DIGIT_CELL, y + r * 10 + s * PITCH, (q - run) * DIGIT_CELL, 1]);
        run = -1;
      }
    }
  });
}
function colon(out: Seg[], y: number) {
  for (const r of [3, 8]) for (const s of [0, 1]) out.push([235, y + r * 10 + s * PITCH, 10, 1]);
}

// The walker, a figure of a few cells.
const WALKER: Record<string, string[]> = {
  stand: ['..1..', '.111.', '1.1.1', '..1..', '..1..', '.1.1.', '.1.1.', '.1.1.'],
  walkA: ['..1..', '.111.', '1.1.1', '..1..', '..1..', '.1.1.', '1...1', '1...1'],
  walkB: ['..1..', '.111.', '.11.1', '..1..', '..1..', '..1..', '.1.1.', '.1..1'],
  rest: ['.....', '.....', '.1...', '111..', '.1...', '.1...', '.11..', '.1111'],
};
/** The walker is baked halfway along the ground; the watch moves it with the step count. */
const WALKER_X = 220;
const WALKER_Y = 270;
function walker(out: Seg[], pose: string) {
  (WALKER[pose] ?? []).forEach((row, r) => {
    for (let q = 0; q < row.length; q++) {
      if (row[q] === '1') for (const s of [0, 1]) out.push([WALKER_X + q * 8, WALKER_Y + (r * 2 + s) * PITCH, 8, 1]);
    }
  });
}

/** Battery cell outline and the header rule, the parts that never change. */
function header(out: Seg[]) {
  cell(out, 150);
  out.push([140, 120, 200, 0.45]);
}

function cell(out: Seg[], x: number) {
  const y = 76;
  out.push([x, y, 52, 0.55], [x, y + 30, 52, 0.55]);
  for (let r = 1; r < 6; r++) out.push([x, y + r * 5, 3, 0.55], [x + 49, y + r * 5, 3, 0.55]);
  for (let r = 2; r < 5; r++) out.push([x + 52, y + r * 5, 4, 0.55]);
}
function batteryBars(out: Seg[], bars: number, x = 150) {
  for (let i = 0; i < bars; i++) for (let r = 1; r < 6; r++) out.push([x + 5 + i * 4.4, 76 + r * 5, 3.2, 0.9]);
}

// Small alignment marks from a CRT test raster surround the four clock digits.
// Keep them on the same curved scanlines as the phosphor and its reflections.
function brackets(out: Seg[]) {
  for (const side of [-1, 1]) {
    const x = 240 + side * 188;
    const left = side === 1 ? x - 20 : x;
    for (const [y, dy] of [
      [121, 5],
      [261, -5],
    ] as const) {
      out.push([left, y, 25, 0.5]);
      for (let j = 1; j <= 4; j++) out.push([x, y + dy * j, 5, 0.55 - 0.06 * j]);
    }
    out.push([x - 3, 191, 11, 0.48], [x, 186, 5, 0.23], [x, 196, 5, 0.23]);
  }
}

/** One heartbeat as a function of seconds since it started. */
function beat(dt: number) {
  const b = (c0: number, w: number, a: number) => a * Math.exp(-(((dt - c0) / w) ** 2));
  return b(0.08, 0.035, 0.14) + b(0.17, 0.012, -0.2) + b(0.2, 0.014, 1) + b(0.235, 0.014, -0.35) + b(0.42, 0.06, 0.28);
}
const TRACE = { x: 112, y: 262, w: 160, h: 60, span: 3 };
/** The second the preview shows; the traces are written as the design draws them then. */
const TRACE_SECOND = 36;
/**
 * The heart trace with the beam at one of three places in its sweep. With `bpm` 0 the line is
 * flat. Older parts of the sweep fade, so the trace is darkest just ahead of the beam.
 */
function trace(out: Seg[], bpm: number, phase: number) {
  const { x: x0, y: y0, w, h, span } = TRACE;
  const s = TRACE_SECOND + phase;
  const P = 60 / Math.max(30, Math.min(220, bpm || 60));
  const head = ((s % span) / span) * w;
  const cells: Record<number, [number, number][]> = {};
  let prev: number | null = null;
  for (let x = 0; x < w; x += 2) {
    const age = (((((head - x) / w) % 1) + 1) % 1) * span;
    const tau = s - age;
    const dt = ((tau % P) + P) % P;
    const y = Math.round((y0 + h * 0.7 - (bpm ? beat(dt) : 0) * h * 0.85) / PITCH) * PITCH;
    const I = age < 0.06 ? 1 : Math.max(0.12, Math.exp(-age * 0.9));
    const a = prev === null ? y : Math.min(prev, y);
    const b = prev === null ? y : Math.max(prev, y);
    for (let yy = a; yy <= b; yy += PITCH) {
      const row = cells[yy] ?? [];
      row.push([x, I]);
      cells[yy] = row;
    }
    prev = Math.abs(x - head) < 2 ? null : y;
  }
  for (const [key, row] of Object.entries(cells)) {
    row.sort((p, q) => p[0] - q[0]);
    let [st, Is] = row[0] as [number, number];
    let en = st;
    for (let k = 1; k <= row.length; k++) {
      const next = row[k];
      if (next && next[0] - en <= 2) {
        en = next[0];
        Is = Math.max(Is, next[1]);
        continue;
      }
      out.push([x0 + st - 0.7, Number(key), en - st + 4, Is]);
      if (next) [st, Is] = next;
      en = st;
    }
  }
}

const STEPS_BAR = { x: 130, y: 346, w: 220 };
function stepsBar(out: Seg[], from: number, to: number, I: number) {
  for (const s of [0, 1]) out.push([STEPS_BAR.x + from, STEPS_BAR.y + s * PITCH, to - from, I]);
}

/** A blank canvas like the one the current art draws on, with the same transform. */
function blank(black = false) {
  const cv = document.createElement('canvas');
  cv.width = c.canvas.width;
  cv.height = c.canvas.height;
  const g = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  if (black) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, cv.width, cv.height);
  }
  g.setTransform(c.getTransform());
  return g;
}
/** Runs `fn` on a blank canvas instead of the current one. */
function aside(fn: () => void, black = false) {
  const outer = c;
  const g = blank(black);
  setContext(g);
  try {
    fn();
  } finally {
    setContext(outer);
  }
  return g;
}
/** Draws `fn` on black and keeps it as light: alpha is the brightest channel. */
function lightOf(fn: () => void) {
  const g = aside(fn, true);
  const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = Math.max(d[i] as number, d[i + 1] as number, d[i + 2] as number);
    if (a) {
      d[i] = ((d[i] as number) * 255) / a;
      d[i + 1] = ((d[i + 1] as number) * 255) / a;
      d[i + 2] = ((d[i + 2] as number) * 255) / a;
    }
    d[i + 3] = a;
  }
  g.putImageData(img, 0, 0);
  return g;
}
/** Draws a canvas from `blank` onto the current one, pixel for pixel. */
function put(g: CanvasRenderingContext2D) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(g.canvas, 0, 0);
  c.restore();
}
const light = (fn: () => void) => put(lightOf(fn));

const bloomA = document.createElement('canvas');
const bloomB = document.createElement('canvas');
bloomA.width = bloomA.height = bloomB.width = bloomB.height = 160;

/** Bloom of the design: a tight glow and a wide haze, each as [blur on the 1/3 copy, strength]. */
const GLOW: [number, number] = [1.5, 0.55];
const HAZE: [number, number] = [6, 0.35];

interface BeamOptions {
  /** Which parts of the bloom to draw. */
  bloom?: [number, number][];
  /** A box in face pixels: the bloom fades out at its edges, so a cell does not end in a hard line. */
  fade?: [number, number, number, number];
  /**
   * The letter pitch: bloom that would fall on the neighbouring letters is folded back into the
   * cell instead. The neighbours do the same, so a line gets about the glow it has as a whole.
   */
  wrap?: number;
}

/**
 * Beam strips, each one bent strip that is wider where it is brighter, then bloom from a
 * blurred low-resolution copy.
 */
function beam(segs: Seg[], { bloom = [GLOW, HAZE], fade, wrap = 0 }: BeamOptions = {}) {
  strips(segs);
  glow(segs, bloom, fade, wrap);
}
function strips(segs: Seg[]) {
  for (const [x, y, w, I] of segs) {
    const n = Math.max(1, Math.ceil(w / 12));
    const top: number[] = [];
    const bot: number[] = [];
    let sum = 0;
    for (let k = 0; k <= n; k++) {
      const [X, Y, q, r2] = warp(x + (w * k) / n, y + PITCH / 2);
      const L = I * (1 - 0.55 * Math.min(1, r2) ** 1.1);
      const hh = PITCH * q * (0.36 + 0.52 * L);
      top.push(X, Y - hh / 2);
      bot.unshift(X, Y + hh / 2);
      sum += L;
    }
    const L = sum / (n + 1);
    const g = Math.round(150 + 105 * L);
    const r = Math.round(55 + 140 * L * L);
    const b = Math.round(45 + 105 * L * L);
    c.beginPath();
    for (let k = 0; k < top.length; k += 2) c.lineTo(top[k] as number, top[k + 1] as number);
    for (let k = 0; k < bot.length; k += 2) c.lineTo(bot[k] as number, bot[k + 1] as number);
    c.closePath();
    c.fillStyle = `rgba(${r},${g},${b},${(0.3 + 0.7 * L).toFixed(3)})`;
    c.fill();
    if (L > 0.55) {
      c.beginPath();
      for (let k = 0; k <= n; k++) {
        const [X, Y] = warp(x + (w * k) / n, y + PITCH / 2);
        c.lineTo(X, Y);
      }
      c.lineWidth = PITCH * 0.28;
      c.strokeStyle = `rgba(230,255,215,${((L - 0.55) * 0.9).toFixed(3)})`;
      c.stroke();
    }
  }
}
function glow(segs: Seg[], bloom: [number, number][], fade?: [number, number, number, number], wrap = 0) {
  const a = bloomA.getContext('2d') as CanvasRenderingContext2D;
  const b = bloomB.getContext('2d') as CanvasRenderingContext2D;
  a.setTransform(1, 0, 0, 1, 0, 0);
  a.clearRect(0, 0, 160, 160);
  a.fillStyle = 'rgb(95,255,90)';
  for (const [x, y, w, I] of segs) {
    const [X, Y, q, r2] = warp(x + w / 2, y + 2.5);
    a.globalAlpha = I * (1 - 0.5 * Math.min(1, r2));
    a.fillRect((X - (w * q) / 2) / 3, (Y - 2.5) / 3, (w * q) / 3, 5 / 3);
  }
  a.globalAlpha = 1;
  const glow = blank();
  {
    const g = glow;
    g.globalCompositeOperation = 'lighter';
    for (const [blur, alpha] of bloom) {
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.clearRect(0, 0, 160, 160);
      b.filter = `blur(${blur}px)`;
      b.drawImage(bloomA, 0, 0);
      b.filter = 'none';
      g.globalAlpha = alpha;
      for (let k = wrap ? -3 : 0; k <= (wrap ? 3 : 0); k++) g.drawImage(bloomB, k * wrap, 0, 480, 480);
    }
    if (fade) {
      const [x0, y0, x1, y1] = fade;
      const e = 4;
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-in';
      // Folded glow only dips a little at the cell edges, which softens the ends of a line.
      const side = wrap ? '#000a' : '#0000';
      const h = g.createLinearGradient(x0, 0, x1, 0);
      h.addColorStop(0, side);
      h.addColorStop(e / (x1 - x0), '#000f');
      h.addColorStop(1 - e / (x1 - x0), '#000f');
      h.addColorStop(1, side);
      g.fillStyle = h;
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      const v = g.createLinearGradient(0, y0, 0, y1);
      v.addColorStop(0, '#0000');
      v.addColorStop(e / (y1 - y0), '#000f');
      v.addColorStop(1 - e / (y1 - y0), '#000f');
      v.addColorStop(1, '#0000');
      g.fillStyle = v;
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'lighter';
  c.drawImage(glow.canvas, 0, 0);
  c.restore();
}
const lit = (segs: Seg[]) => light(() => beam(segs));
const build = (fn: (out: Seg[]) => void) => {
  const out: Seg[] = [];
  fn(out);
  return out;
};

/** The scanlines of the tube, bent like the picture. */
function rasterLines(width: number, color: string) {
  c.beginPath();
  for (let v = 20; v <= 460; v += PITCH) {
    for (let u = 10; u <= 470; u += 20) {
      const [X, Y] = warp(u, v + 2.5);
      if (u === 10) c.moveTo(X, Y);
      else c.lineTo(X, Y);
    }
  }
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

/** The unlit tube: true black with the raster bent like the picture, and a burnt-in header. */
function tube() {
  c.save();
  c.globalAlpha = 0.32;
  rasterLines(1, '#0f2616');
  c.restore();
  c.save();
  c.globalAlpha = 0.55;
  c.fillStyle = '#1c2a14';
  for (const [x, y, w] of build(header)) {
    const n = Math.max(1, Math.ceil(w / 10));
    const pw = w / n;
    for (let k = 0; k < n; k++) {
      const [X, Y, q] = warp(x + pw * (k + 0.5), y + 2.5);
      c.fillRect(X - (pw * q) / 2 - 0.5, Y - 2.6 * q, pw * q + 1, 5.2 * q);
    }
  }
  c.restore();
}

/**
 * Thick curved glass: the edge falls off, and one soft window is reflected. It darkens what is
 * under it and adds a little light, so the reflection is kept as light over the darkening.
 */
function glass() {
  const shade = aside(() =>
    dial(240, radial(240, 240, 240, '#00000000', '#00000000', '#00000000', '#00000040', '#000000b0')),
  );
  const shine = lightOf(() => {
    c.save();
    c.filter = `blur(${40 * scale()}px)`;
    c.globalAlpha = 0.09;
    at(150, 118, -14, () => {
      box(-70, -46, 64, 40, 8, '#e8fff0');
      box(4, -46, 64, 40, 8, '#e8fff0');
      box(-70, 4, 64, 40, 8, '#e8fff0');
      box(4, 4, 64, 40, 8, '#e8fff0');
    });
    c.restore();
    c.save();
    c.globalAlpha = 0.06;
    c.globalCompositeOperation = 'screen';
    dial(240, radial(170, 140, 200, '#c8ffd8', '#00000000'));
    c.restore();
    // The reflection lies on the scanlines only, so the tube stays true black between them.
    c.save();
    c.globalCompositeOperation = 'destination-in';
    rasterLines(2.6, '#000');
    c.restore();
  });
  const { width, height } = shade.canvas;
  const sd = shade.getImageData(0, 0, width, height);
  const ld = shine.getImageData(0, 0, width, height).data;
  const d = sd.data;
  for (let i = 0; i < d.length; i += 4) {
    const la = ld[i + 3] as number;
    const a = Math.max(d[i + 3] as number, la);
    // Where the reflection is stronger than the shade it darkens a little more than the design.
    const k = a ? la / a : 0;
    d[i] = (ld[i] as number) * k;
    d[i + 1] = (ld[i + 1] as number) * k;
    d[i + 2] = (ld[i + 2] as number) * k;
    d[i + 3] = a;
  }
  shade.putImageData(sd, 0, 0);
  put(shade);
}

/** Track of the step bar, a dim beam behind the lit part. */
const track = () => lit(build((o) => stepsBar(o, 0, STEPS_BAR.w, 0.18)));

/**
 * The lit step bar is two flat rectangles on the watch: glow, and over it the beam color
 * where the bent strips run. Their width follows the steps; see face.json.
 */
const STEPS_RECT = { x: 135, y: 326, w: 210, h: 44, color: '#5fff5a' };
const STEPS_CORE = { y: 342, h: 10, color: '#bcff9c' };
const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/**
 * Covers the step rectangles with the tube as it is under them. The tube shows through where
 * the design's lit bar has beam and bloom, as much as they are lit, so the flat rectangles come
 * out as bent scanlines with their glow.
 */
function stepsMask() {
  const full = lightOf(() => beam(build((o) => stepsBar(o, 0, STEPS_BAR.w, 0.95)))).getImageData(
    0,
    0,
    c.canvas.width,
    c.canvas.height,
  ).data;
  const bare = aside(tube, true).getImageData(0, 0, c.canvas.width, c.canvas.height).data;
  const under = aside(() => {
    tube();
    track();
  }, true);
  const k = scale();
  const { width, height } = under.canvas;
  const img = under.getImageData(0, 0, width, height);
  const d = img.data;
  const glow = rgb(STEPS_RECT.color);
  const core = rgb(STEPS_CORE.color);
  for (let i = 0; i < d.length; i += 4) {
    const row = Math.floor(i / 4 / width) / k;
    if (row < STEPS_RECT.y || row >= STEPS_RECT.y + STEPS_RECT.h) continue;
    const rect = row >= STEPS_CORE.y && row < STEPS_CORE.y + STEPS_CORE.h ? core : glow;
    // The lit bar as the design draws it over the bare tube, then the share of the rectangle
    // that comes closest to it over what is under the mask.
    const a = (full[i + 3] as number) / 255;
    let dot = 0;
    let norm = 0;
    for (let j = 0; j < 3; j++) {
      const lit = (full[i + j] as number) * a + (bare[i + j] as number) * (1 - a);
      const u = d[i + j] as number;
      dot += (lit - u) * ((rect[j] as number) - u);
      norm += ((rect[j] as number) - u) ** 2;
    }
    // The glow fades out towards the top and bottom of the rectangles, where the mask ends.
    const edge = Math.min(row - STEPS_RECT.y, STEPS_RECT.y + STEPS_RECT.h - row) / 6;
    const share = Math.max(0, Math.min(1, dot / norm)) * Math.min(1, edge);
    d[i + 3] = Math.round(255 * (1 - share));
  }
  under.putImageData(img, 0, 0);
  put(under);
}

/** The flat walk ground with a mark every quarter of the step goal. */
function ground(out: Seg[]) {
  out.push([110, 350, 260, 0.35]);
  for (let k = 0; k <= 4; k++) out.push([110 + k * 65 - 1, 340, 3, 0.35], [110 + k * 65 - 1, 345, 3, 0.35]);
}

/** Always-on: the same raster with the beam turned down to a hairline. */
function thin(segs: Seg[], col: string, height = 2) {
  c.fillStyle = col;
  for (const [x, y, w] of segs) {
    const n = Math.max(1, Math.ceil(w / 10));
    const pw = w / n;
    for (let k = 0; k < n; k++) {
      const [X, Y, q] = warp(x + pw * (k + 0.5), y + 2.5);
      c.fillRect(X - (pw * q) / 2, Y - height / 2, pw * q + 0.4, height);
    }
  }
}

// Clock digits: each position has its own font, bent where the digit sits. Cells are centred on
// these points; the glow reaches past the neighbouring digits.
const SLOTS: [number, number][] = [
  [108, 196],
  [180, 196],
  [300, 196],
  [372, 196],
];
const CLOCK_CELL: [number, number] = [124, 172];
const THIN_CELL: [number, number] = [66, 122];
const SLOT_CHARS = ['012', '0123456789', '012345', '0123456789'];

function clockFonts(): FaceArt['fonts'] {
  const fonts: FaceArt['fonts'] = {};
  SLOTS.forEach(([sx, sy], i) => {
    const x = CLOCK_X[i] as number;
    const chars = SLOT_CHARS[i] as string;
    const [w, h] = CLOCK_CELL;
    fonts[`clock${i}`] = {
      cell: CLOCK_CELL,
      chars,
      draw: (ch) =>
        at(w / 2 - sx, h / 2 - sy, 0, () =>
          light(() =>
            beam(
              build((o) => clockDigit(o, ch, x, CLOCK_Y)),
              {
                fade: [sx - w / 2, sy - h / 2, sx + w / 2, sy + h / 2],
              },
            ),
          ),
        ),
    };
    const [tw, th] = THIN_CELL;
    fonts[`clock${i}_thin`] = {
      cell: THIN_CELL,
      chars,
      draw: (ch) =>
        at(tw / 2 - sx, th / 2 - sy, 0, () =>
          thin(
            build((o) => clockDigit(o, ch, x, CLOCK_Y)),
            '#3cb862',
          ),
        ),
    };
  });
  return fonts;
}

/**
 * A line of lettering. Each glyph is bent as it would be in the middle of the line, at design
 * point (`x`, `y`), and lies in a cell one letter pitch wide whose top is at `top`.
 */
function letterFont(x: number, y: number, I: number, pitch: number, top: number, height: number, chars: string) {
  const [X] = warp(x, y + 17.5);
  const left = Math.round(X - pitch / 2);
  return {
    cell: [pitch, height] as [number, number],
    chars,
    draw: (ch: string) =>
      at(-left, -top, 0, () =>
        light(() =>
          beam(
            build((o) => lettering(o, ch, x - 10, y, I)),
            { bloom: [GLOW], fade: [left, top, left + pitch, top + height], wrap: pitch },
          ),
        ),
      ),
  };
}

const LETTER_CHARS = `0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ${Object.keys(MARKED).join('')}ŁØ.,-/%°: `;

/** The battery bars as one glyph per count of bars, `0` to `9` and `F` for ten. */
const BARS_CELL = { x: 150, y: 80, w: 62, h: 42 };
const barsFont = {
  cell: [BARS_CELL.w, BARS_CELL.h] as [number, number],
  chars: '0123456789F',
  draw: (ch: string) =>
    at(-BARS_CELL.x, -BARS_CELL.y, 0, () => {
      const n = ch === 'F' ? 10 : Number(ch);
      if (n)
        light(() =>
          beam(
            build((o) => batteryBars(o, n)),
            { bloom: [GLOW] },
          ),
        );
    }),
};

/** Centred lettering in the design's 4 px cells. */
const centred = (out: Seg[], str: string, y: number, I: number) =>
  lettering(out, str, 240 - ([...str].length * 24 - 4) / 2, y, I);
/**
 * The wide haze of the data lines, as they read in the preview. Glyphs carry only their tight
 * glow, since a haze cut at the edge of a cell shows as a box; the haze is broad enough that it
 * hardly changes with the values.
 */
function haze(fn: (out: Seg[]) => void) {
  light(() => glow(build(fn), [HAZE]));
}
function headerData(out: Seg[]) {
  batteryBars(out, 8);
  lettering(out, '78%', 222, 76, 0.95);
}

const POSES = ['walkA', 'walkB', 'stand', 'rest'];
const BEATS: [string, number][] = [
  ['flat', 0],
  ['slow', 56],
  ['even', 72],
  ['fast', 110],
];

export const art: FaceArt['art'] = {
  tube: () => {
    tube();
    lit(build(brackets));
  },
  cellThin: {
    frames: 11,
    draw(bars) {
      thin(
        build((o) => cell(o, 212)),
        '#348c4b',
      );
      thin(
        build((o) => batteryBars(o, bars, 212)),
        '#35ad5b',
      );
    },
  },
  header: () => lit(build(header)),
  colon: () => lit(build((o) => colon(o, CLOCK_Y))),
  colonPlain: () => lit(build((o) => colon(o, CLOCK_Y - PLAIN_LIFT))),
  bpm: () => lit(build((o) => lettering(o, 'BPM', 300, 310, 0.55))),
  track,
  bodyHaze: () =>
    haze((o) => {
      headerData(o);
      lettering(o, '72', 300, 268, 1);
      centred(o, '6842/10000', 364, 0.85);
    }),
  dayHaze: () =>
    haze((o) => {
      headerData(o);
      centred(o, 'WED 16 DEC', 268, 1);
      centred(o, '12°C OUTSIDE', 312, 0.7);
      centred(o, '2 MESSAGES', 356, 1);
    }),
  stepsMask: { crop: [STEPS_RECT.x - 8, STEPS_RECT.y, STEPS_RECT.w + 16, STEPS_RECT.h], draw: stepsMask },
  ground: () => lit(build(ground)),
  groundThin: () => thin(build(ground), '#205632', 1.45),
  ...Object.fromEntries(
    BEATS.flatMap(([name, bpm]) =>
      [0, 1, 2].map((phase) => [`${name}${phase}`, () => lit(build((o) => trace(o, bpm, phase)))]),
    ),
  ),
  ...Object.fromEntries(POSES.map((pose) => [pose, () => lit(build((o) => walker(o, pose)))])),
  glass,
  colonThin: () =>
    thin(
      build((o) => colon(o, CLOCK_Y)),
      '#3cb862',
    ),
  colonPlainThin: () =>
    thin(
      build((o) => colon(o, CLOCK_Y - PLAIN_LIFT)),
      '#3cb862',
    ),
  standThin: () =>
    thin(
      build((o) => walker(o, 'stand')),
      '#1f6e38',
    ),
  restThin: () =>
    thin(
      build((o) => walker(o, 'rest')),
      '#1f6e38',
    ),
};

export const fonts: FaceArt['fonts'] = {
  ...clockFonts(),
  bars: barsFont,
  battery: letterFont(256, 76, 0.95, 23, 76, 48, '0123456789%'),
  pulse: letterFont(322, 268, 1, 24, 259, 52, '0123456789-'),
  steps: letterFont(240, 364, 0.85, 23, 352, 48, '0123456789/-'),
  date: letterFont(240, 268, 1, 24, 244, 78, LETTER_CHARS),
  outside: letterFont(240, 312, 0.7, 24, 303, 50, '0123456789-° CDEFIOSTU'),
  messages: letterFont(240, 356, 1, 23, 345, 48, '0123456789 AEGMS'),
  quiet: letterFont(240, 356, 0.45, 23, 345, 48, ' AEGMNOS'),
};
