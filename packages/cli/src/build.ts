import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  androidPackage,
  animatedWebpSize,
  type BakeMeta,
  checkResources,
  checkStructure,
  type FaceDocument,
  missingArtwork,
  parseXml,
  pngSize,
  systemZoneOverlaps,
  textFonts,
  validateFace,
  watchData,
  wffFiles,
} from '@watchface/core';
import type { BakeResult } from '@watchface/render/job';
import { packageApk } from './android.ts';
import { runPage } from './page-runner.ts';
import { facePaths, loadConfig, ROOT } from './paths.ts';
import { UsageError } from './tools.ts';

export function faceIds(): string[] {
  return readdirSync(join(ROOT, 'faces'), { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(ROOT, 'faces', e.name, 'face.json')))
    .map((e) => e.name);
}

export function loadFace(id: string): FaceDocument {
  const paths = facePaths(id);
  if (!/^[a-z][a-z0-9_]*$/.test(id) || !existsSync(paths.face)) {
    throw new UsageError(`No face "${id}". Faces: ${faceIds().join(', ')}`);
  }
  const result = validateFace(JSON.parse(readFileSync(paths.face, 'utf8')));
  if (!result.ok) throw new Error(`faces/${id}/face.json is not valid:\n  ${result.errors.join('\n  ')}`);
  if (result.face.id !== id) throw new Error(`faces/${id}/face.json has id "${result.face.id}"`);
  return result.face;
}

export const apkPath = (face: FaceDocument) => join(facePaths(face.id).dist, `${face.id}-${face.version}.apk`);

/** Reads a WFF project folder back and checks it. Returns a summary line. */
export function checkProject(src: string): string {
  const watchFace = parseXml(readFileSync(join(src, 'res/raw/watchface.xml'), 'utf8'));
  const drawable = join(src, 'res/drawable-nodpi');
  const images = Object.fromEntries(
    readdirSync(drawable)
      .filter((f) => f.endsWith('.png') || f.endsWith('.webp'))
      .map((f) => {
        const measure = f.endsWith('.webp') ? animatedWebpSize : pngSize;
        return [f.slice(0, f.lastIndexOf('.')), measure(readFileSync(join(drawable, f)))];
      }),
  );
  const report = checkResources(watchFace, images);
  const errors = [...checkStructure(watchFace), ...report.errors];
  if (errors.length) throw new Error(`watchface.xml does not pass the check:\n  ${errors.join('\n  ')}`);
  const mb = (group: string) => (report.memory[group] ?? 0).toFixed(1);
  return `WFF structure matches the schema. Bitmaps: ${mb('active')} MB active, ${mb('ambient')} MB ambient (limits 100 and 10, own estimate).`;
}

/** Render and validate the WFF project independently of APK signing. */
export async function prepareFace(id: string) {
  const face = loadFace(id);
  const config = loadConfig();
  const paths = facePaths(id);
  rmSync(paths.dist, { recursive: true, force: true });
  mkdirSync(paths.drawable, { recursive: true });

  const result = (await runPage(
    { task: 'bake', face, artUrl: `/faces/${id}/art.ts`, locale: config.previewLocale },
    { resources: paths.drawable, shots: paths.preview },
  )) as BakeResult;
  const meta: BakeMeta = result.meta;
  writeFileSync(paths.meta, `${JSON.stringify(meta, null, 2)}\n`);
  const missing = missingArtwork(face, meta);
  if (missing.length) throw new Error(`faces/${id}/art.ts does not draw ${missing.join(', ')}`);

  for (const [path, text] of Object.entries(wffFiles(face, meta, config).files)) {
    mkdirSync(dirname(join(paths.src, path)), { recursive: true });
    writeFileSync(join(paths.src, path), text);
  }
  const license = join(dirname(paths.face), 'LICENSE');
  copyFileSync(existsSync(license) ? license : join(ROOT, 'LICENSE'), join(paths.src, 'res/raw/face_license.txt'));
  for (const font of textFonts(face)) {
    const from = join(ROOT, 'fonts', `${font}.ttf`);
    if (!existsSync(from)) throw new Error(`fonts/${font}.ttf not found`);
    mkdirSync(join(paths.src, 'res/font'), { recursive: true });
    copyFileSync(from, join(paths.src, 'res/font', `${font}.ttf`));
  }
  if (face.animation) {
    const { file, size, frames } = face.animation;
    const from = join(dirname(paths.face), file);
    const actual = animatedWebpSize(readFileSync(from));
    if (actual.width !== size || actual.height !== size || actual.frames !== frames) {
      throw new Error(`${file} must be ${size}×${size} with ${frames} frames`);
    }
    copyFileSync(from, join(paths.drawable, file));
  }
  console.log(checkProject(paths.src));
  const { black, light } = result.light;
  console.log(
    `Active preview: ${(black * 100).toFixed(1)}% pure black, mean linear light ${(light * 100).toFixed(1)}%.`,
  );
  for (const o of systemZoneOverlaps(face, meta, watchData(new Date(face.preview)))) {
    console.warn(`Warning: ${o} reaches where the watch draws its status icons.`);
  }

  return { face, config, paths };
}

export async function build(id: string) {
  const { face, config, paths } = await prepareFace(id);
  const apk = apkPath(face);
  const size = packageApk({ src: paths.src, out: apk, version: face.version, wff: face.wff, config });
  console.log(`${apk.replace(`${ROOT}/`, '')}  ${(size / 1024).toFixed(0)} kB  ${androidPackage(config.appId, face)}`);
}
