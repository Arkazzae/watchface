export interface DifferenceReport {
  /** Mean absolute difference of the R, G and B channels over compared pixels, 0–255. */
  mean: number;
  /** Largest channel difference over compared pixels. */
  max: number;
  compared: number;
  /** Pixels left out because they change between the frames. */
  masked: number;
}

/**
 * Compares a screenshot with composed frames of the same size, RGBA. The frames cover the
 * time between the start and the end of the capture, so any pixel that differs between
 * them (a hand that ticked, a digit that rolled over) is left out of the comparison.
 */
export function imageDifference(shot: Uint8ClampedArray, frames: readonly Uint8ClampedArray[]): DifferenceReport {
  const [reference, ...others] = frames;
  if (!reference) throw new Error('no frames to compare with');
  if (frames.some((f) => f.length !== shot.length)) throw new Error('frame and screenshot sizes differ');

  let sum = 0;
  let max = 0;
  let compared = 0;
  let masked = 0;
  for (let i = 0; i < shot.length; i += 4) {
    if (others.some((f) => f[i] !== reference[i] || f[i + 1] !== reference[i + 1] || f[i + 2] !== reference[i + 2])) {
      masked++;
      continue;
    }
    compared++;
    for (let k = i; k < i + 3; k++) {
      const d = Math.abs((shot[k] as number) - (reference[k] as number));
      sum += d;
      if (d > max) max = d;
    }
  }
  return { mean: compared ? sum / (compared * 3) : 0, max, compared, masked };
}
