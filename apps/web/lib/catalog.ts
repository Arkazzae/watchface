// What the site needs to know about a face: its family, its files in the catalog, and which baked
// files each view of a live dial draws. Shared by the build (Node) and the page (browser), so no DOM
// or Node APIs here.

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

/** Group only the published faces. The first available color represents its family on the wall. */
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

/** What the wall shows of a face. A live catalog.json entry has all of it, and so does face.json. */
export type FaceInfo = Pick<FaceDocument, 'id' | 'version' | 'name' | 'category' | 'variant'>;

export interface LiveFace {
  doc: FaceInfo;
  /** Paths relative to CATALOG_URL. */
  file: string;
  preview: string;
  ambient: string;
  size?: number;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * Reads the live catalog.json (from the catalog branch). Throws on anything unexpected, so a broken
 * catalog stops the build instead of publishing dead links.
 */
export function parseLiveCatalog(text: string): LiveFace[] {
  const json: unknown = JSON.parse(text);
  if (!isRecord(json) || json.schema !== 1 || !Array.isArray(json.faces)) {
    throw new Error('catalog.json: expected schema 1 with a faces list');
  }
  if (!json.faces.length) throw new Error('catalog.json lists no faces');
  const seen = new Set<string>();
  return json.faces.map((f: unknown) => {
    const { id, version, name, category, variant, size, ...paths } = isRecord(f) ? f : {};
    if (typeof id !== 'string' || !/^[a-z0-9_-]+$/.test(id)) throw new Error(`catalog.json: bad id ${String(id)}`);
    const bad = (what: string) => new Error(`catalog.json: ${id} has ${what}`);
    if (seen.has(id)) throw new Error(`catalog.json lists ${id} twice`);
    seen.add(id);
    if (typeof version !== 'number' || !Number.isInteger(version)) throw bad('no version');
    if (!isRecord(name) || typeof name.en !== 'string' || !name.en) throw bad('no English name');
    if (typeof category !== 'string' || !Object.hasOwn(CATEGORY_NAMES, category)) {
      throw bad(`an unknown category ${String(category)}`);
    }
    // A plain relative path inside the catalog: no scheme, no leading slash, no "..".
    const path = (key: string, ext: string) => {
      const p = paths[key];
      if (
        typeof p !== 'string' ||
        !/^[A-Za-z0-9_-]+(\/[A-Za-z0-9._-]+)*$/.test(p) ||
        p.includes('..') ||
        !p.endsWith(ext)
      ) {
        throw bad(`a bad ${key} ${String(p)}`);
      }
      return p;
    };
    return {
      doc: {
        id,
        version,
        name: { en: name.en },
        category: category as Category,
        ...(variant === undefined ? {} : { variant: parseVariant(variant, bad) }),
      },
      file: path('file', '.apk'),
      preview: path('preview', '.png'),
      ambient: path('ambient', '.png'),
      ...(typeof size === 'number' && size > 0 ? { size } : {}),
    };
  });
}

function parseVariant(v: unknown, bad: (what: string) => Error): NonNullable<FaceDocument['variant']> {
  if (
    !isRecord(v) ||
    typeof v.family !== 'string' ||
    typeof v.order !== 'number' ||
    typeof v.swatch !== 'string' ||
    !/^#[0-9a-f]{6}$/i.test(v.swatch) ||
    !isRecord(v.color) ||
    typeof v.color.en !== 'string'
  ) {
    throw bad('a bad variant');
  }
  return { family: v.family, order: v.order, swatch: v.swatch, color: { en: v.color.en } };
}

export function defaultOptions(face: FaceDocument): Record<string, string> {
  return Object.fromEntries((face.options ?? []).map((o) => [o.id, o.default]));
}

/** Follow options. Without live readings include all possible branches, as baking needs them. */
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

/** Category names, in the order of the wall. */
export const CATEGORY_NAMES: Record<Category, string> = {
  fantasy: 'Fantasy',
  sport: 'Sport',
  classic: 'Classic',
  gaming: 'Gaming',
  useful: 'Useful',
  'sci-fi': 'Sci-fi',
};
