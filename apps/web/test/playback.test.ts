import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type BakeMeta, type FaceDocument, type SequenceLayer, triggers, watchData } from '@watchface/core';
import { describe, expect, it } from 'vitest';
import { defaultOptions, fileGroups, filesFor, fontsFor, visibleLayers } from '../lib/catalog.ts';
import { Playback } from '../lib/playback.ts';

const face = (id: string) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../../../faces', id, 'face.json'), 'utf8')) as FaceDocument;

const buddy = face('buddy');
const mainspring = face('mainspring');
const view = { options: defaultOptions(buddy), ambient: false };

/** Sensor readings for a scene, at 10:08 unless the scene needs another time. */
function readings({ heart = 64, battery = 78, steps = 6842, hour = 10, minute = 8 } = {}) {
  return watchData(new Date(2026, 8, 24, hour, minute, 18), {
    values: { HEART_RATE: heart, BATTERY_PERCENT: battery, BATTERY_IS_LOW: battery <= 15 ? 1 : 0, STEP_COUNT: steps },
  });
}

const scenes = {
  Idle: {},
  Walking: { minute: 9 },
  Jogging: { heart: 90 },
  Running: { heart: 118 },
  Sprinting: { heart: 140 },
  'High heart rate': { heart: 128 },
  'Low battery': { battery: 9 },
  'Step goal': { steps: 10400 },
  Night: { hour: 2, minute: 14, heart: 54 },
};

function trackNames(
  doc: FaceDocument,
  scene: keyof typeof scenes,
  ambient = false,
  options: Record<string, string> = defaultOptions(doc),
) {
  const data = readings(scenes[scene]);
  return [...visibleLayers(doc, { options, ambient }, data)].filter((l) => l.type === 'sequence').map((l) => l.art);
}

describe('scenes', () => {
  it('lights the four Airlock cathodes that match the clock in either hour format', () => {
    const doc = face('airlock');
    const active = { options: defaultOptions(doc), ambient: false };
    for (const hour12 of [false, true]) {
      for (let minute = 0; minute < 24 * 60; minute++) {
        const data = watchData(new Date(2026, 8, 24, 0, minute), { hour12 });
        const tracks = [...visibleLayers(doc, active, data)].filter((l) => l.type === 'sequence');
        const digits = [...(data.hh + data.mm)].map((digit, slot) => `nixie_${slot}_${digit}`);
        expect(tracks.map((l) => l.art)).toEqual(['tube', ...digits]);
      }
    }
    expect(trackNames(doc, 'Idle', true)).toEqual([]);
  });

  it('lets the document choose each Buddy scene, including the night tap', () => {
    expect(trackNames(buddy, 'Idle')).toEqual(['idle', 'tapIdle']);
    expect(trackNames(buddy, 'Walking')).toEqual(['walk', 'tapWalk']);
    expect(trackNames(buddy, 'High heart rate')).toEqual(['heart', 'tapHeart']);
    expect(trackNames(buddy, 'Low battery')).toEqual(['tired', 'tapTired']);
    expect(trackNames(buddy, 'Step goal')).toEqual(['cheer', 'tapCheer']);
    expect(trackNames(buddy, 'Night')).toEqual(['sleep', 'tapSleep']);
    expect(trackNames(buddy, 'Night', true)).toEqual([]);
    expect(fontsFor(buddy, view)).toContain('barlow_semi_condensed_bold');
  });

  it('resolves all four Mainspring entrances and the correct tap layer for each layout', () => {
    for (const [sample, entrance] of [
      ['Idle', 'idle'],
      ['Jogging', 'jog'],
      ['Running', 'run'],
      ['Sprinting', 'sprint'],
    ] as const) {
      expect(trackNames(mainspring, sample)).toEqual(expect.arrayContaining([entrance, 'welding', 'strikeSplit']));
    }
    expect(trackNames(mainspring, 'Low battery', false, { layout: 'scene' })).toContain('strikeSplit');
    expect(trackNames(mainspring, 'Step goal')).toEqual(expect.arrayContaining(['victory', 'collapse', 'encore']));
    expect(trackNames(mainspring, 'Night')).toEqual(['sleep']);
    expect(trackNames(mainspring, 'Idle', false, { layout: 'data' })).toEqual([]);
    expect(trackNames(mainspring, 'Step goal', false, { layout: 'data' })).toContain('great');
    expect(trackNames(mainspring, 'Step goal', true)).toEqual([]);
  });

  it('uses a single tap target for each repair stage, even when the battery is low', () => {
    const stages = [
      [0, 'strike'],
      [3400, 'strike'],
      [3401, 'strikeCracked'],
      [6700, 'strikeCracked'],
      [6701, 'strikeSplit'],
      [10000, 'encore'],
    ] as const;
    for (const layout of ['game', 'scene']) {
      for (const battery of [8, 78]) {
        for (const [steps, target] of stages) {
          const data = readings({ steps, battery });
          const layers = visibleLayers(mainspring, { options: { layout }, ambient: false }, data);
          const taps = [...layers].filter((l) => l.type === 'sequence' && triggers(l).includes('tap'));
          expect(taps).toMatchObject([{ art: target }]);
        }
      }
    }
  });
});

