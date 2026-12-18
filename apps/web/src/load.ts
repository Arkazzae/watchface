// Loads a face's data and only the pictures and fonts a view needs. Everything is cached, so a
// face drawn in two places, or shown again, is fetched once.

import { filesFor, fontsFor, groupsFor, type View, viewKey } from '../lib/catalog.ts';
import type { FaceData, SiteData, SiteFace } from '../lib/site.ts';

const data = new Map<string, Promise<FaceData>>();
const groups = new Map<string, Promise<Record<string, ImageBitmap>>>();
const fonts = new Map<string, Promise<void>>();

let site: SiteData | undefined;

export function siteData(): SiteData {
  if (!site) {
    const el = document.getElementById('site-data');
    site = el?.textContent ? (JSON.parse(el.textContent) as SiteData) : { faces: [] };
  }
  return site;
}

export function siteFace(id: string): SiteFace | undefined {
  return siteData().faces.find((f) => f.id === id);
}

export function faceData(face: Pick<SiteFace, 'id' | 'data'>): Promise<FaceData> {
  let p = data.get(face.id);
  if (!p) {
    p = fetch(face.data).then((r) => {
      if (!r.ok) throw new Error(`${face.data}: HTTP ${r.status}`);
      return r.json() as Promise<FaceData>;
    });
    data.set(face.id, p);
  }
  return p;
}

function group(url: string, rects: FaceData['groups'][number]['rects']) {
  let p = groups.get(url);
  if (!p) {
    p = (async () => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
      const atlas = await createImageBitmap(await r.blob());
      const out: Record<string, ImageBitmap> = {};
      await Promise.all(
        Object.entries(rects).map(async ([file, [x, y, w, h]]) => {
          out[file] = await createImageBitmap(atlas, x, y, w, h);
        }),
      );
      atlas.close();
      return out;
    })();
    groups.set(url, p);
  }
  return p;
}

function font(family: string, url: string | undefined) {
  let p = fonts.get(family);
  if (!p) {
    if (!url) throw new Error(`no file for the font ${family}`);
    const f = new FontFace(family, `url(${url})`);
    p = f.load().then(() => {
      document.fonts.add(f);
    });
    fonts.set(family, p);
  }
  return p;
}

/**
 * Pictures for compose(); resolves once every file and font of the view is ready. The small
 * pictures draw the same face for dials shown at about 300 pixels or less.
 */
export async function viewImages(
  d: FaceData,
  view: View,
  { small = false } = {},
): Promise<Record<string, ImageBitmap>> {
  const key = viewKey(d.face, view);
  const [parts] = await Promise.all([
    Promise.all(
      groupsFor(d.groups, key).map((i) => {
        const g = d.groups[i] as FaceData['groups'][number];
        return small ? group(g.small.url, g.small.rects) : group(g.url, g.rects);
      }),
    ),
    Promise.all([...fontsFor(d.face, view)].map((f) => font(f, d.fonts[f]))),
  ]);
  const images = Object.assign({}, ...parts) as Record<string, ImageBitmap>;
  for (const f of filesFor(d.face, d.meta, view)) {
    if (!images[f]) throw new Error(`${d.face.id}: ${f} is in no group of ${key}`);
  }
  return images;
}
