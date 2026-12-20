import { c, pixels, rng } from '@watchface/render/paint';
import { clamp, mix, type Point } from './teren.ts';

// Smooth lattice noise for wind-scoured faces. A fixed seed keeps snow and
// rock detail in register when the energy-saving outline is drawn separately.
export function noise(seed: number) {
  const random = rng(seed);
  const a = Float32Array.from({ length: 256 * 256 }, () => random() * 2 - 1);
  const at = (x: number, y: number) => a[(x & 255) + ((y & 255) << 8)] as number;
  return (x: number, y: number) => {
    const u = Math.floor(x),
      v = Math.floor(y);
    let s = x - u,
      t = y - v;
    s = s * s * (3 - 2 * s);
    t = t * t * (3 - 2 * t);
    return mix(mix(at(u, v), at(u + 1, v), s), mix(at(u, v + 1), at(u + 1, v + 1), s), t);
  };
}

export function interpolate(knots: Point[], x: number) {
  const first = knots[0] as Point;
  if (x <= first[0]) return first[1];
  for (let i = 1; i < knots.length; i++) {
    const [x0, y0] = knots[i - 1] as Point,
      [x1, y1] = knots[i] as Point;
    if (x <= x1) return mix(y0, y1, (x - x0) / (x1 - x0));
  }
  return (knots[knots.length - 1] as Point)[1];
}
export function ridgeLine(knots: Point[], seed: number, rough = 1) {
  const n = noise(seed);
  return (x: number) =>
    interpolate(knots, x) +
    rough * (n(x * 0.09, 0) * 3 + n(x * 0.24, 1) * 1.8 + n(x * 0.7, 2) * 0.85 + n(x * 1.6, 3) * 0.65);
}

type RGB = [number, number, number];
const ice: RGB[] = [
  [0, 8, 19],
  [3, 29, 53],
  [6, 55, 94],
  [21, 87, 139],
  [58, 128, 186],
  [140, 187, 226],
  [218, 238, 252],
  [248, 253, 255],
  [255, 255, 255],
];
const fire: RGB[] = [
  [14, 2, 2],
  [77, 0, 2],
  [134, 8, 5],
  [194, 20, 3],
  [236, 54, 10],
  [255, 106, 13],
  [255, 165, 36],
  [255, 231, 141],
  [255, 255, 255],
];

export function mountains(
  knots: Point[],
  seed: number,
  depth: number,
  lean: number,
  style: 'sun' | 'ice' | 'fire',
  haze = 0,
) {
  const n = noise(seed + 8),
    r = rng(seed + 7),
    crest = ridgeLine(knots, seed);
  const colors = style === 'fire' ? fire : ice;
  // Each scanline projects a cross section successively nearer the viewer.
  // Displace the rock on both axes to generate gullies and sharp occlusion ridges.
  const rock = pixels(960, (pixels) => {
    const last = new Float32Array(960);
    for (let j = 0; j <= 2 * depth; j++) {
      const z = j * 0.5,
        u = z / depth;
      let previous = 0;
      for (let i = 0; i < 960; i++) {
        const x = i * 0.5;
        const bend = lean + 0.65 * n(x * 0.009, z * 0.003) + 0.4 * n(x * 0.022, z * 0.01);
        const a = x - z * bend + n(x * 0.09, z * 0.04) * 2.5;
        const tooth = n(a * 0.18, z * 0.048) + 0.55 * n(a * 0.33, z * 0.098) + 0.25 * n(a * 0.84, z * 0.22);
        const base = crest(a);
        const ridge =
          base + z + Math.min(1, z * 0.22) * (9 * n(a * 0.052, z * 0.019) + 3 * tooth + 1.4 * n(x * 0.6, z * 0.4));
        const start = j === 0 ? ridge - 1 : (last[i] as number);
        last[i] = ridge;
        const slope = i === 0 ? 0 : ridge - previous;
        previous = ridge;
        if (start >= ridge || ridge < 0 || start >= 480) continue;
        // A broad slope controls sunlight. Fine erosion and steepness expose dark rock.
        const tilt = (interpolate(knots, a - 9) - interpolate(knots, a + 9)) / 18;
        const normal = Math.atan2(-slope, ridge - start) * 0.48;
        const snow = clamp(0.65 + n(a * 0.03, z * 0.019) * 0.5 - 0.55 * Math.abs(normal) - u * 0.9 + tooth * 0.36);
        const rim = clamp(1 - z * 0.16);
        const bright =
          style === 'fire'
            ? 0.68 + rim * 0.36 + 0.3 * tilt + normal * 0.14 - 0.88 * u - (0.16 * x) / 480
            : 0.28 + tilt * 0.46 + normal * 0.26 + snow * 0.55 + 0.21 * rim - 0.28 * u;
        const value = clamp(bright + (r() - 0.5) * 0.11);
        const t = Math.min(7.99, 8 * value),
          lo = Math.floor(t);
        const col = colors[lo] as RGB,
          hi = colors[lo + 1] as RGB;
        const scatter = clamp(haze + (style === 'sun' ? 0.1 : 0.0) + u * u * 0.14);
        const R = mix(mix(col[0], hi[0], t - lo), 134, scatter);
        const G = mix(mix(col[1], hi[1], t - lo), 190, scatter);
        const B = mix(mix(col[2], hi[2], t - lo), 237, scatter);
        for (let y = Math.max(0, Math.floor(start * 2)); y <= Math.min(959, Math.floor(ridge * 2)); y++) {
          const idx = (y * 960 + i) * 4;
          pixels[idx] = R;
          pixels[idx + 1] = G;
          pixels[idx + 2] = B;
          pixels[idx + 3] = 255;
        }
      }
    }
  });
  c.drawImage(rock, 0, 0, 480, 480);
}
