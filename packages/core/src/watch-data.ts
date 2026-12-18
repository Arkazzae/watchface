import type { Value } from './expression.ts';

export interface WatchDataOptions {
  /** Locale for day and month names. */
  locale?: string;
  /** Follows the watch setting, as `hourFormat="SYNC_TO_DEVICE"` does. */
  hour12?: boolean;
  /** Overrides or additions, for example `{ HEART_RATE: 0 }` for a missing reading. */
  values?: Record<string, Value>;
}

/** Digits shown by a DigitalClock, two characters each. */
export interface ClockDigits {
  hh: string;
  mm: string;
}

export type WatchData = Record<string, Value> & ClockDigits;

const pad = (n: number) => String(n).padStart(2, '0');

/** Sample values for the preview: the time from `date`, fixed readings for the sensors. */
export function watchData(
  date: Date,
  { locale = 'en', hour12 = false, values = {} }: WatchDataOptions = {},
): WatchData {
  const h = date.getHours();
  const h12 = h % 12 || 12;
  return {
    SECOND: date.getSeconds(),
    SECOND_Z: pad(date.getSeconds()),
    SECOND_MILLISECOND: date.getSeconds() + date.getMilliseconds() / 1000,
    MINUTE: date.getMinutes(),
    HOUR_0_23: h,
    HOUR_0_11: h % 12,
    HOUR_1_12: h12,
    DAY: date.getDate(),
    DAY_Z: pad(date.getDate()),
    MONTH: date.getMonth() + 1,
    MONTH_Z: pad(date.getMonth() + 1),
    DAY_OF_WEEK: date.getDay() + 1,
    YEAR: date.getFullYear(),
    DAY_OF_WEEK_S: date.toLocaleDateString(locale, { weekday: 'short' }),
    DAY_OF_WEEK_F: date.toLocaleDateString(locale, { weekday: 'long' }),
    MONTH_S: date.toLocaleDateString(locale, { month: 'short' }),
    IS_24_HOUR_MODE: hour12 ? 0 : 1,
    BATTERY_PERCENT: 78,
    STEP_COUNT: 6842,
    STEP_GOAL: 10000,
    STEP_PERCENT: 68,
    HEART_RATE: 72,
    UNREAD_NOTIFICATION_COUNT: 2,
    'WEATHER.IS_AVAILABLE': 1,
    'WEATHER.TEMPERATURE': 12,
    // 1 is Celsius, 2 Fahrenheit.
    'WEATHER.TEMPERATURE_UNIT': 1,
    hh: pad(hour12 ? h12 : h),
    mm: pad(date.getMinutes()),
    ...values,
  };
}
