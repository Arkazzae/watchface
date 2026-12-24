// The content of the home page, worked out from the faces the site shows.

import { type Category, type FaceDocument, triggers } from '@watchface/core';
import {
  allViews,
  CATALOG_URL,
  CATEGORY_NAMES,
  type FaceInfo,
  familyName,
  groupFaces,
  visibleLayers,
} from './catalog.ts';
import { formatSize } from './format.ts';
import type { GalleryFace } from './site.ts';

export interface Listed {
  doc: FaceInfo;
  /** The APK, relative to CATALOG_URL. */
  file: string;
  size?: number;
}

export type Family = Listed & { variants: Listed[] };

export interface Group {
  id: Category;
  name: string;
  families: Family[];
}

/** The categories that have designs, in the order of the wall. */
export function categoryGroups(faces: readonly Listed[]): Group[] {
  const families = groupFaces(faces);
  return (Object.keys(CATEGORY_NAMES) as Category[])
    .map((id) => ({ id, name: CATEGORY_NAMES[id], families: families.filter((f) => f.doc.category === id) }))
    .filter((g) => g.families.length);
}

export const designs = (n: number) => `${n} ${n === 1 ? 'design' : 'designs'}`;

/** Every face in the order of the wall, colors of a family next to each other. */
export function galleryFaces(groups: readonly Group[], descriptions: ReadonlyMap<string, string>): GalleryFace[] {
  return groups.flatMap((g) =>
    g.families.flatMap((family) =>
      family.variants.map(({ doc, file, size }) => ({
        id: doc.id,
        family: family.doc.id,
        name: familyName(doc),
        color: doc.variant?.color.en,
        swatch: doc.variant?.swatch,
        about: descriptions.get(doc.name.en) ?? descriptions.get(familyName(doc)) ?? '',
        apk: CATALOG_URL + file,
        size: size === undefined ? undefined : formatSize(size),
      })),
    ),
  );
}

/** Live dials for the first screen, best first. The later ones are for a catalog without the first. */
const FEATURED = ['lis', 'koi', 'kurs', 'mainspring', 'buddy', 'prad', 'gran', 'orbit'];
const DIALS = 3;

/** Falls back to any other face, so that a build of one or two local faces has live dials too. */
export function pickFeatured<T extends { id: string }>(faces: readonly T[]): T[] {
  const rank = ({ id }: T) => (FEATURED.includes(id) ? FEATURED.indexOf(id) : FEATURED.length);
  return [...faces].sort((a, b) => rank(a) - rank(b)).slice(0, DIALS);
}

/** Whether a tap on the dial starts an animation. */
export function reactsToTap(face: FaceDocument): boolean {
  return allViews(face).some(
    (view) =>
      !view.ambient &&
      [...visibleLayers(face, view)].some((layer) => layer.type === 'sequence' && triggers(layer).includes('tap')),
  );
}
