// The size of a file in the latest published release, through the gh CLI. With no gh, no login or no
// release yet, the guide shows no size.

import { execFileSync } from 'node:child_process';

export const REPO = 'Arkazzae/watchface';

export function releaseSize(file: string): number | undefined {
  try {
    const out = execFileSync('gh', ['release', 'view', '--repo', REPO, '--json', 'assets'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 30_000,
    });
    const { assets } = JSON.parse(out) as { assets: { name: string; size: number }[] };
    return assets.find((a) => a.name === file)?.size;
  } catch {
    console.log('No release found, so the guide shows no download size.');
    return undefined;
  }
}
