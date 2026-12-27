// Messages between the site's bake script and the page it opens in headless Chrome.

import type { BakeMeta, FaceDocument } from '@watchface/core';

export const BAKE_PAGE = '/apps/web/bake/index.html';
export const BAKE_API = '/__webbake';

export interface BakeJob {
  faces: FaceDocument[];
  locale: string;
  previews: boolean;
}

/** Where each file of a group sits in its atlas picture: `[x, y, w, h]`. */
export type AtlasRects = Record<string, [number, number, number, number]>;

export interface BakedGroup {
  /** File name of the atlas, such as `group-0.png`; the build may swap it for a lossless WebP. */
  file: string;
  views: string[];
  rects: AtlasRects;
  /** Frames of one action. They load only when the dial plays it. */
  sequence?: string;
}

export interface BakedFace {
  id: string;
  meta: BakeMeta;
  groups: BakedGroup[];
}

export interface BakeOutput {
  faces: BakedFace[];
}
