import { describe, expect, it } from 'vitest';
import { parseArgs } from '../src/args.ts';

describe('parseArgs', () => {
  it('reads commands and flags', () => {
    expect(parseArgs(['build', 'tubes'])).toEqual({ name: 'build', face: 'tubes', options: {}, ambient: false });
    expect(
      parseArgs(['compare', 'tubes', '--serial', 'emulator-5554', '--option', 'layout=date', '--ambient']),
    ).toEqual({ name: 'compare', face: 'tubes', serial: 'emulator-5554', options: { layout: 'date' }, ambient: true });
  });

  it.each([
    [[], /Usage/],
    [['bake', 'tubes'], /Usage/],
    [['build'], /Usage/],
    [['build', 'tubes', '--serial', 'x'], /Unknown argument --serial/],
    [['install', 'tubes', '--serial'], /--serial needs a value/],
    [['compare', 'tubes', '--option', 'layout'], /--option takes/],
  ])('rejects %j', (argv, message) => {
    expect(() => parseArgs(argv)).toThrow(message);
  });
});
