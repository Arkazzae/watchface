// Swaps an atlas PNG for lossless WebP when cwebp is installed and the WebP decodes to the
// same RGBA bytes, transparent pixels included. Otherwise the PNG stays.

import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, statSync } from 'node:fs';
import { decodePam, decodePng, samePixels } from './png.ts';

let tools: boolean | undefined;

export function haveWebpTools(): boolean {
  if (tools === undefined) {
    try {
      execFileSync('cwebp', ['-version'], { stdio: 'ignore' });
      execFileSync('dwebp', ['-version'], { stdio: 'ignore' });
      tools = true;
    } catch {
      tools = false;
    }
  }
  return tools;
}

/** Returns the path to serve: the WebP next to `png`, or `png` itself. */
export function losslessWebp(png: string): string {
  if (!haveWebpTools()) return png;
  const webp = png.replace(/\.png$/, '.webp');
  const pam = `${webp}.pam`;
  execFileSync('cwebp', ['-quiet', '-lossless', '-exact', '-z', '9', '-mt', png, '-o', webp]);
  execFileSync('dwebp', ['-quiet', '-pam', webp, '-o', pam]);
  const same = samePixels(decodePng(readFileSync(png)), decodePam(readFileSync(pam)));
  rmSync(pam);
  if (same && statSync(webp).size < statSync(png).size) return webp;
  rmSync(webp);
  return png;
}
