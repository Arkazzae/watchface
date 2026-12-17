// Where the screen sits in the drawn watch (src/watch/case.webp), as shares of the picture:
// centre x and y, and the diameter as a share of the picture's width. Measured on the 1360 x 1520
// original: the black opening is 955 px across, centred at 583.5, 759.5.

export const SCREEN = { x: 583.5 / 1360, y: 759.5 / 1520, d: 956 / 1360 } as const;
export const CASE_RATIO = 1360 / 1520;

/** The watch app's browse screen, in its 480 unit design (apps/watch ui/Browse.kt). */
export const APP = {
  size: 480,
  dial: { cx: 240, cy: 176, r: 152 },
  /** Position bar: radius, start angle clockwise from twelve, sweep, stroke. */
  bar: { r: 226, from: 62, sweep: 56, width: 7 },
} as const;

/** An SVG arc round the screen's centre, clockwise from `from` degrees (twelve is 0), in app units. */
export function arcPath(r: number, from: number, sweep: number): string {
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(240 + r * Math.sin(a)).toFixed(2)} ${(240 - r * Math.cos(a)).toFixed(2)}`;
  };
  return `M${at(from)}A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${at(from + sweep)}`;
}
