// Runs in headless Chrome for the site's build. Bakes every face with the same code as the watch
// packages, packs the layers into one PNG per file group, and draws the still pictures used
// without JavaScript and in link previews. Chrome's own WebP encoder is lossy even at quality 1,
// so the lossless conversion happens afterwards, outside the browser.

import { type FaceDocument, watchData } from '@watchface/core';
import { bakeFace, compose, type FaceArt } from '@watchface/render';
import type { AtlasRects, BakedFace, BakedGroup, BakedStill, BakeJob, BakeOutput } from '../lib/bake-job.ts';
import { BAKE_API, SMALL_SCALE } from '../lib/bake-job.ts';
import { defaultOptions, fileGroups, releaseName, type View, viewKey } from '../lib/catalog.ts';
import { SCREEN } from '../lib/watch.ts';

async function post(path: string, body: BodyInit) {
  const r = await fetch(`${BAKE_API}/${path}`, { method: 'POST', body });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
}

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const ctx2d = (cv: HTMLCanvasElement) => cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
const encode = (cv: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error(`${type} encoding failed`))), type, quality),
  );

/** Shelf packing, tallest first. Good enough for a few dozen layers. */
function pack(sizes: [string, number, number][]): { rects: AtlasRects; width: number; height: number } {
  const area = sizes.reduce((a, [, w, h]) => a + w * h, 0);
  const width = Math.max(Math.ceil(Math.sqrt(area) * 1.15), ...sizes.map(([, w]) => w));
  const rects: AtlasRects = {};
  let x = 0;
  let y = 0;
  let row = 0;
  for (const [name, w, h] of [...sizes].sort((a, b) => b[2] - a[2] || b[1] - a[1])) {
    if (x + w > width) {
      x = 0;
      y += row;
      row = 0;
    }
    rects[name] = [x, y, w, h];
    x += w;
    row = Math.max(row, h);
  }
  return { rects, width, height: y + row };
}

