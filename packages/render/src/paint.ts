// Canvas drawing primitives for face artwork, in face coordinates (480×480 for a round face).
// Art functions draw on the current context set by `setContext`, which keeps them short.

export type Paint = string | CanvasGradient | CanvasPattern;
export type Stop = string | [number, string];

export const TAU = Math.PI * 2;
export const deg = Math.PI / 180;
// Order matters: Barlow has no Cyrillic, so Russian lettering falls back to Arimo.
export const ff = '"Arimo", sans-serif';
export const tech = '"Barlow Semi Condensed","Arimo",sans-serif';

export let c: CanvasRenderingContext2D;
export function setContext(ctx: CanvasRenderingContext2D) {
  c = ctx;
}

export const scale = () => Math.hypot(c.getTransform().a, c.getTransform().b);

export function at(x: number, y: number, a: number, fn: () => void) {
  c.save();
  c.translate(x, y);
  c.rotate(a * deg);
  fn();
  c.restore();
}
export const axis = (a: number, fn: () => void) => at(240, 240, a, fn);
/** Draws `fn` scaled by `k` about the dial centre. */
export function zoom(k: number, fn: () => void) {
  at(240, 240, 0, () => {
    c.scale(k, k);
    c.translate(-240, -240);
    fn();
  });
}

export function ramp(g: CanvasGradient, stops: Stop[]) {
  stops.forEach((v, i) => {
    if (Array.isArray(v)) g.addColorStop(v[0], v[1]);
    else g.addColorStop(i / (stops.length - 1), v);
  });
  return g;
}
export function grad(x: number, y: number, X: number, Y: number, ...stops: Stop[]) {
  return ramp(c.createLinearGradient(x, y, X, Y), stops);
}
export function radial(x: number, y: number, r: number, ...stops: Stop[]) {
  return ramp(c.createRadialGradient(x, y, 0, x, y, r), stops);
}
export function cone(x: number, y: number, a: number, ...stops: Stop[]) {
  return ramp(c.createConicGradient(a, x, y), stops);
}

export function draw(fill?: Paint | null, stroke?: Paint | null, lw = 1) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = lw;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
export function disc(x: number, y: number, r: number, fill?: Paint | null, stroke?: Paint | null, lw?: number) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  draw(fill, stroke, lw);
}
export const dial = (r: number, fill?: Paint | null, stroke?: Paint | null, lw?: number) =>
  disc(240, 240, r, fill, stroke, lw);
