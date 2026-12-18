import { describe, expect, it } from 'vitest';
import { beforeState, restingFrame, sequenceFrame, sequenceLength } from '../src/animation.ts';
import type { SequenceLayer } from '../src/document.ts';

const seq = (more: Partial<SequenceLayer> = {}): SequenceLayer => ({ type: 'sequence', art: 'run', fps: 12, ...more });
const at = (l: SequenceLayer, visible: number, tap?: number) => sequenceFrame(l, 12, { visible, tap });

describe('sequenceFrame', () => {
  it('rests on the last frame without a moment', () => {
    expect(sequenceFrame(seq(), 12)).toBe(11);
    expect(restingFrame(seq({ after: 'hide' }), 12)).toBe(null);
    expect(restingFrame(seq({ after: 'first' }), 12)).toBe(0);
    expect(restingFrame(seq({ after: 'still', still: 4 }), 12)).toBe(4);
    expect(restingFrame(seq({ loops: 'forever', still: 2 }), 12)).toBe(2);
  });

  it('plays from the moment the screen comes on and holds the last frame', () => {
    const l = seq();
    expect([0, 1 / 12, 0.5, 11 / 12, 5].map((t) => at(l, t))).toEqual([0, 1, 6, 11, 11]);
    expect(sequenceLength(l, 12)).toBeCloseTo(11 / 12);
  });

  it('shows the resting state during the delay, as on a wake', () => {
    const l = seq({ delay: 1, after: 'hide' });
    expect(at(l, 0.5)).toBe(null);
    expect(at(l, 1)).toBe(0);
  });

  it('replaces the last frame when after is not last', () => {
    expect(at(seq({ after: 'hide' }), 10 / 12)).toBe(10);
    expect(at(seq({ after: 'hide' }), 11 / 12)).toBe(null);
    expect(at(seq({ after: 'first' }), 11 / 12)).toBe(0);
  });

  it('counts loops and pauses between endless ones', () => {
    const twice = seq({ loops: 2 });
    expect([11 / 12, 1, 23 / 12].map((t) => at(twice, t))).toEqual([11, 0, 11]);
    const endless = seq({ loops: 'forever', pause: 0.5 });
    // 12 frames, then the last one for 6 more frame times, then again.
    expect([11 / 12, 1.4, 1.5, 1.5 + 1 / 12].map((t) => at(endless, t))).toEqual([11, 11, 0, 1]);
    expect(sequenceLength(endless, 12)).toBe(undefined);
  });

  it('restarts on a tap and ignores taps unless it plays on them', () => {
    expect(at(seq({ play: ['visible', 'tap'] }), 9, 0.25)).toBe(3);
    expect(at(seq({ play: 'tap' }), 0.25)).toBe(11);
    expect(at(seq({ play: 'tap' }), 9, 0.25)).toBe(3);
    expect(at(seq(), 9, 0.25)).toBe(11);
  });

  it('looks before its first play as it does at rest', () => {
    expect(['last', 'still', 'first', 'hide'].map((after) => beforeState(seq({ after } as never)))).toEqual([
      'still',
      'still',
      'first',
      'hide',
    ]);
    expect(beforeState(seq({ after: 'hide', before: 'still' }))).toBe('still');
  });
});
