// The faces on the wall and their ready pictures: from a copy of the live catalog, or for local work
// from the faces built in dist/.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { FaceDocument } from '@watchface/core';
import { faceFile, parseLiveCatalog } from '../lib/catalog.ts';
import type { Listed } from '../lib/gallery.ts';

export interface SourceFace extends Listed {
  /** Read the 480 px PNG files. */
  preview: () => Buffer;
  ambient: () => Buffer;
}

/** Exactly the faces that are live, with their live pictures, files and sizes. */
export function catalogFaces(dir: string): SourceFace[] {
  const path = join(dir, 'catalog.json');
  if (!existsSync(path)) throw new Error(`CATALOG_DIR has no catalog.json: ${resolve(dir)}`);
  const live = parseLiveCatalog(readFileSync(path, 'utf8'));
  const missing = live.flatMap((f) => [f.preview, f.ambient]).filter((p) => !existsSync(join(dir, p)));
  if (missing.length) throw new Error(`CATALOG_DIR lacks pictures that catalog.json names: ${missing.join(', ')}`);
  return live
    .map(({ doc, file, size, preview, ambient }) => ({
      doc,
      file,
      size,
      preview: () => readFileSync(join(dir, preview)),
      ambient: () => readFileSync(join(dir, ambient)),
    }))
    .sort((a, b) => a.doc.name.en.localeCompare(b.doc.name.en));
}

/** The faces whose current version is built in `dist`. */
export function builtFaces(dist: string, docs: readonly FaceDocument[]): SourceFace[] {
  return docs.flatMap((doc) => {
    const apk = join(dist, doc.id, `${doc.id}-${doc.version}.apk`);
    const ambient = join(dist, doc.id, 'preview/ambient.png');
    if (!existsSync(apk) || !existsSync(ambient)) return [];
    return {
      doc,
      file: faceFile(doc),
      size: statSync(apk).size,
      preview: () => execFileSync('unzip', ['-p', apk, 'res/drawable-nodpi-v4/preview.png'], { maxBuffer: 1 << 25 }),
      ambient: () => readFileSync(ambient),
    };
  });
}
