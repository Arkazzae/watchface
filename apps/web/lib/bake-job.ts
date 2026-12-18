// Messages between the site's bake script and the page it opens in headless Chrome.

import type { BakeMeta, FaceDocument } from '@watchface/core';

export const BAKE_PAGE = '/apps/web/bake/index.html';
export const BAKE_API = '/__webbake';

export interface BakeJob {
  faces: FaceDocument[];
  locale: string;
}

/** Where each file of a group sits in its atlas picture: `[x, y, w, h]`. */
export type AtlasRects = Record<string, [number, number, number, number]>;

export interface BakedGroup {
  /** File name of the atlas, such as `group-0.png`; the build may swap it for a lossless WebP. */
  file: string;
  views: string[];
  rects: AtlasRects;
  width: number;
  height: number;
  /** Thumbnails draw the resting frame. Only the full dial loads the rest of the sequence. */
  sequence?: string;
  small?: { file: string; rects: AtlasRects };
}

/** Small dials draw from layers at this scale: 288 px across, for a dial of 144 px on a 2x screen. */
export const SMALL_SCALE = 0.6;

export interface BakedStill {
  /** viewKey of what it shows. */
  view: string;
  /** Full size, 480 px. Only for the default view. */
  file?: string;
  /** At SMALL_SCALE. */
  small: string;
}

export interface BakedFace {
  id: string;
  meta: BakeMeta;
  groups: BakedGroup[];
  stills: BakedStill[];
  /** Link preview picture. */
  og: string;
}

export interface BakeOutput {
  faces: BakedFace[];
}
