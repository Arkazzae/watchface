import { describe, expect, it } from 'vitest';
import { validateFace } from '../src/document.ts';
import { sampleFace } from './sample-face.ts';

// biome-ignore lint/suspicious/noExplicitAny: the tests break the face on purpose.
const sample = (): any => sampleFace();
const errors = (face: unknown) => {
  const result = validateFace(face);
  return result.ok ? [] : result.errors;
};

describe('validateFace', () => {
  it('checks short-text slots and their bounds', () => {
    const face = sample();
    const slot = { slotId: 1, name: { en: 'Pace' }, box: [50, 20, 120, 35], color: '#ffac22' };
    face.complications = [slot];
    expect(errors(face)).toEqual([]);
    face.complications.push({ ...slot, box: [0, 0, face.size + 1, 42] });
    expect(errors(face)).toEqual([
      'complications[1].slotId: duplicate slot id',
      'complications[1].box: expected a nonempty rectangle in whole pixels inside the face',
    ]);
    face.complications = Array.from({ length: 9 }, (_, slotId) => ({ ...slot, slotId }));
    expect(errors(face)).toEqual(['complications: at most 8 slots are supported']);
  });

  it('accepts a valid face', () => {
    expect(errors(sample())).toEqual([]);
  });

  it('rejects something that is not an object', () => {
    expect(errors([])).toEqual(['face: expected an object, got []']);
  });

  it('names the path of each problem', () => {
    const face = sample();
    face.id = 'Sample!';
    face.wff = 3;
    face.name = { de: 'Probe' };
    face.category = 'puzzle';
    face.preview = '20:33';
    face.options[0].default = 'nope';
    face.active[1].slots[0][0] = 'ss_1';
    face.active[3].cases.body[1].values[1] = '[HEART_RATE] > 0 ? [HEART_RATE]';
    face.active[3].cases.date[1].color = 'orange';
    face.ambient.push({ type: 'sticker' });
    expect(errors(face)).toEqual([
      'id: "Sample!" is not a lowercase id (letters, digits, underscores)',
      'name.en: an English text is required',
      'category: "puzzle" is not one of gaming, sci-fi, fantasy, useful, sport, classic',
      'wff: only Watch Face Format 4 is supported, got 3',
      'preview: "20:33" is not a local time like 2033-03-21T20:33:38',
      'options[0].default: "nope" is not one of the choices',
      'active[1].slots[0]: unknown digit "ss_1", expected one of hh_10, hh_1, mm_10, mm_1',
      'active[3].cases.date[1].color: "orange" is not a color like #rrggbb or #aarrggbb',
      'active[3].cases.body[1].values[1]: expression "[HEART_RATE] > 0 ? [HEART_RATE]": expected ":", found end of input at column 32',
      'ambient[2].type: unknown layer type "sticker", expected image, digits, hand, text, arc, rect, choice, when or sequence',
    ]);
  });

  it('checks option references, data sources and template placeholders', () => {
    const face = sample();
    face.active[3].option = 'style';
    face.ambient.push(
      {
        type: 'text',
        box: [0, 0, 10, 10],
        size: 12,
        color: '#fff000',
        font: 'f',
        template: '%s %s',
        values: ['[PULSE]'],
      },
      { type: 'choice', option: 'layout', cases: { tiny: [] } },
      { type: 'hand', art: 'x', pivot: [0, 0], angle: '[WEATHER.HOURS.2.TEMPERATURE] + [CONFIGURATION.tint]' },
    );
    expect(errors(face)).toEqual([
      'active[3].option: no option with id "style"',
      'ambient[2].values[0]: unknown data source [PULSE] in "[PULSE]"',
      'ambient[2].values: the template has 2 placeholders, but 1 values are given',
      'ambient[3].cases.tiny: option "layout" has no choice "tiny"',
    ]);
  });

  it('checks arcs, rectangles, moving images and bitmap text', () => {
    const face = sample();
    face.active.push(
      { type: 'arc', center: [240, 240], radius: -4, thickness: 3, color: '#fc7b3b', start: '0', end: '[PULSE]' },
      { type: 'rect', box: [10, 10, 0, 4], color: '#ffffff', width: '[BATTERY_PERCENT] *' },
      { type: 'image', art: 'moon', shift: ['sin(rad([SECOND] * 6))'] },
      {
        type: 'text',
        box: [0, 0.5, 10, 10],
        size: 12,
        color: '#ffffff',
        font: 'segments',
        bitmap: true,
        template: '%s',
        values: ['[YEAR]'],
      },
    );
    expect(errors(face)).toEqual([
      'active[4].radius: must be at least 0, got -4',
      'active[4].end: unknown data source [PULSE] in "[PULSE]"',
      'active[5].box: width and height must be above 0',
      'active[5].width: expression "[BATTERY_PERCENT] *": unexpected end of input at column 20',
      'active[6].shift: expected [x, y] expressions, got ["sin(rad([SECOND] * 6))"]',
      'active[7].box: expected whole pixels, got [0,0.5,10,10]',
      'active[7].color: a bitmap font has its own colors, leave color out',
    ]);
  });

  it('accepts a moving image and keeps per-second data out of the always-on view', () => {
    const face = sample();
    face.active.push({ type: 'image', art: 'moon', shift: ['cos(rad([SECOND] * 6)) * 9', '0'] });
    face.ambient.push({ type: 'hand', art: 'x', pivot: [240, 240], angle: '[MINUTE] * 6 + [SECOND] * 0.1' });
    expect(errors(face)).toEqual([
      'ambient[2].angle: [SECOND] changes every second, which the always-on view does not show',
    ]);
  });

  it('accepts data-chosen layers and sequences', () => {
    const face = sample();
    face.active.push({
      type: 'when',
      cases: [
        {
          if: '[HOUR_0_23] >= 23 || [HOUR_0_23] < 6',
          layers: [{ type: 'sequence', art: 'sleep', fps: 8, loops: 'forever', pause: 2 }],
        },
        { if: '[STEP_COUNT] >= [STEP_GOAL]', layers: [{ type: 'choice', option: 'layout', cases: { seconds: [] } }] },
      ],
      else: [
        {
          type: 'sequence',
          art: 'idle',
          fps: 12,
          play: ['visible', 'tap'],
          delay: 0.5,
          loops: 2,
          before: 'hide',
          after: 'still',
          still: 0,
        },
      ],
    });
    face.active.push({ type: 'image', art: 'drum', frame: '[SECOND]' });
    face.ambient.push({ type: 'when', cases: [{ if: '[BATTERY_PERCENT] < 15', layers: [] }] });
    expect(errors(face)).toEqual([]);
  });

  it('checks when and sequence layers, and keeps sequences out of the always-on view', () => {
    const face = sample();
    face.active.push(
      { type: 'when', cases: [] },
      { type: 'when', cases: [{ if: '[PULSE] > 1', layers: [{ type: 'sticker' }] }], else: {} },
      {
        type: 'sequence',
        art: 'run',
        fps: 61,
        play: ['visible', 'visible'],
        delay: -1,
        loops: 0,
        pause: 1,
        before: 'last',
        after: 'thumbnail',
        still: 1.5,
      },
      { type: 'sequence', art: 'run', fps: 12.5, play: 'wrist' },
    );
    face.ambient.push(
      { type: 'sequence', art: 'run', fps: 12 },
      { type: 'when', cases: [{ if: '[SECOND] < 30', layers: [] }] },
    );
    expect(errors(face)).toEqual([
      'active[4].cases: needs at least one case',
      'active[5].cases[0].if: unknown data source [PULSE] in "[PULSE] > 1"',
      'active[5].cases[0].layers[0].type: unknown layer type "sticker", expected image, digits, hand, text, arc, rect, choice, when or sequence',
      'active[5].else: expected an array, got {}',
      'active[6].fps: must be at most 60, got 61',
      'active[6].play: expected visible or tap, or a list of both, got ["visible","visible"]',
      'active[6].delay: must be at least 0, got -1',
      'active[6].loops: must be at least 1, got 0',
      'active[6].pause: only a sequence with loops "forever" pauses',
      'active[6].before: "last" is not one of still, first, hide',
      'active[6].after: "thumbnail" is not one of last, still, first, hide',
      'active[6].still: expected a whole number, got 1.5',
      'active[7].fps: expected a whole number, got 12.5',
      'active[7].play: expected visible or tap, or a list of both, got "wrist"',
      'ambient[2]: the always-on view does not play sequences, show a still image instead',
      'ambient[3].cases[0].if: [SECOND] changes every second, which the always-on view does not show',
    ]);
  });
});
