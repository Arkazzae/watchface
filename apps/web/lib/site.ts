// What the build hands to the pages' scripts.

import type { BakeMeta, FaceDocument } from '@watchface/core';
import type { AtlasRects } from './bake-job.ts';

export const BASE = '/watchface/';
export const SITE_URL = 'https://arkazzae.github.io/watchface/';

/** Width and height of the wall pictures. */
export const PICTURE = 440;

/** A face's picture on the wall: active, or always-on with `night`. */
export const pictureUrl = (id: string, night = false) => `${BASE}img/${id}${night ? '-aod' : ''}.webp`;

/** One face, in one color, in the data of the home page. */
export interface GalleryFace {
  id: string;
  /** Id of the family's first color. It names the design on the wall. */
  family: string;
  name: string;
  color?: string;
  swatch?: string;
  about: string;
  /** Only published colors link to an APK and baked layers. */
  apk?: string;
  live?: string;
  upcoming?: string;
  size?: string;
}

/** Everything needed to draw a face live. */
export interface FaceData {
  face: FaceDocument;
  /** The looping background, for a face that has one. */
  animationUrl?: string;
  meta: BakeMeta;
  groups: { url: string; views: string[]; rects: AtlasRects; sequence?: string }[];
  /** TrueType family to font file URL. */
  fonts: Record<string, string>;
}
