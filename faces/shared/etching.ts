import { c, curves } from '@watchface/render/paint';

type Stroke = [color: string, path: string, width?: number];

/** Sparse, unfilled line work for the always-on view. Coordinates are in dial pixels. */
export function etching(...strokes: Stroke[]) {
  return () => {
    c.save();
    c.lineJoin = c.lineCap = 'round';
    for (const [color, path, width = 2] of strokes) curves(path, color, width);
    c.restore();
  };
}
