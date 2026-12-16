import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateFace } from '../src/document.ts';

const tubes = () => JSON.parse(readFileSync(new URL('../../../faces/tubes/face.json', import.meta.url), 'utf8'));
const errors = (face: unknown) => {
  const result = validateFace(face);
  return result.ok ? [] : result.errors;
};

describe('validateFace', () => {
  it('accepts Tubes', () => {
    expect(errors(tubes())).toEqual([]);
  });

  it('rejects something that is not an object', () => {
    expect(errors([])).toEqual(['face: expected an object, got []']);
  });

  it('names the path of each problem', () => {
    const face = tubes();
    face.id = 'Tubes!';
    face.wff = 3;
    face.name = { de: 'Röhren' };
    face.preview = '20:33';
    face.options[0].default = 'nope';
    face.active[1].slots[0][0] = 'ss_1';
    face.active[3].cases.body[1].values[1] = '[HEART_RATE] > 0 ? [HEART_RATE]';
    face.active[3].cases.date[1].color = 'orange';
    face.ambient.push({ type: 'sticker' });
    expect(errors(face)).toEqual([
      'id: "Tubes!" is not a lowercase id (letters, digits, underscores)',
      'name.en: an English text is required',
      'wff: only Watch Face Format 4 is supported, got 3',
      'preview: "20:33" is not a local time like 2033-03-21T20:33:38',
      'options[0].default: "nope" is not one of the choices',
      'active[1].slots[0]: unknown digit "ss_1", expected one of hh_10, hh_1, mm_10, mm_1',
      'active[3].cases.date[1].color: "orange" is not a color like #rrggbb or #aarrggbb',
      'active[3].cases.body[1].values[1]: expression "[HEART_RATE] > 0 ? [HEART_RATE]": expected ":", found end of input at column 32',
      'ambient[2].type: unknown layer type "sticker", expected image, digits, hand, text or choice',
    ]);
  });

  it('checks option references, data sources and template placeholders', () => {
    const face = tubes();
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
});
