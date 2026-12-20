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
    LANGUAGE_CODE: new Intl.Locale(locale).language,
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
    'WEATHER.DAYS.0.IS_AVAILABLE': 1,
    'WEATHER.DAYS.0.TEMPERATURE_HIGH': 16,
    'WEATHER.DAYS.0.TEMPERATURE_LOW': 7,
    // 0 unknown, 1 clear, 2 cloudy, 3 fog, 4 heavy rain, 5 heavy snow, 6 rain, 7 snow, 8 sunny,
    // 9 thunderstorm, 10 sleet, 11 light snow, 12 light rain, 13 mist, 14 partly cloudy, 15 windy.
    'WEATHER.CONDITION': 14,
    'WEATHER.CONDITION_NAME': 'Partly cloudy',
    'WEATHER.IS_DAY': h >= 7 && h < 19 ? 1 : 0,
    'WEATHER.CHANCE_OF_PRECIPITATION': 20,
    'WEATHER.HOURS.0.IS_AVAILABLE': 1,
    'WEATHER.HOURS.0.UV_INDEX': 2,
    'WEATHER.HOURS.0.CONDITION': 14,
    'WEATHER.HOURS.0.TEMPERATURE': 12,
    'WEATHER.HOURS.1.IS_AVAILABLE': 1,
    'WEATHER.HOURS.1.CONDITION': 12,
    'WEATHER.HOURS.1.TEMPERATURE': 11,
    'WEATHER.HOURS.2.IS_AVAILABLE': 1,
    'WEATHER.HOURS.2.CONDITION': 6,
    'WEATHER.HOURS.2.TEMPERATURE': 10,
    'WEATHER.HOURS.3.IS_AVAILABLE': 1,
    'WEATHER.HOURS.3.CONDITION': 2,
    'WEATHER.HOURS.3.TEMPERATURE': 12,
    'WEATHER.HOURS.4.IS_AVAILABLE': 1,
    'WEATHER.HOURS.4.CONDITION': 8,
    'WEATHER.HOURS.4.TEMPERATURE': 14,
    'WEATHER.IS_ERROR': 0,
    BATTERY_IS_LOW: 0,
    BATTERY_CHARGING_STATUS: 0,
    MOON_PHASE_POSITION: 10,
    MOON_PHASE_TYPE: 3,
    hh: pad(hour12 ? h12 : h),
    mm: pad(date.getMinutes()),
    ...values,
  };
}
