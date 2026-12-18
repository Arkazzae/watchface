// When a sequence shows which frame, as measured on a Wear OS 6 emulator:
// - A play lasts until its last frame starts. `after` other than `last` replaces that frame.
// - Loops take frames / fps each; `pause` holds the last frame between endless loops.
// - When the screen comes on again, a part waiting out its delay shows its `after` state:
//   `before` only shows the first time the face loads.

import type { SequenceLayer, Trigger } from './document.ts';

/** Seconds since the screen came on and, optionally, since a tap. */
export interface Moment {
  visible: number;
  tap?: number;
}

/** A frame index, or null when the part shows nothing. */
export type ShownFrame = number | null;

export const triggers = (l: SequenceLayer): Trigger[] =>
  l.play === undefined ? ['visible'] : Array.isArray(l.play) ? l.play : [l.play];

export const stillFrame = (l: SequenceLayer, frames: number) => l.still ?? frames - 1;

/** A part should look the same before its first play as at rest, so `before` follows `after`. */
export const beforeState = (l: SequenceLayer) =>
  l.before ?? (l.after === 'hide' || l.after === 'first' ? l.after : 'still');

/** What a sequence shows at rest: after its plays, or between them for an endless one. */
export function restingFrame(l: SequenceLayer, frames: number): ShownFrame {
  if (l.loops === 'forever') return stillFrame(l, frames);
  switch (l.after ?? 'last') {
    case 'last':
      return frames - 1;
    case 'still':
      return stillFrame(l, frames);
    case 'first':
      return 0;
    case 'hide':
      return null;
  }
}

/** The frame a sequence of `frames` frames shows at `moment`; at rest without one. */
export function sequenceFrame(l: SequenceLayer, frames: number, moment?: Moment): ShownFrame {
  const rest = restingFrame(l, frames);
  if (!moment) return rest;
  const on = triggers(l);
  // The latest trigger restarts the play.
  const since = [
    on.includes('visible') ? moment.visible : undefined,
    on.includes('tap') ? moment.tap : undefined,
  ].filter((t): t is number => t !== undefined && t >= 0);
  if (!since.length) return rest;
  const t = Math.min(...since) - (l.delay ?? 0);
  if (t < 0) return rest;
  // In frame times; a small epsilon keeps boundaries such as 1 / 12 * 12 on the later frame.
  const f = t * l.fps + 1e-6;
  if (l.loops === 'forever') return Math.min(Math.floor(f % (frames + (l.pause ?? 0) * l.fps)), frames - 1);
  const k = Math.floor(f);
  const total = frames * (l.loops ?? 1);
  return k < total - 1 ? k % frames : rest;
}

/** Seconds from the trigger until a sequence rests, or undefined for an endless one. */
export function sequenceLength(l: SequenceLayer, frames: number): number | undefined {
  if (l.loops === 'forever') return undefined;
  return (l.delay ?? 0) + (frames * (l.loops ?? 1) - 1) / l.fps;
}
