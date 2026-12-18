// The watch document picks the scene. The site only supplies example sensor readings and timing.

import {
  type BakeMeta,
  type Moment,
  type SequenceLayer,
  sequenceFrame,
  sequenceLength,
  triggers,
  watchData,
} from '@watchface/core';

export interface Sample {
  name: string;
  hour?: number;
  minute?: number;
  heart?: number;
  battery?: number;
  steps?: number;
}

const idle = { name: 'Idle', heart: 64 };
const tired = { name: 'Low battery', battery: 9 };
const goal = { name: 'Step goal', steps: 10400 };
const night = { name: 'Night', hour: 2, minute: 14, heart: 54 };

export const samples: Record<string, Sample[]> = {
  buddy: [idle, { name: 'Walking', minute: 9 }, { name: 'High heart rate', heart: 128 }, tired, goal, night],
  mainspring: [
    idle,
    { name: 'Jogging', heart: 90 },
    { name: 'Running', heart: 118 },
    { name: 'Sprinting', heart: 140 },
    tired,
    goal,
    night,
  ],
};

/** Leave seconds running even when demonstrating a specific time of day. */
export function readingsAt(now: Date, hour12: boolean, sample?: Sample) {
  if (!sample) return watchData(now, { locale: 'en', hour12 });
  const date = new Date(now);
  date.setHours(sample.hour ?? 10, sample.minute ?? 8);
  const { heart = 72, battery = 78, steps = 6842 } = sample;
  return watchData(date, {
    locale: 'en',
    hour12,
    values: {
      STEP_COUNT: steps,
      STEP_PERCENT: Math.min(100, Math.floor(steps / 100)),
      HEART_RATE: heart,
      BATTERY_PERCENT: battery,
      BATTERY_IS_LOW: battery <= 15 ? 1 : 0,
    },
  });
}

/** One clock for all visible sequences. Elapsed time keeps mixed frame rates in sync on slow displays. */
export class Playback {
  private readonly tracks;
  private wake: number;
  private tap?: number;
  private previous?: string;
  readonly reacts: boolean;
  readonly wakes: boolean;

  constructor(layers: SequenceLayer[], meta: BakeMeta, now: number) {
    this.wake = now;
    this.tracks = layers.map((layer) => {
      const art = meta.art[layer.art];
      if (!art) throw new Error(`Missing sequence ${layer.art}`);
      const frames = art.frames ?? [art.file];
      return { layer, frames, on: triggers(layer), length: sequenceLength(layer, frames.length) ?? Infinity };
    });
    this.reacts = this.tracks.some((t) => t.on.includes('tap'));
    this.wakes = this.tracks.some((t) => t.on.includes('visible'));
  }

  trigger(event: 'visible' | 'tap', now: number) {
    if (event === 'tap') this.tap = now;
    else {
      this.wake = now;
      this.tap = undefined;
    }
  }

  frame(now: number) {
    const moment: Moment = { visible: (now - this.wake) / 1000 };
    if (this.tap !== undefined) moment.tap = (now - this.tap) / 1000;
    let playing = false;
    const files = this.tracks.map(({ layer, frames, on, length }) => {
      if (on.some((trigger) => (moment[trigger] ?? Infinity) < length)) playing = true;
      const index = sequenceFrame(layer, frames.length, moment);
      return index === null ? '' : frames[index];
    });
    const key = files.join('/');
    const changed = key !== this.previous;
    this.previous = key;
    return { moment, changed, playing };
  }
}
