import { describe, expect, it } from 'vitest';
import { parseArgs } from '../src/args.ts';

describe('parseArgs', () => {
  it('reads commands and flags', () => {
    expect(parseArgs(['build', 'tubes'])).toEqual({
      name: 'build',
      face: 'tubes',
      options: {},
      ambient: false,
      values: {},
    });
    expect(
      parseArgs(['compare', 'tubes', '--serial', 'emulator-5554', '--option', 'layout=date', '--ambient']),
    ).toEqual({
      name: 'compare',
      face: 'tubes',
      serial: 'emulator-5554',
      options: { layout: 'date' },
      ambient: true,
      values: {},
    });
    expect(
      parseArgs([
        'compare',
        'orbit',
        '--set',
        'STEP_COUNT=0',
        '--set',
        'WEATHER.IS_AVAILABLE=0',
        '--set',
        'DAY_OF_WEEK_S=Thu',
      ]).values,
    ).toEqual({ STEP_COUNT: 0, 'WEATHER.IS_AVAILABLE': 0, DAY_OF_WEEK_S: 'Thu' });
  });

  it.each([
    [[], /Usage/],
    [['bake', 'tubes'], /Usage/],
    [['build'], /Usage/],
    [['build', 'tubes', '--serial', 'x'], /Unknown argument --serial/],
    [['install', 'tubes', '--serial'], /--serial needs a value/],
    [['compare', 'tubes', '--option', 'layout'], /--option takes/],
    [['compare', 'tubes', '--set', 'steps'], /--set takes/],
    [['compare', 'tubes', '--set', 'PULSE=72'], /PULSE is not a Watch Face Format data source/],
    [['build', 'tubes', '--set', 'STEP_COUNT=0'], /Unknown argument --set/],
  ])('rejects %j', (argv, message) => {
    expect(() => parseArgs(argv)).toThrow(message);
  });
});
