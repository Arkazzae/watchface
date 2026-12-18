// The same three refracting surfaces produce the poster and the animation.
// liquid.webp uses frames i = 0..179 at i/15 seconds, 352 × 352, high-quality
// canvas resampling, WebP quality 0.965 and frame durations of 67, 66, 67 ms.
import { TAU } from '@watchface/render/paint';

type RGB = [number, number, number];
const colors = {
  azure: [
    [0, 0, 0],
    [1, 8, 47],
    [10, 33, 153],
    [22, 76, 250],
    [0, 164, 254],
    [13, 240, 226],
    [157, 255, 248],
    [240, 255, 255],
  ],
  iris: [
    [0, 0, 0],
    [19, 3, 44],
    [47, 16, 146],
    [114, 44, 237],
    [210, 42, 243],
    [248, 98, 189],
    [255, 186, 228],
    [255, 254, 255],
  ],
  lime: [
    [0, 0, 0],
    [0, 25, 30],
    [3, 79, 82],
    [0, 148, 121],
    [21, 208, 112],
    [160, 242, 65],
    [231, 255, 153],
    [255, 255, 239],
  ],
} satisfies Record<string, RGB[]>;

export type PradColor = keyof typeof colors;
const resolution = 600;
const samples = 1200;
const units = 1024;
const square = (x: number) => x * x;
const peak = (x: number, center: number, spread: number) => Math.exp(-square((x - center) / spread));

function gradient(stops: RGB[]) {
  const table = new Uint8ClampedArray(4096 * 3);
  for (let i = 0; i < 4096; i++) {
    const level = (stops.length - 1) * (1 - Math.exp(-i * 0.0013));
    const lo = Math.floor(level);
    const from = stops[lo] as RGB;
    const to = stops[lo + 1] as RGB;
    for (const k of [0, 1, 2] as const) {
      table[i * 3 + k] = Math.round(from[k] + (to[k] - from[k]) * (level - lo));
    }
  }
  return table;
}

// Each profile describes light at a given distance from the ribbon's center.
function profile(fn: (x: number) => number) {
  return Float32Array.from({ length: 2 * units }, (_, i) => fn(i / units - 0.5));
}
const rim = profile(
  (x) =>
    90 * peak(x, 0.55, 0.44) +
    310 * peak(x, 0.11, 0.14) +
    500 * peak(x, 0.046, 0.039) +
    830 * peak(x, 0.014, 0.009) +
    115 * peak(x, 0.8, 0.21) +
    108 * peak(x, 0.886, 0.049) +
    210 * peak(x, 0.96, 0.012),
);
const fold = profile(
  (x) =>
    192 * peak(x, 0.45, 0.34) +
    240 * peak(x, 0.71, 0.22) +
    440 * peak(x, 0.79, 0.069) +
    630 * peak(x, 0.845, 0.015) +
    120 * peak(x, 0.12, 0.19) +
    230 * peak(x, 0.01, 0.028),
);
const back = profile(
  (x) => 126 * peak(x, 0.41, 0.42) + 233 * peak(x, 0.57, 0.19) + 240 * peak(x, 0.21, 0.03) + 425 * peak(x, 0.25, 0.009),
);

function surface(profile: Float32Array) {
  const radius = new Float32Array(samples + 1);
  const scale = new Float32Array(samples + 1);
  const gain = new Float32Array(samples + 1);
  return {
    set(i: number, center: number, width: number, intensity: number) {
      radius[i] = center;
      scale[i] = units / width;
      gain[i] = intensity;
    },
    light(i: number, f: number, r: number) {
      const offset = r - (radius[i] as number) * (1 - f) - (radius[i + 1] as number) * f;
      const u = Math.trunc(offset * (scale[i] as number) + units / 2);
      return (profile[u] ?? 0) * (gain[i] as number);
    },
  };
}

