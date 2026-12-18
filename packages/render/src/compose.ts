// Composes a face from its baked PNGs the way the watch does. Used by previews and thumbnails,
// so a preview cannot drift from what the watch shows.

import {
  type BakeMeta,
  digitAt,
  evaluate,
  type FaceDocument,
  holds,
  type Layer,
  layerText,
  type Moment,
  sequenceFrame,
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
  transparent?: boolean;
  /**
   * Seconds since the screen came on, and since a tap, as the watch plays sequences after waking.
   * Without it sequences show what stays on screen once they have played.
   */
  moment?: Moment;
}

export function compose(ctx: CanvasRenderingContext2D, input: ComposeInput) {
  const { face, meta, images, data, options = {}, ambient = false, moment } = input;
  const image = (file: string) => {
    const img = images[file];
    if (!img) throw new Error(`image ${file} is not loaded`);
    return img;
  };
  if (input.transparent) ctx.clearRect(0, 0, face.size, face.size);
  else {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, face.size, face.size);
  }

  const paint = (layers: readonly Layer[]) => {
    for (const l of layers) {
      switch (l.type) {
        case 'image': {
          const m = meta.art[l.art];
          if (!m) throw new Error(`art "${l.art}" was not baked`);
          const [dx, dy] = (l.shift ?? ['0', '0']).map((v) => Number(evaluate(v, data)));
          let file = m.file;
          if (l.frame !== undefined && m.frames) {
            // The watch compares the value with each frame number and falls back to frame 0.
            const k = Number(evaluate(l.frame, data));
            file = (Number.isInteger(k) && m.frames[k]) || m.file;
          }
          ctx.drawImage(image(file), m.x + (dx as number), m.y + (dy as number), m.w, m.h);
          break;
        }
        case 'sequence': {
          const m = meta.art[l.art];
          if (!m) throw new Error(`art "${l.art}" was not baked`);
          const frames = m.frames ?? [m.file];
          const k = sequenceFrame(l, frames.length, moment);
          if (k !== null) ctx.drawImage(image(frames[k] as string), m.x, m.y, m.w, m.h);
          break;
        }
        case 'when': {
          paint(l.cases.find((k) => holds(k.if, data))?.layers ?? l.else ?? []);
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
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = l.color ?? '#fff';
          const text = layerText(l, data);
          // The watch centres the line box, from the font's ascent to its descent, in the part,
          // and puts the baseline on a whole pixel.
          const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(text);
          // It moves on by whole pixels per glyph and adds the spacing after every glyph, the last one too.
          const gap = (l.spacing ?? 0) * l.size;
          // Seen on a Wear OS 6 emulator: ligatures such as `--` stay at 0.028 em of spacing and break at 0.035.
          const glyphs = Math.abs(l.spacing ?? 0) < LIGATURE_SPACING ? ligatures(ctx, text) : [...text];
          const advances = glyphs.map((g) => Math.round(ctx.measureText(g).width) + gap);
          let left = x + (w - advances.reduce((a, b) => a + b, 0)) / 2;
          const baseline = Math.round(y + (h - ascent - descent) / 2 + ascent);
          glyphs.forEach((g, i) => {
            ctx.fillText(g, left, baseline);
            left += advances[i] as number;
          });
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

const LIGATURE_SPACING = 0.03;

/**
 * Splits text into the glyphs the font draws, keeping ligatures such as `--` together.
 * A run of characters is a ligature when it sets narrower or wider than its parts without kerning.
 */
function ligatures(ctx: CanvasRenderingContext2D, text: string): string[] {
  const kerning = ctx.fontKerning;
  ctx.fontKerning = 'none';
  const width = (t: string) => ctx.measureText(t).width;
  const chars = [...text];
  const out: string[] = [];
  for (let i = 0; i < chars.length; ) {
    let n = 1;
    for (const k of [3, 2]) {
      const run = chars.slice(i, i + k);
      if (run.length === k && Math.abs(width(run.join('')) - run.reduce((a, ch) => a + width(ch), 0)) > 0.01) {
        n = k;
        break;
      }
    }
    out.push(chars.slice(i, i + n).join(''));
    i += n;
  }
  ctx.fontKerning = kerning;
  return out;
}
