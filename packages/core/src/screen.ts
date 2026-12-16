// Checks of how a face sits on a round OLED screen: how much of it stays dark, and whether
// data lands where the system draws its own icons.

import { allLayers, type BakeMeta, type FaceDocument, type Layer } from './document.ts';
import { evaluate, expressionSources, parseExpression, type WatchValues } from './expression.ts';

/** Targets for the active view: most of the dial off, little light overall. */
export const LIGHT_LIMITS = { minBlack: 0.6, maxLight: 0.08 } as const;

export interface LightReport {
  /** Share of dial pixels whose channels are all 3 or less. */
  black: number;
  /** Mean linear luminance over the dial, 0 to 1. */
  light: number;
}

const linear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Measures RGBA pixels of a square face inside its round dial. */
export function lightReport(rgba: ArrayLike<number>, size: number): LightReport {
  const table = Array.from({ length: 256 }, (_, i) => linear(i));
  const r = size / 2;
  let count = 0;
  let black = 0;
  let light = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x + 0.5 - r) ** 2 + (y + 0.5 - r) ** 2 > r * r) continue;
      const i = (y * size + x) * 4;
      const R = rgba[i] as number;
      const G = rgba[i + 1] as number;
      const B = rgba[i + 2] as number;
      count++;
      if (R <= 3 && G <= 3 && B <= 3) black++;
      light += 0.2126 * (table[R] as number) + 0.7152 * (table[G] as number) + 0.0722 * (table[B] as number);
    }
  }
  return { black: count ? black / count : 0, light: count ? light / count : 0 };
}

export function lightWarnings({ black, light }: LightReport): string[] {
  const out: string[] = [];
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  if (black < LIGHT_LIMITS.minBlack) {
    out.push(`only ${pct(black)} of the dial is pure black, the target is at least ${pct(LIGHT_LIMITS.minBlack)}`);
  }
  if (light > LIGHT_LIMITS.maxLight) {
    out.push(`mean linear light is ${pct(light)}, the target is at most ${pct(LIGHT_LIMITS.maxLight)}`);
  }
  return out;
}

/** Where Wear OS draws status icons, on a 480 px face: a band at the top and a dot on the left. */
export const SYSTEM_ZONES = {
  band: { x0: 188, x1: 292, y0: 14, y1: 63 },
  dot: { x: 13, y: 240, r: 12 },
} as const;

type Point = [number, number];
type Rect = [number, number, number, number];

// Readings at both ends of their range, to find every angle a data arc can reach.
const EXTREMES: WatchValues[] = [
  { BATTERY_PERCENT: 0, STEP_COUNT: 0, STEP_PERCENT: 0, HEART_RATE: 0, 'WEATHER.TEMPERATURE': -40 },
  { BATTERY_PERCENT: 100, STEP_COUNT: 1e6, STEP_PERCENT: 100, HEART_RATE: 240, 'WEATHER.TEMPERATURE': 60 },
];

function hitsZone(points: Iterable<Point>, k: number): boolean {
  const { band, dot } = SYSTEM_ZONES;
  for (const [x, y] of points) {
    if (x >= band.x0 * k && x <= band.x1 * k && y >= band.y0 * k && y <= band.y1 * k) return true;
    if ((x - dot.x * k) ** 2 + (y - dot.y * k) ** 2 <= (dot.r * k) ** 2) return true;
  }
  return false;
}

function* rectPoints([x, y, w, h]: Rect): Generator<Point> {
  const step = 2;
  for (let i = 0; i <= w; i += step) for (let j = 0; j <= h; j += step) yield [x + i, y + j];
}

function* arcPoints(l: Extract<Layer, { type: 'arc' }>, values: WatchValues): Generator<Point> {
  const angles: number[] = [];
  for (const extra of [{}, ...EXTREMES]) {
    const data = { ...values, ...extra };
    for (const e of [l.start, l.end]) {
      const sources = expressionSources(parseExpression(e));
      if (sources.every((s) => data[s] !== undefined)) angles.push(Number(evaluate(e, data)));
    }
  }
  const finite = angles.filter(Number.isFinite);
  if (!finite.length) return;
  const [cx, cy] = l.center;
  for (let a = Math.min(...finite); a <= Math.max(...finite); a += 1) {
    const t = ((a - 90) * Math.PI) / 180;
    for (const r of [l.radius - l.thickness / 2, l.radius, l.radius + l.thickness / 2]) {
      yield [cx + Math.cos(t) * r, cy + Math.sin(t) * r];
    }
  }
}

/**
 * Names data layers (text, digits, bars, data arcs) that reach into the system icon zones.
 * `values` are the preview readings; arcs are also tried with empty and full readings.
 */
export function systemZoneOverlaps(face: FaceDocument, meta: BakeMeta, values: WatchValues): string[] {
  const k = face.size / 480;
  const out: string[] = [];
  const check = (where: string, layers: readonly Layer[]) => {
    let i = 0;
    for (const l of allLayers(layers)) {
      const name = `${where} ${l.type} layer ${i++}`;
      if (l.type === 'text' || (l.type === 'rect' && l.width !== undefined)) {
        if (hitsZone(rectPoints(l.box), k)) out.push(`${name} at ${l.box.join(', ')}`);
      } else if (l.type === 'digits') {
        const f = meta.fonts[l.font];
        if (!f) continue;
        const cells = l.slots.flatMap(([, x]) => [...rectPoints([x - f.w / 2, l.y - f.h / 2, f.w, f.h])]);
        if (hitsZone(cells, k)) out.push(`${name} (clock digits)`);
      } else if (l.type === 'arc' && [l.start, l.end].some((e) => expressionSources(parseExpression(e)).length)) {
        if (hitsZone(arcPoints(l, values), k)) out.push(`${name} at radius ${l.radius}`);
      }
    }
  };
  check('active', face.active);
  check('ambient', face.ambient);
  return out;
}
