import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FaceDocument } from '@watchface/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { builtFaces, catalogFaces } from '../scripts/sources.ts';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'watchface-sources-'));
});
afterEach(() => rmSync(dir, { recursive: true }));

function put(path: string, content = path) {
  mkdirSync(join(dir, path, '..'), { recursive: true });
  writeFileSync(join(dir, path), content);
}

const entry = (id: string, en: string) => ({
  id,
  version: 1,
  name: { en },
  category: 'sci-fi',
  file: `${id}/${en}-1.apk`,
  size: 1000,
  preview: `${id}/${en}-1.png`,
  ambient: `${id}/${en}-1-always-on.png`,
});

describe('CATALOG_DIR', () => {
  it('gives exactly the live faces with their live pictures, by name', () => {
    put('catalog.json', JSON.stringify({ schema: 1, faces: [entry('pulsar', 'Pulsar'), entry('orbit', 'Orbit')] }));
    for (const f of ['orbit/Orbit-1', 'pulsar/Pulsar-1', 'pulsar/Pulsar-0']) {
      put(`${f}.png`);
      put(`${f}-always-on.png`);
    }
    const faces = catalogFaces(dir);
    expect(faces.map((f) => [f.doc.id, f.file, f.size])).toEqual([
      ['orbit', 'orbit/Orbit-1.apk', 1000],
      ['pulsar', 'pulsar/Pulsar-1.apk', 1000],
    ]);
    expect(String(faces[1]?.preview())).toBe('pulsar/Pulsar-1.png');
    expect(String(faces[1]?.ambient())).toBe('pulsar/Pulsar-1-always-on.png');
  });

  it('fails on a missing catalog and names every missing picture', () => {
    expect(() => catalogFaces(dir)).toThrow(/no catalog\.json/);
    put('catalog.json', JSON.stringify({ schema: 1, faces: [entry('orbit', 'Orbit')] }));
    put('orbit/Orbit-1.png');
    expect(() => catalogFaces(dir)).toThrow(/: orbit\/Orbit-1-always-on\.png$/);
  });
});

describe('local builds', () => {
  it('takes only faces whose current version is built', () => {
    const doc = (id: string, version: number) => ({ id, version, name: { en: id } }) as FaceDocument;
    for (const id of ['orbit', 'pulsar']) {
      put(`${id}/${id}-1.apk`, 'four');
      put(`${id}/preview/ambient.png`);
    }
    const faces = builtFaces(dir, [doc('orbit', 1), doc('pulsar', 2), doc('koi', 1)]);
    expect(faces.map((f) => [f.doc.id, f.file, f.size])).toEqual([['orbit', 'orbit/orbit-1.apk', 4]]);
  });
});
