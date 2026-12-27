// WebP files, made with the command line tools of the WebP project.

import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { PICTURE } from '../lib/site.ts';
import { BAKE_DIR } from './bake.ts';
import { hash } from './out.ts';
import { decodePam, decodePng, samePixels } from './png.ts';

const run = promisify(execFile);
const CACHE = join(BAKE_DIR, '.webp');

/** Runs the work on every item, a few at a time, and returns the results in order. */
export async function mapFew<T, R>(items: readonly T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  const queue = items.entries();
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (const [i, item] of queue) out[i] = await work(item);
    }),
  );
  return out;
}

export function requireWebpTools() {
  for (const tool of ['cwebp', 'dwebp', 'webpmux', 'img2webp']) {
    try {
      execFileSync(tool, ['-version'], { stdio: 'ignore' });
    } catch {
      throw new Error(`${tool} not found. Install the WebP tools: brew install webp, or apt-get install webp.`);
    }
  }
}

/** Keeps a result under the hash of what it was made from. `make` gets an empty folder to work in. */
async function cached(
  kind: string,
  source: Uint8Array,
  settings: string[],
  make: (dir: string, out: string) => Promise<void>,
): Promise<string> {
  const file = join(CACHE, `${kind}-${hash(source)}-${hash(settings.join(' '))}.webp`);
  if (existsSync(file)) return file;
  mkdirSync(CACHE, { recursive: true });
  const dir = mkdtempSync(join(CACHE, 'tmp-'));
  try {
    const out = join(dir, 'out.webp');
    await make(dir, out);
    renameSync(out, file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return file;
}

const DAY = ['-q', '90', '-sharp_yuv'];
// Keeps the thin lines clean and is no larger here than a lossy file.
const NIGHT = ['-near_lossless', '60'];

/** A picture for the wall; returns the path of the WebP. */
export function wallPicture(png: Buffer, night: boolean): Promise<string> {
  const settings = [...(night ? NIGHT : DAY), '-m', '6', '-resize', String(PICTURE), String(PICTURE)];
  return cached('wall', png, settings, async (dir, out) => {
    const from = join(dir, 'in.png');
    writeFileSync(from, png);
    await run('cwebp', ['-quiet', ...settings, from, '-o', out]);
  });
}

/**
 * A looping background takes 3 to 4 MB in a face, made for the whole screen of a watch. The dials
 * here are small, so a lighter copy will do. The frames keep their durations.
 */
export async function lighterMotion(from: string): Promise<string> {
  const settings = ['-lossy', '-q', '65', '-m', '4'];
  const copy = await cached('motion', readFileSync(from), settings, async (dir, out) => {
    const { stdout } = await run('webpmux', ['-info', from]);
    // No.: width height alpha x_offset y_offset duration ...
    const durations = [...stdout.matchAll(/^\s*\d+:\s+\d+\s+\d+\s+\w+\s+\d+\s+\d+\s+(\d+)/gm)].map((m) => String(m[1]));
    if (!durations.length) throw new Error(`${from} has no animation frames`);
    const frames = await mapFew([...durations.keys()], async (i) => {
      const frame = join(dir, `${i}.webp`);
      await run('webpmux', ['-get', 'frame', String(i + 1), from, '-o', frame]);
      return ['-d', durations[i] as string, ...settings, frame];
    });
    await run('img2webp', ['-loop', '0', '-kmin', '0', ...frames.flat(), '-o', out]);
  });
  return statSync(copy).size < statSync(from).size ? copy : from;
}

/**
 * Returns the path to serve for an atlas: a lossless WebP next to `png`, or `png` itself when the
 * WebP is larger or decodes to other RGBA bytes, transparent pixels included.
 */
export async function losslessWebp(png: string): Promise<string> {
  const webp = png.replace(/\.png$/, '.webp');
  if (existsSync(webp) && statSync(webp).mtimeMs >= statSync(png).mtimeMs) return webp;
  const dir = mkdtempSync(join(dirname(png), 'tmp-'));
  try {
    const out = join(dir, 'out.webp');
    const pam = join(dir, 'out.pam');
    // A faster lossless preset keeps full-catalog builds practical. Verify every pixel below.
    await run('cwebp', ['-quiet', '-lossless', '-exact', '-z', '2', '-mt', png, '-o', out]);
    await run('dwebp', ['-quiet', '-pam', out, '-o', pam]);
    const same = samePixels(decodePng(readFileSync(png)), decodePam(readFileSync(pam)));
    if (!same || statSync(out).size >= statSync(png).size) return png;
    renameSync(out, webp);
    return webp;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
