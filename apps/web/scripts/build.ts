// Builds the site into apps/web/dist, for https://arkazzae.github.io/watchface/.
// Bakes the faces (cached), bundles the script and styles with Vite, writes every page.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { textFonts } from '@watchface/core';
import { build } from 'vite';
import { ROOT } from '../../../packages/cli/src/paths.ts';
import { faceFile, familyName, groupFaces, type LiveFace, parseLiveCatalog } from '../lib/catalog.ts';
import { faceDescriptions } from '../lib/changelog.ts';
import { renderGuide } from '../lib/guide.ts';
import { BASE, type FaceData } from '../lib/site.ts';
import { BAKE_DIR, bakeAll, loadFaces } from './bake.ts';
import { type Assets, facePage, guidePage, homePage, notFoundPage, type PageFace, type Site } from './pages.ts';
import { REPO, releaseSizes } from './release.ts';
import { haveWebpTools, losslessWebp } from './webp.ts';

const WEB = join(ROOT, 'apps/web');
// WEB_OUT builds somewhere else, for example next to a dist that is being served.
const DIST = process.env.WEB_OUT ? resolve(process.env.WEB_OUT) : join(WEB, 'dist');

const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex').slice(0, 10);

/** Copies a file into dist under a name that changes with its content; returns its URL. */
function emit(from: string, dir: string, name: string): string {
  const bytes = readFileSync(from);
  const ext = extname(from);
  const file = `${name}.${hash(bytes)}${ext}`;
  mkdirSync(join(DIST, dir), { recursive: true });
  writeFileSync(join(DIST, dir, file), bytes);
  return `${BASE}${dir}/${file}`;
}

function emitText(text: string, dir: string, name: string, ext: string): string {
  const file = `${name}.${hash(text)}${ext}`;
  mkdirSync(join(DIST, dir), { recursive: true });
  writeFileSync(join(DIST, dir, file), text);
  return `${BASE}${dir}/${file}`;
}

function write(path: string, html: string) {
  const out = join(DIST, path);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
}

async function bundle(): Promise<Omit<Assets, 'watch'>> {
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
      rollupOptions: { input: join(WEB, 'src/main.ts') },
    },
  });
  const manifestPath = join(DIST, '.vite/manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<
    string,
    { file: string; css?: string[]; isEntry?: boolean }
  >;
  rmSync(join(DIST, '.vite'), { recursive: true });
  const entry = manifest['src/main.ts'];
  if (!entry) throw new Error('Vite did not build src/main.ts');
  const font = readdirSync(join(DIST, 'assets')).find((f) => f.startsWith('instrument-sans') && f.endsWith('.woff2'));
  if (!font) throw new Error('the Instrument Sans font did not make it into the build');
  return {
    js: BASE + entry.file,
    css: (entry.css ?? []).map((c) => BASE + c),
    font: `${BASE}assets/${font}`,
  };
}

/**
 * With CATALOG_JSON (a copy of the live catalog.json), the site shows only the faces that are live
 * and links their live files. Without it, as in a local build, it shows every face in faces/.
 */
function liveFaces(): Map<string, LiveFace> | null {
  const path = process.env.CATALOG_JSON;
  if (!path) return null;
  return parseLiveCatalog(readFileSync(path, 'utf8'));
}

async function main() {
  const live = liveFaces();
  const faces = loadFaces().filter((f) => !live || live.has(f.id));
  if (live) {
    console.log(`Live catalog: ${faces.length} of its ${live.size} faces are in faces/.`);
    if (faces.length === 0) throw new Error('none of the live faces is in faces/');
  }
  const baked = await bakeAll(faces);
  const assets = await bundle();
  if (!haveWebpTools()) console.log('cwebp and dwebp not found, so the face pictures stay PNG.');

  const descriptions = faceDescriptions(readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8'));
  const fontUrls: Record<string, string> = {};
  for (const family of new Set(faces.flatMap((f) => textFonts(f)))) {
    const from = join(ROOT, 'fonts', `${family}.ttf`);
    if (!existsSync(from)) throw new Error(`fonts/${family}.ttf not found`);
    fontUrls[family] = emit(from, 'f/fonts', family);
  }

  const pageFaces: PageFace[] = [];
  for (const [i, face] of faces.entries()) {
    const b = baked[i];
    if (!b || b.id !== face.id) throw new Error(`bake result missing for ${face.id}`);
    const dir = join(BAKE_DIR, face.id);
    const out = (file: string) => emit(losslessWebp(join(dir, file)), `f/${face.id}`, file.replace(/\.png$/, ''));
    const groups = b.groups.map((g) => ({
      url: out(g.file),
      views: g.views,
      rects: g.rects,
      sequence: g.sequence,
      small: g.small && { url: out(g.small.file), rects: g.small.rects },
    }));
    const fonts = Object.fromEntries(textFonts(face).map((f) => [f, fontUrls[f] as string]));
    const faceData: FaceData = { face, meta: b.meta, groups, fonts };
    if (face.animation) {
      faceData.animationUrl = emit(join(ROOT, 'faces', face.id, face.animation.file), `f/${face.id}`, 'motion');
    }
    const description = descriptions.get(face.name.en) ?? descriptions.get(familyName(face));
    if (!description) console.warn(`Warning: CHANGELOG.md has no line about ${face.name.en}.`);
    const still = (file: string) => emit(join(dir, file), `f/${face.id}`, file.replace(/\.webp$/, ''));
    const stills = {
      full: Object.fromEntries(b.stills.flatMap((s) => (s.file ? [[s.view, still(s.file)]] : []))),
      small: Object.fromEntries(b.stills.map((s) => [s.view, still(s.small)])),
    };
    const liveFile = live?.get(face.id);
    pageFaces.push({
      doc: face,
      data: emitText(JSON.stringify(faceData), `f/${face.id}`, 'face', '.json'),
      apk: liveFile ? { path: liveFile.file, size: liveFile.size } : { path: faceFile(face) },
      description: description ?? '',
      stills,
      og: emit(join(dir, b.og), `f/${face.id}`, 'og'),
    });
  }

  const guide = renderGuide(
    readFileSync(join(ROOT, 'docs/INSTALL.md'), 'utf8'),
    `https://github.com/${REPO}/blob/main/docs/`,
  );
  const watch = emit(join(WEB, 'src/watch/case.webp'), 'assets', 'watch');
  const site: Site = { faces: groupFaces(pageFaces), sizes: releaseSizes(), assets: { ...assets, watch }, guide };

  for (const f of ['icon.svg', 'icon-512.png', 'social.png']) {
    cpSync(join(ROOT, 'brand', f), join(DIST, 'brand', f));
  }
  write('index.html', homePage(site));
  for (const [i, family] of site.faces.entries()) {
    for (const f of family.variants) write(`faces/${f.doc.id}/index.html`, facePage(site, i, f));
  }
  write('get/index.html', guidePage(site));
  write('404.html', notFoundPage(site));
  // /faces/ has no page of its own: the list is on the first page.
  write(
    'faces/index.html',
    `<!doctype html><meta charset="utf-8"><title>Faces</title><meta http-equiv="refresh" content="0; url=${BASE}#faces"><link rel="canonical" href="${BASE}#faces"><a href="${BASE}#faces">All faces</a>`,
  );
  // Pages would otherwise run Jekyll over the files.
  writeFileSync(join(DIST, '.nojekyll'), '');
  console.log(`Built ${pageFaces.length + 3} pages into ${DIST.replace(`${ROOT}/`, '')}`);
}

await main();