/** Render in the 480-unit dial coordinate system. Time is in seconds. */
export function liquid(ctx: CanvasRenderingContext2D, color: PradColor, time: number) {
  const tones = gradient(colors[color]);
  const a = surface(rim),
    b = surface(fold),
    c = surface(back);
  const { cos, sin, fround } = Math;
  // Whole turns close the loop. The correction preserves the speed at the seam.
  const omega = TAU / 12;
  const turn = time * omega;
  const delta = sin(turn);
  const phase = (speed: number) => {
    const turns = Math.round(speed / omega);
    return turns * turn + (speed / omega - turns) * delta;
  };
  for (let j = 0; j <= samples; j++) {
    const f = (TAU * j) / samples;
    const edge = fround(cos(f) ** 4);
    const free = 1 - edge;
    const wave = sin(3 * f - phase(0.71) + 0.84 * sin(2 * f + phase(0.28)));
    const push = cos(5 * f + phase(0.36) + 0.7 * sin(3 * f - phase(0.8)));
    const curl = sin(4 * f + phase(0.58) + 1.3 * sin(2 * f - phase(0.63)));
    const over = sin(2 * f + phase(0.35) + 1.21 * cos(3 * f - phase(0.52)));
    const swell = cos(2 * f + phase(0.54) + 1.26 * wave);
    const h = 145 + 60 * edge;
    const width = 74 - 49 * edge;
    a.set(
      j,
      h + (18 * wave + 12 * push) * (free + 0.14) + 6 * over,
      width + (18 * curl - 23 * wave) * free + 7 * swell,
      0.16 + 0.38 * square(1 + sin(2 * f + phase(0.53) - 1.42 + 0.6 * push)) + 0.22 * square(wave),
    );
    b.set(
      j,
      h - 6 + (25 * curl - 13 * over) * (free + 0.08) + 7 * wave,
      width + 9 + (24 * push - 14 * curl) * free,
      0.11 + 0.12 * square(1 + cos(3 * f - phase(0.56) + 1.36 * over)) + 0.21 * square(1 + 0.85 * swell),
    );
    c.set(
      j,
      h + 5 + (24 * over + 15 * wave) * (free + 0.1),
      width + 16 + (20 * wave - 13 * over) * free,
      0.12 + 0.19 * square(1 + sin(4 * f + phase(0.55) + 1.24 * curl)),
    );
  }

  const sheet = Object.assign(document.createElement('canvas'), { width: resolution, height: resolution });
  const brush = sheet.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
  const image = brush.createImageData(resolution, resolution);
  for (let y = 0; y < resolution; y++) {
    const dy = (y + 0.5 - resolution / 2) * (480 / resolution);
    for (let x = 0; x < resolution; x++) {
      const pixel = (y * resolution + x) * 4;
      image.data[pixel + 3] = 255;
      const dx = (x + 0.5 - resolution / 2) * (480 / resolution);
      const r = Math.hypot(dx, dy);
      if (r > 241 || r < 83) continue;
      // Fade the moving highlights around the clock, date and battery.
      const gap = Math.min(
        Math.hypot(Math.max(0, Math.abs(dx) - 168), Math.max(0, Math.abs(dy) - 44)) - 13,
        Math.hypot(Math.max(0, Math.abs(dx) - 58), dy + 85) - 9,
        Math.hypot(Math.max(0, Math.abs(dx) - 36), dy - 85) - 9,
      );
      if (gap <= 0) continue;
      const fade = Math.min(gap / 22, 1);
      const opacity = fround(fade * fade * (3 - 2 * fade));
      const theta = ((Math.atan2(dy, dx) / TAU + 1) * samples) % samples;
      const j = Math.floor(theta),
        f = fround(theta - j),
        radius = fround(r);
      const energy = a.light(j, f, radius) + b.light(j, f, radius) + c.light(j, f, radius);
      const tone = 3 * Math.min(4095, Math.trunc(energy * opacity));
      image.data[pixel] = tones[tone] as number;
      image.data[pixel + 1] = tones[tone + 1] as number;
      image.data[pixel + 2] = tones[tone + 2] as number;
    }
  }
  brush.putImageData(image, 0, 0);
  ctx.drawImage(sheet, 0, 0, 480, 480);
}
