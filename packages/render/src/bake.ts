// Bakes a face's canvas artwork to PNGs in the browser. The CLI opens this through page.ts.

import {
  allLayers,
  type BakeMeta,
  type FaceDocument,
  type LightReport,
  lightReport,
  sequenceLength,
  watchData,
} from '@watchface/core';
import { compose } from './compose.ts';
import { setContext } from './paint.ts';

/** Artwork is drawn this many times larger, then scaled down, for smoother edges than canvas antialiasing. */
export const SUPERSAMPLE = 2;

export type ArtDraw = () => void;

export interface ArtEntry {
  /** Draws the picture, or frame `frame` of `frames`. */
  draw: (frame: number) => void;
  /** Fixed crop `[x, y, w, h]` instead of the visible bounds. */
  crop?: [number, number, number, number];
  /** Set for hands: they are not clipped to the round dial, as they rotate. */
  pivot?: [number, number];
  /** Number of frames, for `sequence` layers and images that pick a frame. They share one crop box. */
  frames?: number;
  /** Drawn at the face's own size without smoothing, so pixel art keeps hard edges. */
  pixel?: boolean;
}

export interface BitmapFontArt {
  /** Cell size; it may be wider than the digit spacing, so glow can overlap neighbours. */
  cell: [number, number];
  chars: string;
  draw(ch: string): void;
}

/** What a face's art module exports. */
export interface FaceArt {
  art: Record<string, ArtDraw | ArtEntry>;
  fonts: Record<string, BitmapFontArt>;
}

export interface BakeSink {
  /** A PNG for the APK, named by resource. */
  resource(name: string, png: Blob): Promise<void>;
  /** A preview screenshot, not packaged. */
  shot(name: string, png: Blob): Promise<void>;
}

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const context = (cv: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings) =>
  cv.getContext('2d', settings) as CanvasRenderingContext2D;
export const png = (cv: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png'),
  );

function render(w: number, h: number, fn: ArtDraw, round: boolean, pixel = false) {
  if (pixel) return renderPixels(w, h, fn, round);
  const big = canvas(w * SUPERSAMPLE, h * SUPERSAMPLE);
  const ctx = context(big);
  ctx.scale(SUPERSAMPLE, SUPERSAMPLE);
  if (round) {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.clip();
  }
  setContext(ctx);
  fn();
  const out = canvas(w, h);
  const o = context(out, { willReadFrequently: true });
  o.imageSmoothingQuality = 'high';
  o.drawImage(big, 0, 0, w, h);
  return out;
}

/** At 1x; the round dial is cut at pixel centres instead of with a smoothed clip. */
function renderPixels(w: number, h: number, fn: ArtDraw, round: boolean) {
  const out = canvas(w, h);
  const ctx = context(out, { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  setContext(ctx);
  fn();
  if (round) {
    const img = ctx.getImageData(0, 0, w, h);
    const r = w / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++)
        if ((x + 0.5 - r) ** 2 + (y + 0.5 - h / 2) ** 2 > r * r) img.data[(y * w + x) * 4 + 3] = 0;
    }
    ctx.putImageData(img, 0, 0);
  }
  return out;
}

type Box = [number, number, number, number];

/** Smallest rectangle holding every pixel that is not fully transparent, or undefined. */
function visibleBounds(cv: HTMLCanvasElement): Box | undefined {
  const { width: w, height: h } = cv;
  const d = context(cv).getImageData(0, 0, w, h).data;
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3]) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
  }
  return x1 < 0 ? undefined : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

function union(boxes: Box[]): Box | undefined {
  if (!boxes.length) return undefined;
  const x0 = Math.min(...boxes.map((b) => b[0]));
  const y0 = Math.min(...boxes.map((b) => b[1]));
  const x1 = Math.max(...boxes.map((b) => b[0] + b[2]));
  const y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
}

async function pixelKey(cv: HTMLCanvasElement) {
  const { data } = context(cv).getImageData(0, 0, cv.width, cv.height);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data)).join();
}

function crop(cv: HTMLCanvasElement, [x, y, w, h]: [number, number, number, number]) {
  const o = canvas(w, h);
  context(o).drawImage(cv, -x, -y);
  return o;
}

/** `meterLip` becomes `art_meter_lip`: Android resource names are lowercase. */
export const artResource = (name: string) => `art_${name.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)}`;

/** Canvas text silently falls back to another font until the face is loaded. */
export async function loadFonts() {
  await Promise.all([...document.fonts].map((f) => f.load()));
}

export interface BakeOptions {
  /** Locale for day and month names in preview screenshots. */
  locale: string;
}

