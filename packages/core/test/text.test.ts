import { describe, expect, it } from 'vitest';
import { allLayers, type TextLayer } from '../src/document.ts';
import { digitAt, formatTemplate, layerText } from '../src/text.ts';
import { watchData } from '../src/watch-data.ts';
import { sampleFace } from './sample-face.ts';

const textLayers = [...allLayers(sampleFace().active)].filter((l): l is TextLayer => l.type === 'text');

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

  it('previews five hourly forecasts and accepts missing hours independently', () => {
    const date = new Date('2033-03-21T20:33:38');
    const forecast = watchData(date);
    for (let hour = 0; hour < 5; hour++) {
      const key = `WEATHER.HOURS.${hour}`;
      expect(forecast[`${key}.IS_AVAILABLE`]).toBe(1);
      expect(forecast[`${key}.CONDITION`]).toBeTypeOf('number');
      expect(forecast[`${key}.TEMPERATURE`]).toBeTypeOf('number');
    }
    const partlyMissing = watchData(date, { values: { 'WEATHER.HOURS.2.IS_AVAILABLE': 0 } });
    expect(partlyMissing['WEATHER.HOURS.2.IS_AVAILABLE']).toBe(0);
    expect(partlyMissing['WEATHER.HOURS.3.IS_AVAILABLE']).toBe(1);
  });

  it('gives the language of the locale', () => {
    expect(watchData(new Date('2033-03-21T20:33:38'), { locale: 'pl-PL' }).LANGUAGE_CODE).toBe('pl');
    expect(watchData(new Date('2033-03-21T20:33:38')).LANGUAGE_CODE).toBe('en');
  });

  it('feeds the digit slots', () => {
    const d = watchData(new Date('2033-03-21T20:33:38'), { hour12: true });
    expect(['hh_10', 'hh_1', 'mm_10', 'mm_1'].map((p) => digitAt(p as 'hh_10', d)).join('')).toBe('0833');
  });
});

describe('text layers', () => {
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
