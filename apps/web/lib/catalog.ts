// What the site needs to know about a face beyond its document: which baked files each view draws,
// how they are grouped into atlases, and which readings in a view are only samples.
// Shared by the build (Node) and the page (browser), so no DOM or Node APIs here.

import {
  type BakeMeta,
  type Category,
  type FaceDocument,
  holds,
  type Layer,
  restingFrame,
  type WatchData,
} from '@watchface/core';

/** One way a face can look: a choice for every option, active or always-on. */
export interface View {
  options: Record<string, string>;
  ambient: boolean;
}

/** Strip the color suffix only for a named variant. An ordinary title can include a middle dot. */
export function familyName(face: Pick<FaceDocument, 'name' | 'variant'>): string {
  const suffix = face.variant && ` · ${face.variant.color.en}`;
  return suffix && face.name.en.endsWith(suffix) ? face.name.en.slice(0, -suffix.length) : face.name.en;
}

/** Group only the published faces. The first available color represents its family in the carousel. */
export function groupFaces<T extends { doc: Pick<FaceDocument, 'id' | 'variant'> }>(faces: readonly T[]) {
  const groups = new Map<string, T[]>();
  for (const f of faces) {
    const key = f.doc.variant ? `family:${f.doc.variant.family}` : `face:${f.doc.id}`;
    const group = groups.get(key);
    if (group) group.push(f);
    else groups.set(key, [f]);
  }
  return [...groups.values()].map((variants) => {
    variants.sort(
      (a, b) => (a.doc.variant?.order ?? 0) - (b.doc.variant?.order ?? 0) || a.doc.id.localeCompare(b.doc.id),
    );
    return { ...(variants[0] as T), variants };
  });
}

/** A WebP can stand in for the full-screen first layer, never for a layer above the clock. */
export function animatedForeground(face: FaceDocument, ambient: boolean): FaceDocument | undefined {
  const first = face.active[0];
  if (ambient || !face.animation || first?.type !== 'image' || first.art !== face.animation.art) return;
  return { ...face, active: face.active.slice(1) };
}

/** A face's name in file names: the English name, letters and digits only. */
export function releaseName(face: Pick<FaceDocument, 'name'>): string {
  return face.name.en
    .normalize('NFD')
    .replaceAll('ł', 'l')
    .replaceAll('Ł', 'L')
    .replace(/[^A-Za-z0-9]/g, '');
}

/**
 * Where the face files are served: the repository's catalog branch, next to catalog.json. The build
 * only writes links to it and never reads from it.
 */
export const CATALOG_URL = 'https://raw.githubusercontent.com/Arkazzae/watchface/catalog/';

/** A face's own APK, relative to CATALOG_URL, e.g. cathode/Cathode-1.apk. */
export function faceFile(face: Pick<FaceDocument, 'id' | 'name' | 'version'>): string {
  return `${face.id}/${releaseName(face)}-${face.version}.apk`;
}

/** What the site needs from a live catalog.json entry. */
export interface LiveFace {
  version: number;
  /** Relative to CATALOG_URL. */
  file: string;
  size?: number;
}

/**
 * Reads the live catalog.json (from the catalog branch) into face id to live file. Throws on
 * anything unexpected, so a broken catalog stops the build instead of publishing dead links.
 */
export function parseLiveCatalog(text: string): Map<string, LiveFace> {
  const json = JSON.parse(text) as { schema?: unknown; faces?: unknown };
  if (json.schema !== 1 || !Array.isArray(json.faces))
    throw new Error('catalog.json: expected schema 1 with a faces list');
  const out = new Map<string, LiveFace>();
  for (const f of json.faces as Record<string, unknown>[]) {
    const { id, version, file, size } = f;
    if (typeof id !== 'string' || !/^[a-z0-9-]+$/.test(id)) throw new Error(`catalog.json: bad id ${String(id)}`);
    if (typeof version !== 'number' || !Number.isInteger(version))
      throw new Error(`catalog.json: ${id} has no version`);
    // A plain relative path inside the catalog: no scheme, no leading slash, no "..".
    if (typeof file !== 'string' || !/^[A-Za-z0-9-]+(\/[A-Za-z0-9._-]+)*\.apk$/.test(file) || file.includes('..')) {
      throw new Error(`catalog.json: ${id} has a bad file ${String(file)}`);
    }
    out.set(id, { version, file, ...(typeof size === 'number' && size > 0 ? { size } : {}) });
  }
  return out;
}

export function defaultOptions(face: FaceDocument): Record<string, string> {
  return Object.fromEntries((face.options ?? []).map((o) => [o.id, o.default]));
}

/** Follow options. Without live readings include all possible branches for baking and sample notes. */
export function* visibleLayers(face: FaceDocument, view: View, data?: WatchData): Generator<Layer> {
  function* walk(layers: readonly Layer[]): Generator<Layer> {
    for (const l of layers) {
      if (l.type === 'choice') {
        const option = face.options?.find((o) => o.id === l.option);
        yield* walk(l.cases[view.options[l.option] ?? option?.default ?? ''] ?? []);
      } else if (l.type === 'when') {
        if (data) yield* walk(l.cases.find((c) => holds(c.if, data))?.layers ?? l.else ?? []);
        else {
          yield l;
          for (const c of l.cases) yield* walk(c.layers);
          yield* walk(l.else ?? []);
        }
      } else yield l;
    }
  }
  yield* walk(view.ambient ? face.ambient : face.active);
}

