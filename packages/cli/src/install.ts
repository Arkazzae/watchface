import { existsSync } from 'node:fs';
import { androidPackage } from '@watchface/core';
import { Adb } from './adb.ts';
import { apkPath, loadFace } from './build.ts';
import { loadConfig, ROOT } from './paths.ts';
import { UsageError } from './tools.ts';

export function install(id: string, serial?: string) {
  const face = loadFace(id);
  const apk = apkPath(face);
  if (!existsSync(apk))
    throw new UsageError(`${apk.replace(`${ROOT}/`, '')} does not exist. Run: pnpm face build ${id}`);
  const adb = new Adb(serial);
  const pkg = androidPackage(loadConfig().appId, face);
  console.log(adb.run('install', '-r', apk));
  console.log(
    adb.shell(
      'am',
      'broadcast',
      '-a',
      'com.google.android.wearable.app.DEBUG_SURFACE',
      '--es',
      'operation',
      'set-watchface',
      '--es',
      'watchFaceId',
      pkg,
    ),
  );
}
