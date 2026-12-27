// Runs in headless Chrome for the site's build. Bakes all published faces with the same code as the
// watch packages and packs their layers into one PNG per file group. Chrome's own WebP encoder is
// lossy even at quality 1, so the lossless conversion happens afterwards, outside the browser.

import type { FaceDocument } from '@watchface/core';
import { bakeFace, type FaceArt } from '@watchface/render';
import type { AtlasRects, BakedFace, BakedGroup, BakeJob, BakeOutput } from '../lib/bake-job.ts';
import { BAKE_API } from '../lib/bake-job.ts';
import { fileGroups } from '../lib/catalog.ts';
import { prototypes } from '../lib/upcoming.ts';
import { analog } from '../src/analog.ts';

async function post(path: string, body: BodyInit) {
  const r = await fetch(`${BAKE_API}/${path}`, { method: 'POST', body });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
}

const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const encode = (cv: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png'),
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

async function bakeOne(face: FaceDocument, locale: string): Promise<BakedFace> {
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
    const a = atlas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    for (const [f, [x, y]] of Object.entries(rects)) a.drawImage(images[f] as ImageBitmap, x, y);
    const file = `group-${i}.png`;
    await post(`file/${face.id}/${file}`, await encode(atlas));
    groups.push({ file, views: g.views, rects, sequence: g.sequence });
  }
  return { id: face.id, meta, groups };
}

async function run(): Promise<BakeOutput> {
  const job = (await (await fetch(`${BAKE_API}/job`)).json()) as BakeJob;
  if (job.previews) {
    // The fallback pictures use the same hands and plate as each live preview.
    for (const model of prototypes) {
      for (const night of [false, true]) {
        const cv = canvas(880, 880);
        analog(cv, model, night)(36600, model.day, 0, 1, true);
        await post(`file/upcoming/${model.id}${night ? '-aod' : ''}.png`, await encode(cv));
      }
    }
  }
  const faces = [];
  for (const face of job.faces) faces.push(await bakeOne(face, job.locale));
  return { faces };
}

run().then(
  (result) => post('result', JSON.stringify(result)),
  (e: unknown) => post('error', e instanceof Error ? (e.stack ?? e.message) : String(e)),
);
