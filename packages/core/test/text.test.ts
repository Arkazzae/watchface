import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allLayers, type FaceDocument, type TextLayer } from '../src/document.ts';
import { digitAt, formatTemplate, layerText } from '../src/text.ts';
import { watchData } from '../src/watch-data.ts';

const tubes = JSON.parse(
  readFileSync(new URL('../../../faces/tubes/face.json', import.meta.url), 'utf8'),
) as FaceDocument;
const textLayers = [...allLayers(tubes.active)].filter((l): l is TextLayer => l.type === 'text');

describe('watchData', () => {
  const clock = (time: string, hour12: boolean) => {
    const d = watchData(new Date(`2033-03-21T${time}`), { hour12 });
    return `${d.hh}:${d.mm}`;
  };

  it('pads 12-hour time with a leading zero, as hh_10 shows it', () => {
    expect(clock('20:33:38', true)).toBe('08:33');
    expect(clock('09:05:00', true)).toBe('09:05');
  });

  it('shows 12 for noon and midnight in 12-hour time', () => {
    expect(clock('00:15:00', true)).toBe('12:15');
    expect(clock('12:00:00', true)).toBe('12:00');
  });

  it('keeps 24-hour time', () => {
    expect(clock('00:15:00', false)).toBe('00:15');
    expect(clock('20:33:38', false)).toBe('20:33');
  });

  it('feeds the digit slots', () => {
    const d = watchData(new Date('2033-03-21T20:33:38'), { hour12: true });
    expect(['hh_10', 'hh_1', 'mm_10', 'mm_1'].map((p) => digitAt(p as 'hh_10', d)).join('')).toBe('0833');
  });
});

describe('text layers of Tubes', () => {
  const date = new Date('2033-03-21T20:33:38');
  const body = textLayers.find((l) => l.template.includes('BPM')) as TextLayer;
  const day = textLayers.find((l) => l.upper) as TextLayer;

  it('shows "--" when there is no heart rate reading', () => {
    expect(layerText(body, watchData(date, { values: { HEART_RATE: 0 } }))).toBe('6842   -- BPM');
  });

  it('shows the heart rate when there is one', () => {
    expect(layerText(body, watchData(date))).toBe('6842   72 BPM');
  });

  it('upper-cases the date line and keeps the percent sign', () => {
    expect(layerText(day, watchData(date, { locale: 'en' }))).toBe('MON 21   78%');
  });
});

describe('formatTemplate', () => {
  it('fills placeholders in order and unescapes %%', () => {
    expect(formatTemplate('%s/%d %%', ['a', 2])).toBe('a/2 %');
  });
});
