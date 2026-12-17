// Compares a watch screenshot with the preview composed for the watch's own time.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BakeMeta, Value } from '@watchface/core';
import type { CompareResult } from '@watchface/render/job';
import { Adb, isHour12, secondsBetween } from './adb.ts';
import { loadFace } from './build.ts';
import { runPage } from './page-runner.ts';
import { facePaths, ROOT } from './paths.ts';
import { UsageError } from './tools.ts';

/** Mean difference, on the 0–255 scale, above which the comparison fails. */
export const MEAN_LIMIT = 0.5;

export interface CompareOptions {
  serial?: string;
  options: Record<string, string>;
  ambient: boolean;
  /** Readings to compose with instead of the preview's sample values. */
  values: Record<string, Value>;
}

export async function compare(id: string, { serial, options, ambient, values }: CompareOptions) {
  const face = loadFace(id);
  const paths = facePaths(id);
  if (!existsSync(paths.meta)) throw new UsageError(`No build of ${id}. Run: pnpm face build ${id}`);
  const meta = JSON.parse(readFileSync(paths.meta, 'utf8')) as BakeMeta;
  for (const [option, choice] of Object.entries(options)) {
    const o = face.options?.find((x) => x.id === option);
    if (!o?.choices.some((ch) => ch.id === choice)) throw new UsageError(`${id} has no option ${option}=${choice}`);
  }

  const adb = new Adb(serial);
  const locale = adb.locale();
  const hour12 = isHour12(adb.shell('settings', 'get', 'system', 'time_12_24'), locale);
  const battery = adb.battery();
  const readings = { ...(battery === undefined ? {} : { BATTERY_PERCENT: battery }), ...values };
  const start = adb.time();
  const png = adb.screenshot();
  const end = adb.time();

  const dir = join(paths.dist, 'compare');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'screen.png'), png);
  const rel = (p: string) => p.replace(ROOT, '');
  const result = (await runPage(
    {
      task: 'compare',
      face,
      meta,
      resourcesUrl: `${rel(paths.drawable)}/`,
      screenshotUrl: `${rel(dir)}/screen.png`,
      times: secondsBetween(start, end),
      hour12,
      locale: locale || 'en-US',
      options,
      ambient,
      values: readings,
    },
    { shots: dir },
  )) as CompareResult;

  const d = result.difference;
  const total = d.compared + d.masked;
  console.log(
    `${result.width}×${result.height}, watch time ${start}–${end}, ${hour12 ? '12' : '24'}-hour, locale ${locale || 'unknown'}`,
  );
  const shown = Object.entries(readings).map(([k, v]) => `${k}=${v}`);
  if (shown.length) console.log(`Readings: ${shown.join(', ')}; the rest are the preview's sample values.`);
  console.log(
    `Mean difference ${d.mean.toFixed(3)} / 255, max ${d.max}, over ${d.compared} pixels; ${d.masked} (${((100 * d.masked) / total).toFixed(2)}%) left out as moving.`,
  );
  console.log(`Screenshot and preview: ${rel(dir).slice(1)}/screen.png, compare.png`);
  if (d.mean > MEAN_LIMIT) {
    process.exitCode = 1;
    console.error(
      `The mean is above ${MEAN_LIMIT}. Check the option (--option), always-on mode (--ambient) and readings (--set).`,
    );
  }
}
