import { describe, expect, it } from 'vitest';
import { add, angleDelta, clockAngle, neighbour, settle, shown, snapTarget } from '../lib/turn.ts';

const s = (idx: number, turn: number, count = 6) => ({ idx, turn, count });

describe('turning', () => {
  it('shows the next face once the hand is past half way', () => {
    expect(shown(s(0, 179))).toBe(0);
    expect(shown(s(0, 180))).toBe(1);
    expect(shown(s(0, -180))).toBe(5);
  });

  it('wipes in the face on the side the hand moves to', () => {
    expect(neighbour(s(2, 0))).toBeNull();
    expect(neighbour(s(2, 10))).toBe(3);
    expect(neighbour(s(0, -10))).toBe(5);
    expect(neighbour(s(0, 10, 1))).toBeNull();
  });

  it('moves on a face per whole turn and wraps round the list', () => {
    expect(add(s(5, 300), 100)).toEqual(s(0, 40));
    expect(add(s(0, -300), -800)).toEqual(s(3, -20));
  });

  it('lets a released hand go on or back', () => {
    expect(snapTarget(200)).toBe(360);
    expect(snapTarget(-200)).toBe(-360);
    expect(snapTarget(90)).toBe(0);
    expect(settle(s(5, 300), 360)).toEqual(s(0, 0));
    expect(settle(s(0, -10), 0)).toEqual(s(0, 0));
  });

  it('measures angles clockwise from twelve and takes the short way', () => {
    expect(clockAngle(0, 0, 0, -1)).toBeCloseTo(0);
    expect(clockAngle(0, 0, 1, 0)).toBeCloseTo(90);
    expect(clockAngle(0, 0, -1, 0)).toBeCloseTo(270);
    expect(angleDelta(350, 10)).toBe(20);
    expect(angleDelta(10, 350)).toBe(-20);
  });
});