async function loadImage(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

async function bakeOne(
  face: FaceDocument,
  locale: string,
  logo: HTMLImageElement,
  watch: HTMLImageElement,
): Promise<BakedFace> {
  const art = (await import(/* @vite-ignore */ `/faces/${face.id}/art.ts`)) as FaceArt;
  const blobs = new Map<string, Blob>();
  const { meta } = await bakeFace(
    face,
    art,
    {
      resource: async (name, png) => {
        blobs.set(name, png);
      },
      shot: async () => {},
    },
    { locale },
  );
  const images: Record<string, ImageBitmap> = {};
  for (const [name, blob] of blobs) images[name] = await createImageBitmap(blob);

  const groups: BakedGroup[] = [];
  for (const [i, g] of fileGroups(face, meta).entries()) {
    const { rects, width, height } = pack(
      g.files.map((f) => {
        const img = images[f];
        if (!img) throw new Error(`${face.id}: ${f} was not baked`);
        return [f, img.width, img.height];
      }),
    );
    const atlas = canvas(width, height);
    const a = ctx2d(atlas);
    for (const [f, [x, y]] of Object.entries(rects)) a.drawImage(images[f] as ImageBitmap, x, y);
    const file = `group-${i}.png`;
    await post(`file/${face.id}/${file}`, await encode(atlas, 'image/png'));
    if (g.sequence) {
      groups.push({ file, views: g.views, rects, width, height, sequence: g.sequence });
      continue;
    }
    // compose() draws every layer at its size from the bake, so smaller pictures draw the same face smaller.
    const scaled = pack(
      g.files.map((f) => {
        const img = images[f] as ImageBitmap;
        return [f, Math.max(1, Math.round(img.width * SMALL_SCALE)), Math.max(1, Math.round(img.height * SMALL_SCALE))];
      }),
    );
    const sm = canvas(scaled.width, scaled.height);
    const s = ctx2d(sm);
    s.imageSmoothingQuality = 'high';
    for (const [f, [x, y, w, h]] of Object.entries(scaled.rects)) s.drawImage(images[f] as ImageBitmap, x, y, w, h);
    const smallFile = `group-${i}-small.png`;
    await post(`file/${face.id}/${smallFile}`, await encode(sm, 'image/png'));
    groups.push({ file, views: g.views, rects, width, height, small: { file: smallFile, rects: scaled.rects } });
  }

  const S = face.size;
  const view = canvas(S, S);
  const v = ctx2d(view);
  const data = watchData(new Date(face.preview), { locale });
  const round = (draw: () => void) => {
    v.clearRect(0, 0, S, S);
    v.save();
    v.beginPath();
    v.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    v.clip();
    draw();
    v.restore();
  };
  const stills: BakedStill[] = [];
  const small = canvas(Math.round(S * SMALL_SCALE), Math.round(S * SMALL_SCALE));
  const sc = ctx2d(small);
  sc.imageSmoothingQuality = 'high';
  const defaultKey = viewKey(face, { options: defaultOptions(face), ambient: false });
  const first = face.options?.[0];
  const views: View[] = [
    ...(first?.choices ?? [{ id: '' }]).map((c) => ({
      options: first ? { ...defaultOptions(face), [first.id]: c.id } : {},
      ambient: false,
    })),
    { options: defaultOptions(face), ambient: true },
  ];
  for (const w of views) {
    round(() => compose(v, { face, meta, images, data, options: w.options, ambient: w.ambient }));
    const key = viewKey(face, w);
    sc.clearRect(0, 0, small.width, small.height);
    sc.drawImage(view, 0, 0, small.width, small.height);
    const smallFile = `still-${key}-small.webp`;
    await post(`file/${face.id}/${smallFile}`, await encode(small, 'image/webp', 0.88));
    let file: string | undefined;
    if (key === defaultKey) {
      file = `still-${key}.webp`;
      await post(`file/${face.id}/${file}`, await encode(view, 'image/webp', 0.9));
    }
    stills.push({ view: key, file, small: smallFile });
  }

  // Link preview: the watch on paper, wearing the face, and its name.
  const og = canvas(1200, 630);
  const o = ctx2d(og);
  const paper = o.createRadialGradient(430, 265, 0, 430, 265, 900);
  paper.addColorStop(0, '#efefec');
  paper.addColorStop(0.4, '#e4e4e1');
  paper.addColorStop(0.85, '#cdcecb');
  paper.addColorStop(1, '#c2c3c1');
  o.fillStyle = paper;
  o.fillRect(0, 0, 1200, 630);
  round(() => compose(v, { face, meta, images, data, options: defaultOptions(face) }));
  o.imageSmoothingQuality = 'high';
  const wh = 680;
  const ww = (wh * watch.naturalWidth) / watch.naturalHeight;
  const wx = 110;
  const wy = (630 - wh) / 2;
  const sd = ww * SCREEN.d;
  // The picture's screen is opaque black, so the face goes on top of it, cut to the round screen.
  o.drawImage(watch, wx, wy, ww, wh);
  const sx = wx + ww * SCREEN.x;
  const sy = wy + wh * SCREEN.y;
  o.save();
  o.beginPath();
  o.arc(sx, sy, sd / 2, 0, Math.PI * 2);
  o.clip();
  o.drawImage(view, sx - sd / 2, sy - sd / 2, sd, sd);
  o.restore();
  o.fillStyle = '#202323';
  o.font = '600 76px "Instrument Sans"';
  o.textBaseline = 'alphabetic';
  o.fillText(face.name.en, 760, 300);
  o.fillStyle = '#464a49';
  o.font = '400 30px "Instrument Sans"';
  o.fillText('Free watch face for Wear OS', 762, 352);
  const lw = 220;
  o.drawImage(logo, 762, 520, lw, (lw * logo.naturalHeight) / logo.naturalWidth);
  await post(`file/${face.id}/og.jpg`, await encode(og, 'image/jpeg', 0.9));

  if (!releaseName(face)) throw new Error(`${face.id} has no English name to name its file`);
  return { id: face.id, meta, groups, stills, og: 'og.jpg' };
}

async function run(): Promise<BakeOutput> {
  const job = (await (await fetch(`${BAKE_API}/job`)).json()) as BakeJob;
  const logo = await loadImage('/brand/logo.svg');
  const watch = await loadImage('/apps/web/src/watch/case.webp');
  const faces = [];
  for (const face of job.faces) faces.push(await bakeOne(face, job.locale, logo, watch));
  return { faces };
}

run().then(
  (result) => post('result', JSON.stringify(result)),
  (e: unknown) => post('error', e instanceof Error ? (e.stack ?? e.message) : String(e)),
);
