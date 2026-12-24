// Writes files into the built site.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { ROOT } from '../../../packages/cli/src/paths.ts';
import { BASE } from '../lib/site.ts';

// WEB_OUT builds somewhere else, for example next to a dist that is being served.
export const DIST = process.env.WEB_OUT ? resolve(process.env.WEB_OUT) : join(ROOT, 'apps/web/dist');

export const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex').slice(0, 10);

export function write(path: string, content: Uint8Array | string) {
  const out = join(DIST, path);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, content);
}

/** Writes under a name that changes with the content; returns the URL. */
export function emit(content: Uint8Array | string, dir: string, name: string, ext: string): string {
  const path = `${dir}/${name}.${hash(content)}${ext}`;
  write(path, content);
  return BASE + path;
}

export const emitFile = (from: string, dir: string, name: string) => emit(readFileSync(from), dir, name, extname(from));
