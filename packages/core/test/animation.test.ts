import { describe, expect, it } from 'vitest';
import { type BakeMeta, type FaceDocument, validateFace } from '../src/document.ts';
import { animatedWebpSize, checkResources } from '../src/memory.ts';
import { checkStructure } from '../src/schema.ts';
import { watchData } from '../src/watch-data.ts';
import { wffFiles } from '../src/wff.ts';
import { sampleFace } from './sample-face.ts';

const sample: FaceDocument = {
  ...sampleFace(),
  variant: { family: 'ridge', color: { en: 'Blue' }, swatch: '#4466ff', order: 0 },
  animation: { art: 'sky', file: 'aurora.webp', frames: 240, size: 304 },
  active: [{ type: 'image', art: 'sky' }],
  ambient: [{ type: 'image', art: 'dots' }],
};
const meta: BakeMeta = {
  art: {
    sky: { file: 'art_sky', x: 0, y: 0, w: 480, h: 480 },
    dots: { file: 'art_dots', x: 230, y: 200, w: 20, h: 80 },
  },
  fonts: {},
};

describe('variant and animation metadata', () => {
  it('accepts a named swatch and an active poster', () => {
    expect(validateFace(sample).ok).toBe(true);
  });

  it.each([
    { variant: { ...sample.variant, order: -1 } },
    { variant: { ...sample.variant, color: {} } },
    { variant: { ...sample.variant, family: '../ridge' } },
    { variant: { ...sample.variant, swatch: '#ghi012' } },
    { animation: { ...sample.animation, file: '../aurora.webp' } },
    { animation: { ...sample.animation, frames: 1 } },
    { animation: { ...sample.animation, size: 0 } },
    { animation: { ...sample.animation, art: 'dots' } },
    { active: [{ type: 'image', art: 'sky', shift: ['1', '0'] }] },
    { active: [{ type: 'image', art: 'sky', frame: '[SECOND] % 2' }] },
  ])('rejects invalid metadata %j', (override) => {
    expect(validateFace({ ...sample, ...override }).ok).toBe(false);
  });

  it('uses the animation and a single poster in active mode only', () => {
    const { watchFace, files } = wffFiles(sample, meta, { appId: 'org.example' });
    expect(checkStructure(watchFace)).toEqual([]);
    expect(files['res/raw/watchface.xml']).toContain(
      '<AnimatedImage format="WEBP" resource="aurora" thumbnail="art_sky"/>',
    );
    const images = { art_dots: { width: 20, height: 80 }, art_sky: { width: 480, height: 480 } };
    expect(checkResources(watchFace, images).errors).toEqual(['missing image aurora.webp']);
    const report = checkResources(watchFace, { ...images, aurora: { width: 304, height: 304, frames: 240 } });
    expect(report.errors).toEqual([]);
    expect(report.memory.active).toBe(((480 * 480 + 304 * 304 * 240) * 4) / 1e6);
    expect(report.memory.ambient).toBe((20 * 80 * 4) / 1e6);
    expect(
      checkResources(watchFace, { ...images, aurora: { width: 480, height: 480, frames: 240 } }).errors,
    ).toHaveLength(1);
  });

  it('rejects a cropped poster before generating a full-size animation', () => {
    const cropped = { ...meta, art: { ...meta.art, sky: { file: 'art_sky', x: 1, y: 0, w: 479, h: 480 } } };
    expect(() => wffFiles(sample, cropped, { appId: 'org.example' })).toThrow(/poster/);
  });
});

it('reads the extended WebP header, disregarding padded chunks and nested frame labels', () => {
  const b = Buffer.alloc(102);
  b.write('RIFF');
  b.writeUInt32LE(94, 4);
  b.write('WEBPVP8X', 8);
  b.writeUInt32LE(10, 16);
  b[20] = 2;
  b.writeUIntLE(303, 24, 3);
  b.writeUIntLE(301, 27, 3);
  b.write('ANIM', 30);
  b.writeUInt32LE(6, 34);
  b.write('JUNK', 44);
  b.writeUInt32LE(1, 48);
  for (const start of [54, 78]) {
    b.write('ANMF', start);
    b.writeUInt32LE(16, start + 4);
    b.write('ANMF', start + 8);
  }
  expect(animatedWebpSize(b)).toEqual({ width: 304, height: 302, frames: 2 });
  expect(() => animatedWebpSize(b.subarray(0, -1))).toThrow();
  b.writeUInt32LE(132, 82);
  expect(() => animatedWebpSize(b)).toThrow(/truncated/);
});

it('shows padded seconds separately from the smooth seconds scale', () => {
  const now = watchData(new Date(2026, 1, 1, 10, 8, 2, 450));
  expect(now.SECOND_Z).toBe('02');
  expect(now.SECOND_MILLISECOND).toBe(2.45);
});
