import { describe, expect, it } from 'vitest';
import { dragPage, pageInRange, snapTarget } from '../lib/turn.ts';

describe('browsing faces', () => {
  it('keeps the first and last pages at their ends', () => {
    expect(pageInRange(-1, 6)).toBe(0);
    expect(pageInRange(6, 6)).toBe(5);
    expect(dragPage(0, -100, 240, 6)).toBe(0);
    expect(dragPage(5, 100, 240, 6)).toBe(5);
    expect(dragPage(0, 100, 240, 1)).toBe(0);
  });

  it('follows the pointer from the current fractional position in either direction', () => {
    expect(dragPage(1.25, 60, 240, 6)).toBe(1.5);
    expect(dragPage(1.25, -60, 240, 6)).toBe(1);
    expect(dragPage(2, 0, 180, 6)).toBe(2);
  });

  it('limits one drag to the neighbouring face', () => {
    expect(dragPage(2, -980, 240, 6)).toBe(1);
    expect(dragPage(2, 980, 240, 6)).toBe(3);
  });

  it('settles slow drags at the nearest page and respects the last direction of a flick', () => {
    expect(snapTarget(1.4, 0.1)).toBe(1);
    expect(snapTarget(1.6, -0.1)).toBe(2);
    expect(snapTarget(1.15, 0.8)).toBe(2);
    expect(snapTarget(1.85, -0.8)).toBe(1);
    expect(snapTarget(3, 0.8)).toBe(3);
  });
});
