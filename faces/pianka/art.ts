import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { c, disc, radial, rng, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { figures } from '../shared/warsztat-type.ts';

// One separable box-blur pass in each direction. All relief work happens at bake time.
function soften(a: Float32Array, w: number, h: number, r: number) {
  const temp = new Float32Array(a.length);
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -r; x < w; x++) {
      if (x + r < w) sum += a[y * w + x + r] as number;
      if (x > r) sum -= a[y * w + x - r - 1] as number;
      if (x >= 0) temp[y * w + x] = sum / (2 * r + 1);
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y < h; y++) {
      if (y + r < h) sum += temp[(y + r) * w + x] as number;
      if (y > r) sum -= temp[(y - r - 1) * w + x] as number;
      if (y >= 0) a[y * w + x] = sum / (2 * r + 1);
    }
  }
}

// Chamfer distance from the outline supplies an inflated cross-section. Derive
// normals from the softened surface so highlights follow every figure's counters.
function inflate(violet: boolean) {
  const { width: w, height: h } = c.canvas;
  const image = c.getImageData(0, 0, w, h),
    pixels = image.data;
  const mask = Float32Array.from({ length: w * h }, (_, i) => (pixels[4 * i + 3] as number) / 255);
  const relief = new Float32Array(w * h);
  soften(mask, w, h, 7);
  soften(mask, w, h, 7);
  for (const step of [1, -1]) {
    for (let j = 0; j < w * h; j++) {
      const i = step === 1 ? j : w * h - j - 1;
      if ((mask[i] as number) < 0.5) continue;
      relief[i] = Math.min(
        step === 1 ? Infinity : (relief[i] as number),
        (relief[i - step] as number) + 1,
        (relief[i - step * w] as number) + 1,
        (relief[i - step * w - step] as number) + Math.SQRT2,
        (relief[i - step * w + step] as number) + Math.SQRT2,
      );
    }
  }
  for (let i = 0; i < relief.length; i++) relief[i] = 74 * Math.sqrt(1 - Math.exp(-(relief[i] as number) / 34));
  for (let i = 0; i < 3; i++) soften(relief, w, h, 6);
  const random = rng(1414);
  for (let i = 0; i < relief.length; i++) {
    const coverage = ((mask[i] as number) - 0.5) * 16 + 0.5;
    pixels[i * 4 + 3] = 255 * coverage;
    if (coverage <= 0) continue;
    const dx = ((relief[i - 1] as number) - (relief[i + 1] as number)) / 2;
    const dy = ((relief[i - w] as number) - (relief[i + w] as number)) / 2;
    const invLen = 1 / Math.hypot(dx, dy, 1);
    const diffuse = (-0.44 * dx - 0.64 * dy + 0.62) * invLen;
    const gloss = Math.max(0, (-0.31 * dx - 0.47 * dy + 0.826) * invLen) ** 29;
    const bounce = Math.max(0, (0.21 * dx + 0.64 * dy + 0.74) * invLen) ** 10;
    const k = diffuse * 0.37 + 0.76,
      grain = (random() - 0.5) * 5;
    const pearl = (violet ? 78 : 35) * gloss + (violet ? 36 : 20) * bounce + grain;
    pixels[i * 4] = (violet ? 107 : 232) * k + pearl;
    pixels[i * 4 + 1] = (violet ? 122 : 232) * k + pearl;
    pixels[i * 4 + 2] = (violet ? 125 + 110 * k : 235 * k + 6) + pearl;
  }
  c.putImageData(image, 0, 0);
}
function foam(violet: boolean): BitmapFontArt {
  const face = figures(164, 184, '#fff');
  return {
    ...face,
    draw(ch) {
      face.draw(ch);
      inflate(violet);
    },
  };
}

function ball(x: number, y: number, r: number) {
  disc(x, y, r, radial(x - r * 0.42, y - r * 0.56, r * 1.65, '#fff8cb', '#ffa340', '#ff6900', '#a92800'));
}
export const art: FaceArt['art'] = {
  etch: etching(
    ['#a6643e', 'M397 291 A10 10 0 1 0 417 291 A10 10 0 1 0 397 291 M424 230 Q415 232 414 241'],
    ['#5d6596', 'M425 309 A5 5 0 1 0 435 309 A5 5 0 1 0 425 309 M398 200 A7 7 0 1 0 412 200 A7 7 0 1 0 398 200'],
  ),
  float: {
    frames: 60,
    draw(frame) {
      const t = (TAU * frame) / 60;
      const y = 246 + 32 * Math.sin(t);
      const x = 427 + 6 * Math.sin(2 * t);
      ball(x, y, 28 + 2 * Math.cos(t));
      ball(x - 15, y - 43, 3.8 + 1.6 * Math.sin(t));
    },
  },
  bubbles: {
    frames: 36,
    draw(frame) {
      const t = frame / 35,
        random = rng(1495);
      c.globalAlpha = Math.sin(Math.PI * t);
      for (let i = 0; i < 9; i++) {
        const x = 423 + (random() - 0.5) * 72;
        ball(x, 300 - t * (70 + random() * 143), 2 + 7 * random());
      }
    },
  },
  dim() {
    disc(427, 246, 18, null, '#c45b1b', 2);
  },
};

export const fonts: FaceArt['fonts'] = {
  pearl: foam(false),
  iris: foam(true),
  dimpearl: figures(164, 184, '#a4a4b0', true),
  dimiris: figures(164, 184, '#7c85c7', true),
};