describe('character gestures', () => {
  it.each([
    ['panda', 'gaze', 'wave'],
    ['szop', 'meal', 'happy'],
    ['shiba', 'pant', 'love'],
    ['warta', 'knight', 'visor'],
  ] as const)(
    'keeps %s moving and tappable without sensor readings, with no animation in AOD',
    (id, idle, reaction) => {
      const doc = face(id);
      const data = { ...readings(), HEART_RATE: 0, 'WEATHER.IS_AVAILABLE': 0, 'WEATHER.IS_ERROR': 1 };
      const tracks = (ambient: boolean) =>
        [...visibleLayers(doc, { options: defaultOptions(doc), ambient }, data)].filter((l) => l.type === 'sequence');
      const active = tracks(false);
      expect(active.some((l) => l.art === idle && l.loops === 'forever' && triggers(l).includes('visible'))).toBe(true);
      expect(active.filter((l) => triggers(l).includes('tap')).map((l) => l.art)).toContain(reaction);
      expect(tracks(true)).toEqual([]);
    },
  );

  it.each(['panda', 'szop', 'lis', 'lisszron', 'liswrzos'])(
    'keeps the %s portrait reaction on one tap target',
    (id) => {
      const doc = face(id);
      const active = visibleLayers(doc, { options: defaultOptions(doc), ambient: false }, readings());
      expect([...active].filter((l) => l.type === 'sequence' && triggers(l).includes('tap'))).toHaveLength(1);
    },
  );
});

const idle: SequenceLayer = { type: 'sequence', art: 'idle', fps: 12 };
const tap: SequenceLayer = { type: 'sequence', art: 'tap', fps: 15, play: 'tap', after: 'hide' };
const art = (...frames: string[]) => ({ file: frames[0] as string, x: 0, y: 0, w: 1, h: 1, frames });
const meta: BakeMeta = {
  art: {
    idle: art('a', 'a', 'b', 'c'),
    tap: art('d', 'e', 'e'),
    meter: art('f', 'g'),
    dim: art('h'),
  },
  fonts: {},
};

describe('scene atlases', () => {
  it('keeps the resting pose, all sensor frames and AOD apart from motion-only frames', () => {
    const doc: FaceDocument = {
      ...buddy,
      options: [],
      active: [
        { type: 'when', cases: [{ if: '[HEART_RATE] >= 100', layers: [tap] }], else: [idle] },
        { type: 'image', art: 'meter', frame: '[BATTERY_PERCENT] > 15' },
      ],
      ambient: [{ type: 'image', art: 'dim' }],
    };
    const groups = fileGroups(doc, meta);
    expect(groups.flatMap((g) => g.files).sort()).toEqual([...'abcdefgh']);
    expect(groups.find((g) => g.sequence === 'idle')?.files).toEqual(['a', 'b']);
    expect(groups.find((g) => g.sequence === 'tap')?.files).toEqual(['d', 'e']);
    expect(filesFor(doc, meta, view, { still: true })).toEqual(new Set(['c', 'f', 'g']));
    expect(filesFor(doc, meta, { ...view, ambient: true })).toEqual(new Set(['h']));
  });
});

describe('playback', () => {
  it('skips repeated frames and goes straight to the current frame after a long browser stall', () => {
    const p = new Playback([idle, tap], meta, 1000);
    expect(p.frame(1000)).toEqual({ moment: { visible: 0 }, changed: true, playing: true });
    expect(p.frame(1100)).toMatchObject({ changed: false, playing: true });
    expect(p.frame(1170)).toMatchObject({ changed: true, playing: true });
    expect(p.frame(1570)).toMatchObject({ changed: true, playing: false });
    expect(p.frame(3000)).toMatchObject({ changed: false, playing: false });
  });

  it('plays a tap independently and returns to the resting frame when its last frame hides', () => {
    const p = new Playback([idle, tap], meta, 0);
    p.frame(800);
    p.trigger('tap', 1000);
    expect(p.frame(1000)).toEqual({ moment: { visible: 1, tap: 0 }, changed: true, playing: true });
    expect(p.frame(1070)).toMatchObject({ changed: true, playing: true });
    p.trigger('tap', 1100);
    expect(p.frame(1100)).toMatchObject({ changed: true, playing: true });
    expect(p.frame(1234)).toMatchObject({ changed: true, playing: false });
    p.trigger('visible', 1500);
    expect(p.frame(1500)).toEqual({ moment: { visible: 0 }, changed: true, playing: true });
  });

  it('waits through delays and leaves tap-only loops idle until a tap', () => {
    const p = new Playback([{ ...tap, loops: 'forever', delay: 0.5 }], meta, 0);
    expect(p.frame(1000).playing).toBe(false);
    p.trigger('tap', 1050);
    expect(p.frame(1100)).toMatchObject({ changed: false, playing: true });
    expect(p.frame(1550)).toMatchObject({ changed: true, playing: true });
    expect(p.frame(10000).playing).toBe(true);
  });
});
