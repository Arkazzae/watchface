// Entry of page.html: fetches a job from the CLI, runs it and posts the result back.

import { watchData } from '@watchface/core';
import { bakeFace, type FaceArt, loadFonts, png } from './bake.ts';
import { compose } from './compose.ts';
import { imageDifference } from './difference.ts';
import { API, type CompareJob, type Job, type JobResult } from './job.ts';

async function post(path: string, body: BodyInit) {
  const r = await fetch(`${API}/${path}`, { method: 'POST', body });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
}

async function loadImage(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

async function compare(job: CompareJob): Promise<JobResult> {
  const { face, meta } = job;
  await loadFonts();
  const files = [
    ...new Set(Object.values(meta.art).flatMap((a) => a.frames ?? [a.file])),
    ...Object.values(meta.fonts).flatMap((f) => Object.values(f.glyphs)),
  ];
  const images = Object.fromEntries(
    await Promise.all(files.map(async (f) => [f, await loadImage(`${job.resourcesUrl}${f}.png`)] as const)),
  );
  const shot = await loadImage(job.screenshotUrl);
  const { naturalWidth: width, naturalHeight: height } = shot;
  // The screen rounds off the face's outermost pixels in its own way, so both pictures leave them out.
  const pixels = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const cv = Object.assign(document.createElement('canvas'), { width, height });
    const ctx = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    ctx.fillRect(0, 0, width, height);
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, width / 2 - 2, 0, Math.PI * 2);
    ctx.clip();
    draw(ctx);
    return { cv, data: ctx.getImageData(0, 0, width, height).data };
  };
  const view = Object.assign(document.createElement('canvas'), { width: face.size, height: face.size });
  const frames = job.times.map((t) => {
    const data = watchData(new Date(t), { locale: job.locale, hour12: job.hour12, values: job.values });
    compose(view.getContext('2d') as CanvasRenderingContext2D, {
      face,
      meta,
      images,
      data,
      options: job.options,
      ambient: job.ambient,
    });
    // The watch scales the face to its screen.
    return pixels((ctx) => {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(view, 0, 0, width, height);
    });
  });
  const [first] = frames;
  if (first) await post('shot/compare.png', await png(first.cv));
  const difference = imageDifference(
    pixels((ctx) => ctx.drawImage(shot, 0, 0)).data,
    frames.map((f) => f.data),
  );
  return { task: 'compare', width, height, difference };
}

async function run(): Promise<JobResult> {
  const job = (await (await fetch(`${API}/job`)).json()) as Job;
  if (job.task === 'compare') return compare(job);
  const art = (await import(/* @vite-ignore */ job.artUrl)) as FaceArt;
  const { meta, light } = await bakeFace(
    job.face,
    art,
    {
      resource: (name, blob) => post(`resource/${name}.png`, blob),
      shot: (name, blob) => post(`shot/${name}.png`, blob),
    },
    { locale: job.locale },
  );
  return { task: 'bake', meta, light };
}

run().then(
  (result) => post('result', JSON.stringify(result)),
  (e: unknown) => post('error', e instanceof Error ? (e.stack ?? e.message) : String(e)),
);
