import { describe, expect, it } from 'vitest';
import { isHour12, parseDeviceTime, parseLocale, parseScreenSize, secondsBetween } from '../src/adb.ts';

describe('adb output', () => {
  it('reads the device time', () => {
    expect(parseDeviceTime('2026-12-16T21:03:04\r\n')).toBe('2026-12-16T21:03:04');
    expect(() => parseDeviceTime('date: bad format')).toThrow('unexpected device time');
  });

  it('prefers the override screen size', () => {
    expect(parseScreenSize('Physical size: 480x480\n')).toEqual({ width: 480, height: 480 });
    expect(parseScreenSize('Physical size: 480x480\nOverride size: 438x438\n')).toEqual({ width: 438, height: 438 });
    expect(() => parseScreenSize('error: no devices')).toThrow();
  });

  it('follows the 12/24 setting, and the locale when it is unset', () => {
    expect(isHour12('12\n', 'pl-PL')).toBe(true);
    expect(isHour12('24', 'en-US')).toBe(false);
    expect(isHour12('null', 'en-US')).toBe(true);
    expect(isHour12('null', 'pl-PL')).toBe(false);
  });

  it('reads the locale', () => {
    expect(parseLocale('en-US\r\n')).toBe('en-US');
    expect(parseLocale('\n')).toBe('');
  });

  it('lists every second of the capture, across a minute boundary', () => {
    expect(secondsBetween('2026-12-16T21:03:59', '2026-12-16T21:04:01')).toEqual([
      '2026-12-16T21:03:59',
      '2026-12-16T21:04:00',
      '2026-12-16T21:04:01',
    ]);
    expect(() => secondsBetween('2026-12-16T21:04:01', '2026-12-16T21:03:59')).toThrow('backwards');
    expect(() => secondsBetween('2026-12-16T21:00:00', '2026-12-16T21:01:00')).toThrow('more than');
  });
});
