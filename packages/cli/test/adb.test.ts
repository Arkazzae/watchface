import { describe, expect, it } from 'vitest';
import { isHour12, parseBatteryLevel, parseDeviceTime, parseLocale, secondsBetween } from '../src/adb.ts';

describe('adb output', () => {
  it('reads the device time', () => {
    expect(parseDeviceTime('2026-12-16T21:03:04\r\n')).toBe('2026-12-16T21:03:04');
    expect(() => parseDeviceTime('date: bad format')).toThrow('unexpected device time');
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

describe('parseBatteryLevel', () => {
  it('reads the level line of dumpsys battery', () => {
    expect(parseBatteryLevel('Current Battery Service state:\n  present: true\n  level: 78\n  scale: 100\n')).toBe(78);
    expect(parseBatteryLevel("Can't find service: battery")).toBeUndefined();
  });
});
