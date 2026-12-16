import { describe, expect, it } from 'vitest';
import { imageDifference } from '../src/difference.ts';

const image = (...pixels: number[][]) => new Uint8ClampedArray(pixels.flat());

describe('imageDifference', () => {
  it('averages RGB differences and ignores alpha', () => {
    const shot = image([10, 10, 10, 255], [0, 0, 0, 255]);
    const frame = image([13, 10, 10, 0], [0, 0, 0, 255]);
    expect(imageDifference(shot, [frame])).toEqual({ mean: 0.5, max: 3, compared: 2, masked: 0 });
  });

  it('leaves out pixels that change between frames', () => {
    const shot = image([200, 0, 0, 255], [5, 5, 5, 255]);
    const first = image([0, 0, 0, 255], [5, 5, 5, 255]);
    const second = image([255, 0, 0, 255], [5, 5, 5, 255]);
    expect(imageDifference(shot, [first, second])).toEqual({ mean: 0, max: 0, compared: 1, masked: 1 });
  });

  it('refuses frames of another size', () => {
    expect(() => imageDifference(image([0, 0, 0, 0]), [image([0, 0, 0, 0], [0, 0, 0, 0])])).toThrow('sizes differ');
  });
});
