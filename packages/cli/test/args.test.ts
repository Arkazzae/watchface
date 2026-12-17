import { describe, expect, it } from 'vitest';
import { parseArgs } from '../src/args.ts';

describe('parseArgs', () => {
  it('reads commands and flags', () => {
    expect(parseArgs(['build', 'pulsar'])).toEqual({
      name: 'build',
      face: 'pulsar',
      options: {},
      ambient: false,
      values: {},
    });
    expect(
      parseArgs(['compare', 'pulsar', '--serial', 'emulator-5554', '--option', 'layout=date', '--ambient']),
    ).toEqual({
      name: 'compare',
      face: 'pulsar',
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
    [['bake', 'pulsar'], /Usage/],
    [['build'], /Usage/],
    [['build', 'pulsar', '--serial', 'x'], /Unknown argument --serial/],
    [['install', 'pulsar', '--serial'], /--serial needs a value/],
    [['compare', 'pulsar', '--option', 'layout'], /--option takes/],
    [['compare', 'pulsar', '--set', 'steps'], /--set takes/],
    [['compare', 'pulsar', '--set', 'PULSE=72'], /PULSE is not a Watch Face Format data source/],
    [['build', 'pulsar', '--set', 'STEP_COUNT=0'], /Unknown argument --set/],
  ])('rejects %j', (argv, message) => {
    expect(() => parseArgs(argv)).toThrow(message);
  });
});
