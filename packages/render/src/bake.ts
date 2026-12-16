// Bakes a face's canvas artwork to PNGs in the browser. The CLI opens this through page.ts.

import { type BakeMeta, type FaceDocument, type LightReport, lightReport, watchData } from '@watchface/core';
import { compose } from './compose.ts';
import { setContext } from './paint.ts';

/** Artwork is drawn this many times larger, then scaled down, for smoother edges than canvas antialiasing. */
export const SUPERSAMPLE = 2;

export type ArtDraw = () => void;

export interface ArtEntry {
  draw: ArtDraw;
  /** Fixed crop `[x, y, w, h]` instead of the visible bounds. */
  crop?: [number, number, number, number];
  /** Set for hands: they are not clipped to the round dial, as they rotate. */
  pivot?: [number, number];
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

function render(w: number, h: number, fn: ArtDraw, round: boolean) {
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

/** Smallest rectangle holding every pixel that is not fully transparent. */
function visibleBounds(cv: HTMLCanvasElement, name: string): [number, number, number, number] {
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
  if (x1 < 0) throw new Error(`art "${name}" draws nothing`);
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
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
    const a = typeof entry === 'function' ? { draw: entry } : entry;
    const cv = render(S, S, a.draw, !a.pivot);
    const r = a.crop ?? visibleBounds(cv, name);
    const file = artResource(name);
    await save(file, crop(cv, r));
    meta.art[name] = { file, x: r[0], y: r[1], w: r[2], h: r[3] };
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
  return { meta, light };
}