/** Baked files a view needs before compose() can draw it. */
export function filesFor(face: FaceDocument, meta: BakeMeta, view: View, { still = false } = {}): Set<string> {
  const files = new Set<string>();
  const font = (name: string) => {
    for (const f of Object.values(meta.fonts[name]?.glyphs ?? {})) files.add(f);
  };
  for (const l of visibleLayers(face, view)) {
    if (l.type === 'image' || l.type === 'hand' || l.type === 'sequence') {
      const art = meta.art[l.art];
      if (!art) continue;
      const frames = art.frames ?? [art.file];
      if (l.type === 'sequence' && still) {
        const index = restingFrame(l, frames.length);
        if (index !== null) files.add(frames[index] as string);
      } else if (l.type === 'sequence' || (l.type === 'image' && l.frame !== undefined)) {
        for (const file of frames) files.add(file);
      } else files.add(art.file);
    } else if (l.type === 'digits') font(l.font);
    else if (l.type === 'text' && l.bitmap) font(l.font);
  }
  return files;
}

/** TrueType families a view sets text in. */
export function fontsFor(face: FaceDocument, view: View): Set<string> {
  const fonts = new Set<string>();
  for (const l of visibleLayers(face, view)) if (l.type === 'text' && !l.bitmap) fonts.add(l.font);
  return fonts;
}

/** Every view of a face: each combination of choices, active and always-on. */
export function allViews(face: FaceDocument): View[] {
  let combos: Record<string, string>[] = [{}];
  for (const o of face.options ?? []) {
    combos = combos.flatMap((c) => o.choices.map((ch) => ({ ...c, [o.id]: ch.id })));
  }
  return [false, true].flatMap((ambient) => combos.map((options) => ({ options, ambient })));
}

export function viewKey(face: FaceDocument, view: View): string {
  const choices = (face.options ?? []).map((o) => view.options[o.id] ?? o.default);
  return [view.ambient ? 'ambient' : 'active', ...choices].join('.');
}

export interface FileGroup {
  /** Views, by viewKey, that need every file of the group. */
  views: string[];
  files: string[];
  /** Extra frames for one action. Its resting frame stays in the ordinary view atlas. */
  sequence?: string;
}

/**
 * Splits a face's files into groups by the views that use them, so a page loads one picture per group
 * and only the groups for what it shows. Files no view uses are left out.
 */
export function fileGroups(face: FaceDocument, meta: BakeMeta): FileGroup[] {
  const usedBy = new Map<string, string[]>();
  const stills = new Set<string>();
  const owner = new Map<string, string>();
  for (const [art, placement] of Object.entries(meta.art)) {
    for (const file of placement.frames ?? []) owner.set(file, art);
  }
  for (const view of allViews(face)) {
    const key = viewKey(face, view);
    for (const f of filesFor(face, meta, view)) usedBy.set(f, [...(usedBy.get(f) ?? []), key]);
    for (const f of filesFor(face, meta, view, { still: true })) stills.add(f);
  }
  const groups = new Map<string, FileGroup>();
  for (const [file, views] of [...usedBy].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const sequence = stills.has(file) ? undefined : owner.get(file);
    const sig = `${views.join(' ')}:${sequence ?? ''}`;
    const g = groups.get(sig) ?? { views, files: [], sequence };
    g.files.push(file);
    groups.set(sig, g);
  }
  return [...groups.values()];
}

/** Indexes of the groups a view needs. */
export function groupsFor(groups: readonly Pick<FileGroup, 'views'>[], key: string): number[] {
  return groups.flatMap((g, i) => (g.views.includes(key) ? [i] : []));
}

const READINGS: [RegExp, string][] = [
  [/\[STEP_/, 'steps'],
  [/\[HEART_RATE\]/, 'heart rate'],
  [/\[BATTERY_/, 'battery level'],
  [/\[WEATHER\./, 'temperature'],
  [/\[UNREAD_NOTIFICATION_COUNT\]/, 'message count'],
];

/** Readings from the watch's sensors and phone that a view shows, in a fixed order. */
export function readingsIn(face: FaceDocument, view: View): string[] {
  const sources: string[] = [];
  for (const l of visibleLayers(face, view)) {
    if (l.type === 'text') sources.push(...l.values);
    else if (l.type === 'hand') sources.push(l.angle);
    else if (l.type === 'arc') sources.push(l.start, l.end);
    else if (l.type === 'rect' && l.width) sources.push(l.width);
    else if (l.type === 'image') sources.push(...(l.shift ?? []), l.frame ?? '');
    else if (l.type === 'when') sources.push(...l.cases.map((c) => c.if));
  }
  const all = sources.join(' ');
  return READINGS.filter(([re]) => re.test(all)).map(([, name]) => name);
}

/** "a", "a and b", "a, b and c". */
export function listing(items: readonly string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/** The sentence a face page shows under a view with readings a browser cannot have, or ''. */
export function sampleNote(readings: readonly string[]): string {
  if (!readings.length) return '';
  const what = listing(readings);
  return `The ${what} here ${readings.length === 1 && readings[0] !== 'steps' ? 'is a sample' : 'are samples'}. Your watch shows your own.`;
}

export const CATEGORY_NAMES: Record<Category, string> = {
  gaming: 'Gaming',
  'sci-fi': 'Sci-fi',
  fantasy: 'Fantasy',
  useful: 'Useful',
  sport: 'Sport',
  classic: 'Classic',
};

/** A filter by category earns its place only when the list is long enough to need narrowing. */
export const FILTER_FROM = 13;

export function showFilter(faces: readonly Pick<FaceDocument, 'category'>[]): boolean {
  return faces.length >= FILTER_FROM && new Set(faces.map((f) => f.category)).size > 1;
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** Small counts as words, as in running text. */
export function count(n: number): string {
  return WORDS[n] ?? String(n);
}
