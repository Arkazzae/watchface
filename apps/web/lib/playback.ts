// Timing for the animated layers of a live dial.

import {
  type BakeMeta,
  type Moment,
  type SequenceLayer,
  sequenceFrame,
  sequenceLength,
  triggers,
} from '@watchface/core';

/** One clock for all visible sequences. Elapsed time keeps mixed frame rates in sync on slow displays. */
export class Playback {
  private readonly tracks;
  private wake: number;
  private tap?: number;
  private previous?: string;

  constructor(layers: SequenceLayer[], meta: BakeMeta, now: number) {
    this.wake = now;
    this.tracks = layers.map((layer) => {
      const art = meta.art[layer.art];
      if (!art) throw new Error(`Missing sequence ${layer.art}`);
      const frames = art.frames ?? [art.file];
      return { layer, frames, on: triggers(layer), length: sequenceLength(layer, frames.length) ?? Infinity };
    });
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