/** Arc between two clock angles in degrees, 0 at twelve o'clock. */
export function arc(x: number, y: number, r: number, a: number, b: number, col: Paint, lw?: number) {
  c.beginPath();
  c.arc(x, y, r, (a - 90) * deg, (b - 90) * deg);
  draw(null, col, lw);
}
export function line(x: number, y: number, X: number, Y: number, col: Paint, lw = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  draw(null, col, lw);
}
export function poly(coords: number[], fill?: Paint | null, stroke?: Paint | null, lw?: number) {
  c.beginPath();
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i] as number, coords[i + 1] as number);
  c.closePath();
  draw(fill, stroke, lw);
}
export function box(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: Paint | null,
  stroke?: Paint | null,
  lw?: number,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  draw(fill, stroke, lw);
}
/** Strokes and optionally fills an SVG path. */
export function curves(d: string, col?: Paint | null, w = 1, fill?: Paint | null) {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (col) {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke(p);
  }
}
/** Centred text, squeezed horizontally when wider than `max`. */
export function label(
  t: string | number,
  x: number,
  y: number,
  size: number,
  color: Paint,
  weight = 600,
  family = ff,
  tracking = 0,
  max = Number.POSITIVE_INFINITY,
) {
  c.save();
  c.font = `${weight} ${size}px ${family}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.letterSpacing = `${tracking}px`;
  const text = String(t);
  const width = c.measureText(text).width;
  c.translate(x, y);
  if (width > max) c.scale(max / width, 1);
  c.fillText(text, 0, 0);
  c.restore();
}
/** Shadow that keeps its size when the canvas is supersampled. */
export function shine(color: string, blur: number, x = 0, y = 0) {
  const k = scale();
  c.shadowColor = color;
  c.shadowBlur = blur * k;
  c.shadowOffsetX = x * k;
  c.shadowOffsetY = y * k;
}
export function clearShadow() {
  c.shadowBlur = 0;
  c.shadowColor = 'transparent';
  c.shadowOffsetX = c.shadowOffsetY = 0;
}
/** Deterministic pseudo-random numbers in [0, 1), so baked artwork is reproducible. */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function pixels(size: number, cb: (data: Uint8ClampedArray) => void) {
  const v = document.createElement('canvas');
  v.width = v.height = size;
  const t = v.getContext('2d') as CanvasRenderingContext2D;
  const img = t.createImageData(size, size);
  cb(img.data);
  t.putImageData(img, 0, 0);
  return v;
}
const textures: { dust?: HTMLCanvasElement } = {};
/** Noise overlay that roughens flat surfaces. `lighter` adds it as faint grain on black. */
export function grit(level = 0.15, size = 480, mode: GlobalCompositeOperation = 'overlay') {
  textures.dust ??= pixels(768, (arr) => {
    const r = rng(6431);
    for (let i = 0; i < arr.length; i += 4) {
      const n = r() * 254;
      arr[i] = arr[i + 1] = arr[i + 2] = n;
      arr[i + 3] = 255;
    }
  });
  c.save();
  c.globalAlpha = level;
  c.globalCompositeOperation = mode;
  c.drawImage(textures.dust, 0, 0, size, size);
  c.restore();
}
export function steel(x: number, y: number) {
  return cone(
    x,
    y,
    0.23,
    '#59564c',
    '#c3beab',
    '#67665c',
    '#302e27',
    '#cac7b7',
    '#6a675e',
    '#c5bc9b',
    '#61594e',
    '#38362c',
    '#b9ac92',
    '#59564c',
  );
}
export function lens(x: number, y: number, r: number, active: boolean, col: string, edge = '#302d26') {
  at(x, y, 0, () => {
    disc(0, 0, r + 4, '#0b0b09', edge, 1);
    disc(0, 0, r + 2, steel(0, 0));
    disc(0, 0, r + 1, '#0a0c0d');
    if (active) shine(col, r * 1.6);
    disc(
      0,
      0,
      r,
      radial(
        -r * 0.21,
        -r * 0.27,
        r * 1.42,
        active ? '#ffffff' : `${col}af`,
        col,
        active ? `${col}60` : '#171611',
        '#030303',
      ),
    );
    if (active) disc(0, 0, r * 0.44, '#ffffffb0');
    clearShadow();
    arc(0, 0, r * 0.78, 293, 350, '#ffffff88', 1.2);
  });
}
export function screw(x: number, y: number, r: number, angle: number) {
  at(x, y, angle, () => {
    disc(0, 1.4, r + 2, '#090905', '#a39a7955', 0.7);
    disc(0, 0, r, steel(0, 0), '#1c1c19', 0.9);
    disc(0, 0, r * 0.82, grad(-r, 0, r, 0, '#38352c', '#8c8a7b', '#4a493c'), '#201911', 0.5);
    line(-r * 0.75, 0.5, r * 0.75, 0.5, '#cacaac', r * 0.32);
    line(-r * 0.75, -0.3, r * 0.75, -0.3, '#151611', r * 0.29);
  });
}
/** Specks and scratches of aged metal. */
export function patina(seed: number, density = 1) {
  const n = rng(seed);
  c.save();
  for (let i = 0; i < 4900 * density; i++) {
    const x = n() * 480;
    const y = n() * 480;
    const w = n() ** 5 * 3 + 0.12;
    c.globalAlpha = n() * 0.38;
    disc(x, y, w, n() > 0.51 ? '#191208' : '#c6ad7a');
  }
  for (let i = 0; i < 440 * density; i++) {
    const x = n() * 480;
    const y = n() * 480;
    const a = n() * TAU;
    const r = n() ** 4 * 54 + 2;
    c.globalAlpha = n() * 0.55;
    line(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, n() > 0.36 ? '#dbc9ad' : '#070504', n() * 0.72 + 0.13);
  }
  c.restore();
}
/**
 * Draws only the shadow that `fn` would cast. A hand's shadow falls the same way at every
 * angle, so it is baked as its own layer and turned about the pivot moved by the offset.
 */
export function shadowOnly(color: string, blur: number, x: number, y: number, fn: () => void) {
  const far = 4000;
  const k = scale();
  c.save();
  c.setTransform(new DOMMatrix().translate(-far, 0).multiply(c.getTransform()));
  c.shadowColor = color;
  c.shadowBlur = blur * k;
  c.shadowOffsetX = far + x * k;
  c.shadowOffsetY = y * k;
  fn();
  c.restore();
}
/** Letters set one by one along a circle round the dial centre, centred on clock angle `a`. */
export function arcText(text: string, r: number, step: number, a: number, color: string, size: number) {
  for (let i = 0; i < text.length; i++) {
    axis(a + (i - (text.length - 1) / 2) * step, () => label(text[i] as string, 0, -r, size, color, 600, ff));
  }
}
/** Four-pointed star in a ring. */
export function compassStar(x: number, y: number, r: number, col: string) {
  at(x, y, 0, () => {
    disc(0, 0, r * 0.73, null, col, 1.25);
    for (let i = 0; i < 4; i++) {
      poly([0, -r * 1.13, r * 0.2, -r * 0.2, 0, 0, -r * 0.2, -r * 0.2], col);
      c.rotate(Math.PI / 2);
    }
  });
}
