// What the build hands to the pages' script.

import type { BakeMeta, FaceDocument } from '@watchface/core';
import type { AtlasRects } from './bake-job.ts';

export const BASE = '/watchface/';
export const SITE_URL = 'https://arkazzae.github.io/watchface/';

export interface SiteColor {
  id: string;
  name: string;
  href: string;
  data: string;
  color: string;
  swatch: string;
}

/** The home page lists families. A face page lists only that family's available colors. */
export interface SiteFace {
  id: string;
  name: string;
  namePl?: string;
  href: string;
  description: string;
  /** URL of the face's FaceData JSON. */
  data: string;
  apk?: { path: string; size?: number };
  og?: string;
  colors?: SiteColor[];
}

export interface SiteData {
  faces: SiteFace[];
}

/** Everything needed to draw a face live, loaded when the face comes on screen. */
export interface FaceData {
  face: FaceDocument;
  /** Full-size previews only. Thumbnails keep the static artwork. */
  animationUrl?: string;
  meta: BakeMeta;
  groups: {
    url: string;
    views: string[];
    rects: AtlasRects;
    sequence?: string;
    small?: { url: string; rects: AtlasRects };
  }[];
  /** TrueType family to font file URL. */
  fonts: Record<string, string>;
}
