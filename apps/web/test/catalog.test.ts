import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BakeMeta, FaceDocument } from '@watchface/core';
import { describe, expect, it } from 'vitest';
import {
  allViews,
  defaultOptions,
  faceFile,
  fileGroups,
  filesFor,
  groupsFor,
  parseLiveCatalog,
  releaseName,
  viewKey,
} from '../lib/catalog.ts';

const root = join(import.meta.dirname, '../../..');
const face = (id: string) => JSON.parse(readFileSync(join(root, 'faces', id, 'face.json'), 'utf8')) as FaceDocument;

const redline = face('redline');
// A made-up bake: every art layer gets its own file, every font two glyphs.
function fakeMeta(f: FaceDocument): BakeMeta {
  const meta: BakeMeta = { art: {}, fonts: {} };
  const walk = (layers: FaceDocument['active']) => {
    for (const l of layers) {
      if (l.type === 'image' || l.type === 'hand') meta.art[l.art] = { file: `art_${l.art}`, x: 0, y: 0, w: 1, h: 1 };
      if (l.type === 'digits' || (l.type === 'text' && l.bitmap))
        meta.fonts[l.font] = { w: 1, h: 1, glyphs: { '0': `${l.font}_30`, '1': `${l.font}_31` } };
      if (l.type === 'choice') for (const c of Object.values(l.cases)) walk(c);
    }
  };
  walk(f.active);
  walk(f.ambient);
  return meta;
}

describe('faceFile', () => {
  it('names the APK from the id, the English name and the version', () => {
    expect(faceFile({ id: 'cathode', name: { en: 'Cathode' }, version: 1 })).toBe('cathode/Cathode-1.apk');
    expect(faceFile({ id: 'ds9', name: { en: 'Deep Space 9!' }, version: 3 })).toBe('ds9/DeepSpace9-3.apk');
  });
});

describe('parseLiveCatalog', () => {
  const entry = {
    id: 'cathode',
    version: 2,
    name: { en: 'Cathode' },
    category: 'gaming',
    file: 'cathode/Cathode-2.apk',
    size: 81234,
    preview: 'cathode/Cathode-2.png',
    ambient: 'cathode/Cathode-2-always-on.png',
  };
  const parse = (...faces: object[]) => parseLiveCatalog(JSON.stringify({ schema: 1, faces }));

  it('reads what the wall shows of each live face', () => {
    const { id, version, name, category, ...files } = entry;
    expect(parse(entry)).toEqual([{ doc: { id, version, name, category }, ...files }]);
    const variant = { family: 'prad', color: { en: 'Iris' }, swatch: '#FF6D9E', order: 1 };
    expect(parse({ ...entry, variant })[0]?.doc.variant).toEqual(variant);
  });
  it('refuses entries that the wall cannot show', () => {
    expect(() => parse()).toThrow(/no faces/);
    expect(() => parse(entry, entry)).toThrow(/twice/);
    for (const change of [
      { id: '../x' },
      { name: {} },
      { category: 'toString' },
      { variant: { family: 'prad', color: { en: 'Iris' }, swatch: 'red;', order: 1 } },
      { preview: undefined },
      { ambient: '../a.png' },
    ]) {
      expect(() => parse({ ...entry, ...change })).toThrow(/catalog\.json/);
    }
  });
  it('refuses links that would leave the catalog', () => {
    for (const file of ['../x.apk', '/cathode/C.apk', 'https://example.com/C.apk', 'cathode/C.png']) {
      expect(() => parse({ ...entry, file })).toThrow();
    }
  });
  it('refuses another schema', () => {
    expect(() => parseLiveCatalog(JSON.stringify({ schema: 2, faces: [] }))).toThrow();
  });
});

describe('releaseName', () => {
  it('keeps letters and digits of the English name, as the release workflow does', () => {
    expect(releaseName(redline)).toBe('Redline');
    expect(releaseName({ name: { en: 'Deep Space 9!' } })).toBe('DeepSpace9');
    expect(releaseName({ name: { en: 'Prąd · Azure' } })).toBe('PradAzure');
    expect(releaseName({ name: { en: 'Grań · Midnight' } })).toBe('GranMidnight');
  });
});

describe('views and files', () => {
  const meta = fakeMeta(redline);

  it('lists every layout, active and always-on', () => {
    const keys = allViews(redline).map((v) => viewKey(redline, v));
    expect(keys).toEqual([
      'active.plain',
      'active.weather',
      'active.body',
      'ambient.plain',
      'ambient.weather',
      'ambient.body',
    ]);
  });

  it('takes only the files of the chosen layout', () => {
    const plain = filesFor(redline, meta, { options: { layout: 'plain' }, ambient: false });
    expect(plain.has('art_autoLabel')).toBe(true);
    expect(plain.has('art_readout')).toBe(false);
    const ambient = filesFor(redline, meta, { options: defaultOptions(redline), ambient: true });
    expect([...ambient].sort()).toEqual(['art_ambientCap', 'art_ambientHour', 'art_ambientMarks', 'art_ambientMinute']);
  });

  it('groups files so that each view loads exactly what it draws', () => {
    for (const id of ['cathode', 'orbit', 'perimeter', 'pulsar', 'redline', 'shelter']) {
      const f = face(id);
      const m = fakeMeta(f);
      const groups = fileGroups(f, m);
      const all = groups.flatMap((g) => g.files);
      expect(new Set(all).size).toBe(all.length);
      for (const view of allViews(f)) {
        const loaded = new Set(groupsFor(groups, viewKey(f, view)).flatMap((i) => groups[i]?.files ?? []));
        expect(loaded).toEqual(filesFor(f, m, view));
      }
    }
  });
});
