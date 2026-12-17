// File sizes from the latest published release, through the gh CLI. With no gh, no login or no
// release yet, the site is built without sizes.

import { execFileSync } from 'node:child_process';

export const REPO = 'Arkazzae/watchface';

export function releaseSizes(): Map<string, number> {
  try {
    const out = execFileSync('gh', ['release', 'view', '--repo', REPO, '--json', 'assets'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 30_000,
    });
    const { assets } = JSON.parse(out) as { assets: { name: string; size: number }[] };
    return new Map(assets.map((a) => [a.name, a.size]));
  } catch {
    console.log('No release found, so the pages show no download sizes.');
    return new Map();
  }
}
