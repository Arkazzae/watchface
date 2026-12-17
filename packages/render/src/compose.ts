// Composes a face from its baked PNGs the way the watch does. Used by previews and thumbnails,
// so a preview cannot drift from what the watch shows.

import {
  type BakeMeta,
  digitAt,
  evaluate,
  type FaceDocument,
  type Layer,
  layerText,
  type WatchData,
} from '@watchface/core';

export interface ComposeInput {
  face: FaceDocument;
  meta: BakeMeta;
  /** Resource name (file name without .png) to image. */
  images: Readonly<Record<string, CanvasImageSource>>;
  data: WatchData;
  /** Option id to choice id; defaults apply to the rest. */
  options?: Readonly<Record<string, string>>;
  ambient?: boolean;
}

export function compose(ctx: CanvasRenderingContext2D, input: ComposeInput) {
  const { face, meta, images, data, options = {}, ambient = false } = input;
  const image = (file: string) => {
    const img = images[file];
    if (!img) throw new Error(`image ${file} is not loaded`);
    return img;
  };
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, face.size, face.size);

  const paint = (layers: readonly Layer[]) => {
    for (const l of layers) {
      switch (l.type) {
        case 'image': {
          const m = meta.art[l.art];
          if (!m) throw new Error(`art "${l.art}" was not baked`);
          const [dx, dy] = (l.shift ?? ['0', '0']).map((v) => Number(evaluate(v, data)));
          ctx.drawImage(image(m.file), m.x + (dx as number), m.y + (dy as number), m.w, m.h);
          break;
        }
        case 'digits': {
          const f = meta.fonts[l.font];
          if (!f) throw new Error(`bitmap font "${l.font}" was not baked`);
          for (const [part, x] of l.slots) {
            const glyph = f.glyphs[digitAt(part, data)];
            if (!glyph) continue;
            ctx.drawImage(image(glyph), Math.round(x - f.w / 2), Math.round(l.y - f.h / 2), f.w, f.h);
          }
          break;
        }
        case 'hand': {
          const m = meta.art[l.art];
          if (!m) throw new Error(`art "${l.art}" was not baked`);
          const [px, py] = l.pivot;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate((Number(evaluate(l.angle, data)) * Math.PI) / 180);
          ctx.translate(-px, -py);
          ctx.drawImage(image(m.file), m.x, m.y, m.w, m.h);
          ctx.restore();
          break;
        }
        case 'text': {
          const [x, y, w, h] = l.box;
          if (l.bitmap) {
            const f = meta.fonts[l.font];
            if (!f) throw new Error(`bitmap font "${l.font}" was not baked`);
            const k = l.size / f.h;
            const gap = (l.spacing ?? 0) * l.size;
            const chars = [...layerText(l, data)];
            const width = chars.length * (f.w * k + gap) - (chars.length ? gap : 0);
            let left = x + (w - width) / 2;
            for (const ch of chars) {
              const glyph = f.glyphs[ch];
              if (glyph) ctx.drawImage(image(glyph), left, y + (h - l.size) / 2, f.w * k, l.size);
              left += f.w * k + gap;
            }
            break;
          }
          ctx.save();
          ctx.font = `${l.size}px ${l.font}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = l.color ?? '#fff';
          ctx.letterSpacing = `${(l.spacing ?? 0) * l.size}px`;
          const text = layerText(l, data);
          // The watch centres the line box, from the font's ascent to its descent, in the part.
          const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(text);
          ctx.fillText(text, x + w / 2, y + (h - ascent - descent) / 2 + ascent);
          ctx.restore();
          break;
        }
        case 'arc': {
          const [cx, cy] = l.center;
          const start = Number(evaluate(l.start, data));
          const end = Number(evaluate(l.end, data));
          if (end <= start) break;
          ctx.beginPath();
          ctx.arc(cx, cy, l.radius, ((start - 90) * Math.PI) / 180, ((end - 90) * Math.PI) / 180);
          ctx.lineWidth = l.thickness;
          ctx.strokeStyle = l.color;
          ctx.stroke();
          break;
        }
        case 'rect': {
          const [x, y, w, h] = l.box;
          const width = l.width === undefined ? w : Number(evaluate(l.width, data));
          ctx.fillStyle = l.color;
          if (width > 0) ctx.fillRect(x, y, width, h);
          break;
        }
        case 'choice': {
          const option = face.options?.find((o) => o.id === l.option);
          if (!option) throw new Error(`no option "${l.option}"`);
          paint(l.cases[options[option.id] ?? option.default] ?? []);
          break;
        }
      }
    }
  };
  paint(ambient ? face.ambient : face.active);
}
