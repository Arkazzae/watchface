import { join } from 'node:path';
import { androidSdk } from './paths.ts';
import { run, runBinary } from './tools.ts';

/** `adb shell date +%Y-%m-%dT%H:%M:%S` output to a local time string. */
export function parseDeviceTime(output: string): string {
  const time = output.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(time)) throw new Error(`unexpected device time "${time}"`);
  return time;
}

/** `adb shell wm size` output; an override size wins over the physical one. */
export function parseScreenSize(output: string): { width: number; height: number } {
  const sizes = [...output.matchAll(/(Physical|Override) size: (\d+)x(\d+)/g)];
  const pick = sizes.find((m) => m[1] === 'Override') ?? sizes[0];
  if (!pick) throw new Error(`unexpected screen size "${output.trim()}"`);
  return { width: Number(pick[2]), height: Number(pick[3]) };
}

/**
 * Whether the watch shows 12-hour time. `setting` is `settings get system time_12_24`,
 * which is "null" until the user picks one; then the locale decides.
 */
export function isHour12(setting: string, locale: string): boolean {
  const value = setting.trim();
  if (value === '12') return true;
  if (value === '24') return false;
  return new Intl.DateTimeFormat(locale || 'en-US', { hour: 'numeric' }).resolvedOptions().hour12 ?? false;
}

/** `getprop persist.sys.locale` or `ro.product.locale`, such as "en-US". Empty when unset. */
export function parseLocale(output: string): string {
  const locale = output.trim();
  return /^[a-zA-Z]{2,3}(-[\w]+)*$/.test(locale) ? locale : '';
}

/** Local times from start to end inclusive, one per second. */
export function secondsBetween(start: string, end: string, limit = 30): string[] {
  const from = new Date(start).getTime();
  const to = new Date(end).getTime();
  if (!(to >= from)) throw new Error(`device time went backwards: ${start} to ${end}`);
  const count = (to - from) / 1000 + 1;
  if (count > limit) throw new Error(`capture took ${count - 1} s, more than ${limit - 1} s`);
  return Array.from({ length: count }, (_, i) => localTime(new Date(from + i * 1000)));
}

const pad = (n: number) => String(n).padStart(2, '0');
function localTime(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export class Adb {
  readonly #binary = join(androidSdk(), 'platform-tools/adb');
  readonly #serial: string[];
  constructor(serial?: string) {
    this.#serial = serial ? ['-s', serial] : [];
  }
  run(...args: string[]): string {
    return run(this.#binary, [...this.#serial, ...args]).trim();
  }
  shell(...args: string[]): string {
    return this.run('shell', ...args);
  }
  screenshot(): Buffer {
    return runBinary(this.#binary, [...this.#serial, 'exec-out', 'screencap', '-p']);
  }
  time(): string {
    return parseDeviceTime(this.shell('date', '+%Y-%m-%dT%H:%M:%S'));
  }
  locale(): string {
    return (
      parseLocale(this.shell('getprop', 'persist.sys.locale')) ||
      parseLocale(this.shell('getprop', 'ro.product.locale'))
    );
  }
}
