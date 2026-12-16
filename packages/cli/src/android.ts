// Packages a WFF project folder into a signed APK with the Android build tools.

import { existsSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { androidSdk, type BuildConfig, KEY_PASSWORD, KEYSTORE } from './paths.ts';
import { run } from './tools.ts';

export interface PackageInput {
  src: string;
  out: string;
  version: number;
  wff: number;
  config: BuildConfig;
}

export function packageApk({ src, out, version, wff, config }: PackageInput) {
  // A new key would make every installed face a different app, so never create one here.
  if (!existsSync(KEYSTORE) || !existsSync(KEY_PASSWORD)) {
    throw new Error('No signing key in .keys/. See "Signing key" in CONTRIBUTING.md.');
  }
  const sdk = androidSdk();
  const tools = join(sdk, 'build-tools', config.buildTools);
  if (!existsSync(tools)) throw new Error(`Android build tools ${config.buildTools} not found in ${sdk}`);
  const minSdk = config.minSdk[String(wff)];
  if (!minSdk) throw new Error(`config.json has no minSdk for WFF ${wff}`);

  const tmp = (name: string) => `${out}.${name}`;
  try {
    run(join(tools, 'aapt2'), ['compile', '--dir', join(src, 'res'), '-o', tmp('res.zip')]);
    run(join(tools, 'aapt2'), [
      'link',
      '-o',
      tmp('raw.apk'),
      '-I',
      join(sdk, 'platforms', config.platform, 'android.jar'),
      '--manifest',
      join(src, 'AndroidManifest.xml'),
      '--min-sdk-version',
      String(minSdk),
      '--target-sdk-version',
      String(minSdk),
      '--version-code',
      String(version),
      '--version-name',
      String(version),
      tmp('res.zip'),
    ]);
    run(join(tools, 'zipalign'), ['-f', '-p', '4', tmp('raw.apk'), tmp('aligned.apk')]);
    run(join(tools, 'apksigner'), [
      'sign',
      '--ks',
      KEYSTORE,
      '--ks-pass',
      `file:${KEY_PASSWORD}`,
      '--out',
      out,
      tmp('aligned.apk'),
    ]);
    run(join(tools, 'apksigner'), ['verify', out]);
  } finally {
    for (const name of ['res.zip', 'raw.apk', 'aligned.apk']) rmSync(tmp(name), { force: true });
    rmSync(`${out}.idsig`, { force: true });
  }
  return statSync(out).size;
}
