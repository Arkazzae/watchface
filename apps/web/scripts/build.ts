// Builds the site into apps/web/dist, for https://arkazzae.github.io/watchface/.
// The wall uses the pictures made with each release. Every color also has live layers, baked from source.

import { readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { type FaceDocument, textFonts } from '@watchface/core';
import { build } from 'vite';
import { ROOT } from '../../../packages/cli/src/paths.ts';
import { familyName } from '../lib/catalog.ts';
import { faceDescriptions } from '../lib/changelog.ts';
import { categoryGroups, pickFeatured } from '../lib/gallery.ts';
import { renderGuide } from '../lib/guide.ts';
import { BASE, type FaceData, pictureUrl } from '../lib/site.ts';
import { prototypes } from '../lib/upcoming.ts';
import { BAKE_DIR, bakeAll, loadFaces } from './bake.ts';
import { DIST, emit, emitFile, write } from './out.ts';
import { type Assets, guidePage, homePage, notFoundPage, redirects, type Site } from './pages.ts';
import { REPO, releaseSize } from './release.ts';
import { builtFaces, catalogFaces, type SourceFace } from './sources.ts';
import { lighterMotion, losslessWebp, mapFew, requireWebpTools, wallPicture } from './webp.ts';

const WEB = join(ROOT, 'apps/web');

/**
 * With CATALOG_DIR (catalog.json from the catalog branch and the pictures it names), the site shows
 * exactly the live faces. Without it, as in a local build, it shows the faces built in dist/, or in
 * the folder FACES_DIST.
 */
function sourceFaces(docs: FaceDocument[]): SourceFace[] {
  if (process.env.CATALOG_DIR) {
    const live = catalogFaces(process.env.CATALOG_DIR);
    console.log(`Live catalog: ${live.length} faces.`);
    return live;
  }
  const dist = resolve(process.env.FACES_DIST || join(ROOT, 'dist'));
  const built = builtFaces(dist, docs);
  if (!built.length) {
    throw new Error(
      `No face is built in ${dist}. Run pnpm face build <id> for the faces to show, or set CATALOG_DIR to a copy of the live catalog (see CONTRIBUTING.md).`,
    );
  }
  const left = docs.length - built.length;
  console.log(`${built.length} built faces.${left ? ` ${left} left out, because their version is not built.` : ''}`);
  return built;
}

async function bundle(): Promise<Assets> {
  await build({
    configFile: false,
    root: WEB,
    base: BASE,
    logLevel: 'warn',
    publicDir: false,
    build: {
      outDir: DIST,
      emptyOutDir: true,
      manifest: true,
      target: 'es2022',
      assetsInlineLimit: 0,
      rollupOptions: { input: ['gallery.ts', 'guide.ts', 'style.css'].map((f) => join(WEB, 'src', f)) },
    },
  });
  const manifest = JSON.parse(readFileSync(join(DIST, '.vite/manifest.json'), 'utf8')) as Record<
    string,
    { file: string }
  >;
  rmSync(join(DIST, '.vite'), { recursive: true });
  const url = (source: string) => {
    const file = manifest[source]?.file;
    if (!file) throw new Error(`Vite did not build ${source}`);
    return BASE + file;
  };
  return {
    css: url('src/style.css'),
    font: url('src/fonts/instrument-sans.woff2'),
    gallery: url('src/gallery.ts'),
    guide: url('src/guide.ts'),
  };
}

/** Layers, data and fonts for the full gallery. */
async function liveDials(docs: FaceDocument[]): Promise<Map<string, string>> {
  const baked = await bakeAll(docs);
  const out = new Map<string, string>();
  for (const [i, doc] of docs.entries()) {
    const b = baked[i];
    if (!b || b.id !== doc.id) throw new Error(`bake result missing for ${doc.id}`);
    const dir = `live/${doc.id}`;
    const groups = await mapFew(b.groups, async ({ file, ...g }) => ({
      ...g,
      url: emitFile(await losslessWebp(join(BAKE_DIR, doc.id, file)), dir, file.replace(/\.png$/, '')),
    }));
    const fonts = Object.fromEntries(
      [...textFonts(doc)].map((f) => [f, emitFile(join(ROOT, 'fonts', `${f}.ttf`), 'live/fonts', f)]),
    );
    const data: FaceData = { face: doc, meta: b.meta, groups, fonts };
    if (doc.animation) {
      const motion = await lighterMotion(join(ROOT, 'faces', doc.id, doc.animation.file));
      data.animationUrl = emitFile(motion, dir, 'motion');
    }
    out.set(doc.id, emit(JSON.stringify(data), dir, 'face', '.json'));
  }
  return out;
}

async function main() {
  requireWebpTools();
  const docs = loadFaces();
  const faces = sourceFaces(docs);
  const listed = new Set(faces.map((f) => f.doc.id));
  const candidates = docs.filter((d) => listed.has(d.id));
  if (!candidates.length) throw new Error('none of the live faces is in faces/');

  const descriptions = faceDescriptions(readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8'));
  for (const { doc } of faces) {
    if (!descriptions.has(doc.name.en) && !descriptions.has(familyName(doc))) {
      console.warn(`Warning: CHANGELOG.md has no line about ${doc.name.en}.`);
    }
  }

  const assets = await bundle();
  const [live] = await Promise.all([
    liveDials(candidates),
    mapFew(faces, async (f) => {
      for (const night of [false, true]) {
        const file = await wallPicture(night ? f.ambient() : f.preview(), night);
        write(pictureUrl(f.doc.id, night).slice(BASE.length), readFileSync(file));
      }
    }),
  ]);
  const upcoming = prototypes.filter((p) => !listed.has(p.id));
  await mapFew(upcoming, async ({ id }) => {
    for (const night of [false, true]) {
      const png = readFileSync(join(BAKE_DIR, 'upcoming', `${id}${night ? '-aod' : ''}.png`));
      const file = await wallPicture(png, night);
      write(pictureUrl(id, night).slice(BASE.length), readFileSync(file));
    }
  });
  console.log(`Live dials: ${live.size} published, ${upcoming.length} upcoming.`);

  const site: Site = {
    groups: categoryGroups(faces),
    featured: pickFeatured(candidates).map((doc) => ({ doc, data: live.get(doc.id) as string })),
    live,
    upcoming,
    descriptions,
    guide: renderGuide(
      readFileSync(join(ROOT, 'docs/INSTALL.md'), 'utf8'),
      `https://github.com/${REPO}/blob/main/docs/`,
    ),
    appSize: releaseSize('watchface.apk'),
    assets,
  };
  for (const f of ['icon-small.svg', 'icon-512.png', 'social.png']) {
    write(`brand/${f}`, readFileSync(join(ROOT, 'brand', f)));
  }
  write('index.html', homePage(site));
  write('get/index.html', guidePage(site));
  write('404.html', notFoundPage(site));
  for (const [path, html] of redirects(faces, descriptions)) write(path, html);
  // Pages would otherwise run Jekyll over the files.
  write('.nojekyll', '');
  console.log(`Built the site into ${DIST}`);
}

await main();
