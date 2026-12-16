import { existsSync, readFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');

export interface BuildConfig {
  /** Prefix of every face package. The one place the app ID is set. */
  appId: string;
  buildTools: string;
  platform: string;
  /** Minimum Android SDK per Watch Face Format version. */
  minSdk: Record<string, number>;
  /** Locale for day and month names in preview screenshots. */
  previewLocale: string;
}

export function loadConfig(): BuildConfig {
  return JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8')) as BuildConfig;
}

export const facePaths = (id: string) => {
  const dist = join(ROOT, 'dist', id);
  const src = join(dist, 'src');
  return {
    face: join(ROOT, 'faces', id, 'face.json'),
    dist,
    src,
    drawable: join(src, 'res/drawable-nodpi'),
    preview: join(dist, 'preview'),
    meta: join(dist, 'meta.json'),
  };
};

export const KEYSTORE = join(ROOT, '.keys/faces.p12');
export const KEY_PASSWORD = join(ROOT, '.keys/password');

export function androidSdk(): string {
  const env = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
  if (env) return env;
  return platform() === 'darwin' ? join(homedir(), 'Library/Android/sdk') : join(homedir(), 'Android/Sdk');
}

export function chromePath(): string {
  if (process.env.CHROME) return process.env.CHROME;
  const candidates =
    platform() === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('Chrome not found. Set CHROME to its executable.');
  return found;
}
