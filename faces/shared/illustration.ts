import type { ArtEntry, BitmapFontArt } from '@watchface/render';
import { at, c, disc, ff, radial, tech } from '@watchface/render/paint';

// The ImageGen sheets contain four clock-free illustrations each. Only one 480 px painting
// is baked into the target APK. Locations are measured in the original plates' pixels.
const scenes = {
  latarnia: [316, 309, 587],
  szop: [935, 309, 586],
  warta: [315, 935, 587],
  zacisze: [934, 936, 589],
} as const;
const portraits = {
  shiba: [311, 307, 584],
  panda: [939, 308, 591],
  dalia: [314, 933, 583],
  cios: [939, 933, 588],
} as const;

export async function painting(id: keyof typeof scenes | keyof typeof portraits) {
  const scene = id in scenes;
  const [x, y, d] = { ...scenes, ...portraits }[id];
  const img = new Image();
  img.src = (scene ? new URL('./scenes.png', import.meta.url) : new URL('./icons.png', import.meta.url)).href;
  await img.decode();
  if (img.naturalWidth !== 1254 || img.naturalHeight !== 1254) throw Error(`Unexpected artwork size for ${id}`);
  return () => {
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, x - d / 2, y - d / 2, d, d, 0, 0, 480, 480);
  };
}

// Draw into a cell by ink bounds, so every number has the same optical height.
// The foreground glyphs stay independent of the motion layer and of the 12/24h setting.
export function figures(
  width: number,
  height: number,
  color: string,
  kind: 'round' | 'block' | 'print' | 'outline' = 'round',
): BitmapFontArt {
  return {
    cell: [width, height],
    chars: '0123456789',
    draw(ch) {
      c.save();
      c.font = `700 128px ${kind === 'block' ? tech : kind === 'print' ? 'Georgia, serif' : ff}`;
      const m = c.measureText(ch);
      const ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      c.translate(width / 2, height / 2);
      c.scale(((width - 10) * (ch === '1' ? 0.76 : 1)) / ink, (height - 11) / h);
      c.translate(
        (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
        (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
      );
      c.lineJoin = 'round';
      c.strokeStyle = color;
      c.fillStyle = color;
      if (kind === 'outline') {
        c.lineWidth = 2.7;
        c.strokeText(ch, 0, 0);
      } else {
        c.shadowColor = '#080a2090';
        c.shadowBlur = 6;
        c.shadowOffsetY = 3;
        c.fillText(ch, 0, 0);
        c.shadowColor = 'transparent';
        c.lineWidth = kind === 'round' ? 6 : 2.6;
        c.strokeText(ch, 0, 0);
      }
      c.restore();
    },
  };
}

export function colon(x: number, y: number, r: number, dy: number, color: string) {
  for (const s of [-1, 1]) disc(x, y + dy * s, r, color);
}

export function glow(x: number, y: number, r: number, color: string) {
  disc(x, y, r, radial(x, y, r, color, `${color.slice(0, 7)}00`));
}

export function star(x: number, y: number, r: number, color: string) {
  at(x, y, 0, () => {
    c.beginPath();
    c.moveTo(0, -r);
    for (let i = 0; i < 4; i++) {
      c.quadraticCurveTo(r * 0.07, -r * 0.07, r, 0);
      c.rotate(Math.PI / 2);
    }
    c.fillStyle = color;
    c.fill();
  });
}

// Small independent frame strips leave static illustrated pixels out of WFF animation memory.
export const cycle = (frames: number, draw: (fraction: number, i: number) => void): ArtEntry => ({
  frames,
  draw(i) {
    c.save();
    draw(i / frames, i);
    c.restore();
  },
});
export const once = (frames: number, draw: (fraction: number) => void): ArtEntry => ({
  frames,
  draw(i) {
    c.save();
    draw(i / (frames - 1));
    c.restore();
  },
});