export interface BakeOutput {
  meta: BakeMeta;
  /** How dark the default active preview is. */
  light: LightReport;
}

export async function bakeFace(
  face: FaceDocument,
  faceArt: FaceArt,
  sink: BakeSink,
  { locale }: BakeOptions,
): Promise<BakeOutput> {
  const S = face.size;
  const meta: BakeMeta = { art: {}, fonts: {} };
  const images: Record<string, HTMLCanvasElement> = {};
  await loadFonts();
  const save = async (file: string, cv: HTMLCanvasElement) => {
    images[file] = cv;
    await sink.resource(file, await png(cv));
  };

  for (const [name, entry] of Object.entries(faceArt.art)) {
    const a: ArtEntry = typeof entry === 'function' ? { draw: entry } : entry;
    if (a.frames === undefined) {
      const cv = render(S, S, a.draw as ArtDraw, !a.pivot, a.pixel);
      const r = a.crop ?? visibleBounds(cv);
      if (!r) throw new Error(`art "${name}" draws nothing`);
      const file = artResource(name);
      await save(file, crop(cv, r));
      meta.art[name] = { file, x: r[0], y: r[1], w: r[2], h: r[3] };
      continue;
    }
    if (!Number.isInteger(a.frames) || a.frames < 1) throw new Error(`art "${name}": frames must be a whole number`);
    const all = Array.from({ length: a.frames }, (_, i) => render(S, S, () => a.draw(i), !a.pivot, a.pixel));
    const r = a.crop ?? union(all.map(visibleBounds).filter((b) => b !== undefined));
    if (!r) throw new Error(`art "${name}" draws nothing in any frame`);
    const files: string[] = [];
    const seen = new Map<string, string>();
    for (const [i, cv] of all.entries()) {
      const cut = crop(cv, r);
      const key = await pixelKey(cut);
      let file = seen.get(key);
      if (!file) {
        file = `${artResource(name)}_${i}`;
        seen.set(key, file);
        await save(file, cut);
      }
      files.push(file);
    }
    meta.art[name] = { file: files[0] as string, x: r[0], y: r[1], w: r[2], h: r[3], frames: files };
  }
  for (const [name, f] of Object.entries(faceArt.fonts)) {
    const [w, h] = f.cell;
    const glyphs: Record<string, string> = {};
    for (const ch of f.chars) {
      const file = `${name}_${(ch.codePointAt(0) as number).toString(16)}`;
      await save(
        file,
        render(w, h, () => f.draw(ch), false),
      );
      glyphs[ch] = file;
    }
    meta.fonts[name] = { w, h, glyphs };
  }

  const view = canvas(S, S);
  const ctx = context(view);
  const data = watchData(new Date(face.preview), { locale });
  compose(ctx, { face, meta, images, data });
  const light = lightReport(ctx.getImageData(0, 0, S, S).data, S);
  await sink.resource('preview', await png(view));
  const first = face.options?.[0];
  for (const ch of first?.choices ?? []) {
    compose(ctx, { face, meta, images, data, options: { [(first as { id: string }).id]: ch.id } });
    await sink.shot(ch.id, await png(view));
  }
  compose(ctx, { face, meta, images, data, ambient: true });
  await sink.shot('ambient', await png(view));
  await playPreview(face, meta, images, data, sink);
  return { meta, light };
}

/** Frames of the default layout from the moment the screen comes on until it rests, at half size. */
async function playPreview(
  face: FaceDocument,
  meta: BakeMeta,
  images: Record<string, HTMLCanvasElement>,
  data: ReturnType<typeof watchData>,
  sink: BakeSink,
) {
  const sequences = [...allLayers(face.active)].filter((l) => l.type === 'sequence');
  if (!sequences.length) return;
  const fps = Math.max(...sequences.map((l) => l.fps));
  const ends = sequences.map((l) => sequenceLength(l, meta.art[l.art]?.frames?.length ?? 1) ?? PLAY_PREVIEW_SECONDS);
  const count = Math.ceil(Math.min(Math.max(...ends), PLAY_PREVIEW_SECONDS) * fps) + 1;
  const S = face.size;
  const full = canvas(S, S);
  const half = canvas(S / 2, S / 2);
  const small = context(half);
  small.imageSmoothingQuality = 'high';
  for (let i = 0; i < count; i++) {
    compose(context(full), { face, meta, images, data, moment: { visible: i / fps } });
    small.drawImage(full, 0, 0, S / 2, S / 2);
    await sink.shot(`play_${String(i).padStart(3, '0')}`, await png(half));
  }
}

/** Longest stretch the play preview covers; endless sequences show this much. */
const PLAY_PREVIEW_SECONDS = 6;
