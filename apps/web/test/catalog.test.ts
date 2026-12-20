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
  listing,
  parseLiveCatalog,
  readingsIn,
  releaseName,
  sampleNote,
  showFilter,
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
    file: 'cathode/Cathode-2.apk',
    size: 81234,
    preview: 'cathode/Cathode.png',
  };
  it('maps each live face to its file and size', () => {
    const live = parseLiveCatalog(JSON.stringify({ schema: 1, faces: [entry] }));
    expect(live.get('cathode')).toEqual({ version: 2, file: 'cathode/Cathode-2.apk', size: 81234 });
    expect(live.has('orbit')).toBe(false);
  });
  it('refuses links that would leave the catalog', () => {
    for (const file of ['../x.apk', '/cathode/C.apk', 'https://example.com/C.apk', 'cathode/C.png']) {
      expect(() => parseLiveCatalog(JSON.stringify({ schema: 1, faces: [{ ...entry, file }] }))).toThrow();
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

describe('sample readings', () => {
  it('shows sample steps on the default Nocturne dial and hides them in the simpler layouts', () => {
    const dial = face('nokturn');
    expect(defaultOptions(dial)).toEqual({ layout: 'steps' });
    expect(readingsIn(dial, { options: defaultOptions(dial), ambient: false })).toEqual(['steps']);
    expect(readingsIn(dial, { options: { layout: 'plain' }, ambient: false })).toEqual([]);
    expect(readingsIn(dial, { options: { layout: 'date' }, ambient: false })).toEqual([]);
    expect(readingsIn(dial, { options: { layout: 'steps' }, ambient: true })).toEqual([]);
  });

  it('names what a layout shows from the sensors', () => {
    expect(readingsIn(redline, { options: { layout: 'plain' }, ambient: false })).toEqual([]);
    expect(readingsIn(redline, { options: { layout: 'weather' }, ambient: false })).toEqual([
      'battery level',
      'temperature',
    ]);
    expect(readingsIn(redline, { options: { layout: 'body' }, ambient: false })).toEqual(['steps', 'heart rate']);
  });

  it('writes one plain sentence', () => {
    expect(sampleNote([])).toBe('');
    expect(sampleNote(['heart rate'])).toBe('The heart rate here is a sample. Your watch shows your own.');
    expect(sampleNote(['steps'])).toBe('The steps here are samples. Your watch shows your own.');
    expect(sampleNote(['steps', 'heart rate', 'battery level'])).toBe(
      'The steps, heart rate and battery level here are samples. Your watch shows your own.',
    );
    expect(listing(['a', 'b'])).toBe('a and b');
  });
});

describe('category filter', () => {
  const faces = (n: number, categories = 2) =>
    Array.from({ length: n }, (_, i) => ({ category: i % categories ? 'gaming' : 'sci-fi' }) as const);
  it('stays away while the list is short or has one category', () => {
    expect(showFilter(faces(6))).toBe(false);
    expect(showFilter(faces(50, 1))).toBe(false);
    expect(showFilter(faces(50))).toBe(true);
  });
});
