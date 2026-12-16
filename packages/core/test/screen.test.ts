import { describe, expect, it } from 'vitest';
import type { BakeMeta, FaceDocument, TextLayer } from '../src/document.ts';
import { lightReport, lightWarnings, systemZoneOverlaps } from '../src/screen.ts';
import { watchData } from '../src/watch-data.ts';

/** A square face, black, with its left half set to one gray level. */
function face(size: number, level: number) {
  const px = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size / 2; x++) px.set([level, level, level, 255], (y * size + x) * 4);
  }
  return px;
}

describe('lightReport', () => {
  it('counts pure black and linear light inside the dial only', () => {
    expect(lightReport(face(100, 0), 100)).toEqual({ black: 1, light: 0 });
    const r = lightReport(face(100, 255), 100);
    expect(r.black).toBeCloseTo(0.5, 2);
    expect(r.light).toBeCloseTo(0.5, 2);
    // sRGB 128 is about 22% linear light.
    expect(lightReport(face(100, 128), 100).light).toBeCloseTo(0.108, 2);
    expect(lightReport(face(100, 3), 100).black).toBe(1);
  });

  it('warns below 60 percent black or above 8 percent light', () => {
    expect(lightWarnings({ black: 0.7, light: 0.05 })).toEqual([]);
    expect(lightWarnings({ black: 0.5, light: 0.1 })).toEqual([
      'only 50.0% of the dial is pure black, the target is at least 60.0%',
      'mean linear light is 10.0%, the target is at most 8.0%',
    ]);
  });
});

describe('systemZoneOverlaps', () => {
  const base: FaceDocument = {
    id: 'zones',
    version: 1,
    name: { en: 'Zones' },
    wff: 4,
    size: 480,
    preview: '2033-03-21T10:08:00',
    active: [],
    ambient: [],
  };
  const meta: BakeMeta = { art: {}, fonts: { big: { w: 60, h: 80, glyphs: {} } } };
  const values = watchData(new Date(base.preview));
  const text = (box: [number, number, number, number]): TextLayer => ({
    type: 'text',
    box,
    size: 20,
    color: '#ffffff',
    font: 'f',
    template: '%d',
    values: ['[STEP_COUNT]'],
  });

  it('finds text, digits and data arcs in the status icon zones', () => {
    const f: FaceDocument = {
      ...base,
      active: [
        text([200, 30, 80, 20]),
        text([150, 300, 180, 30]),
        { type: 'digits', font: 'big', y: 240, slots: [['hh_10', 30]] },
        {
          type: 'arc',
          center: [240, 240],
          radius: 200,
          thickness: 8,
          color: '#ffffff',
          start: '-20',
          end: '-20 + 0.4 * [BATTERY_PERCENT]',
        },
        {
          type: 'arc',
          center: [240, 240],
          radius: 200,
          thickness: 8,
          color: '#ffffff',
          start: '90',
          end: '90 + 0.9 * [BATTERY_PERCENT]',
        },
      ],
    };
    expect(systemZoneOverlaps(f, meta, values)).toEqual([
      'active text layer 0 at 200, 30, 80, 20',
      'active digits layer 2 (clock digits)',
      'active arc layer 3 at radius 200',
    ]);
  });
});
