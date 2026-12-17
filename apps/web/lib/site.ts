// What the build hands to the pages' script.

import type { BakeMeta, FaceDocument } from '@watchface/core';
import type { AtlasRects } from './bake-job.ts';

export const BASE = '/watchface/';
export const SITE_URL = 'https://arkazzae.github.io/watchface/';

/** One entry per face in every page, in catalog order. */
export interface SiteFace {
  id: string;
  name: string;
  href: string;
  description: string;
  /** URL of the face's FaceData JSON. */
  data: string;
}

export interface SiteData {
  faces: SiteFace[];
}

/** Everything needed to draw a face live, loaded when the face comes on screen. */
export interface FaceData {
  face: FaceDocument;
  meta: BakeMeta;
  groups: { url: string; views: string[]; rects: AtlasRects; small: { url: string; rects: AtlasRects } }[];
  /** TrueType family to font file URL. */
  fonts: Record<string, string>;
}
