// Messages between the CLI and the page it opens in headless Chrome. No DOM types here,
// so the CLI can import this file.

import type { BakeMeta, FaceDocument, LightReport } from '@watchface/core';
import type { DifferenceReport } from './difference.ts';

export const PAGE_PATH = '/packages/render/page.html';
/** Prefix of the endpoints the CLI serves to the page. */
export const API = '/__watchface';

export interface BakeJob {
  task: 'bake';
  face: FaceDocument;
  /** URL of the face's art module. */
  artUrl: string;
  locale: string;
}

export interface CompareJob {
  task: 'compare';
  face: FaceDocument;
  meta: BakeMeta;
  /** Folder URL holding the baked PNGs, ending with a slash. */
  resourcesUrl: string;
  screenshotUrl: string;
  /** Local times from the start to the end of the capture, one per second. */
  times: string[];
  hour12: boolean;
  locale: string;
  options: Record<string, string>;
  ambient: boolean;
  /** Data source readings that replace the preview's sample values. */
  values: Record<string, number | string>;
}

export type Job = BakeJob | CompareJob;

export type BakeResult = { task: 'bake'; meta: BakeMeta; light: LightReport };
export type CompareResult = { task: 'compare'; width: number; height: number; difference: DifferenceReport };
export type JobResult = BakeResult | CompareResult;
