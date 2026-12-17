import type { FaceDocument } from '../src/document.ts';

/** A small valid face with digits, a layout option and text panels, for tests to change. */
export function sampleFace(): FaceDocument {
  return structuredClone(SAMPLE);
}

const SAMPLE: FaceDocument = {
  id: 'sample',
  version: 2,
  name: { en: 'Sample', pl: 'Próbka' },
  category: 'classic',
  wff: 4,
  size: 480,
  preview: '2033-03-21T20:33:38',
  options: [
    {
      id: 'layout',
      name: { en: 'Bottom panel', pl: 'Dolny panel' },
      default: 'seconds',
      choices: [
        { id: 'seconds', name: { en: 'Seconds', pl: 'Sekundy' } },
        { id: 'date', name: { en: 'Date and battery', pl: 'Data i bateria' } },
        { id: 'body', name: { en: 'Steps and heart rate', pl: 'Kroki i tętno' } },
      ],
    },
  ],
  active: [
    { type: 'image', art: 'plate' },
    {
      type: 'digits',
      font: 'clock',
      y: 229,
      slots: [
        ['hh_10', 91],
        ['hh_1', 186],
        ['mm_10', 294],
        ['mm_1', 389],
      ],
    },
    { type: 'image', art: 'glass' },
    {
      type: 'choice',
      option: 'layout',
      cases: {
        seconds: [{ type: 'hand', art: 'needle', pivot: [240, 488], angle: '-43 + [SECOND] * 86 / 60' }],
        date: [
          { type: 'image', art: 'panel' },
          {
            type: 'text',
            box: [148, 368, 184, 44],
            size: 26,
            color: '#ffc586',
            font: 'barlow_semi_condensed_bold',
            spacing: 0.04,
            upper: true,
            template: '%s %s   %s%%',
            values: ['[DAY_OF_WEEK_S]', '[DAY]', '[BATTERY_PERCENT]'],
          },
        ],
        body: [
          { type: 'image', art: 'panel' },
          {
            type: 'text',
            box: [148, 368, 184, 44],
            size: 26,
            color: '#ffc586',
            font: 'barlow_semi_condensed_bold',
            spacing: 0.04,
            template: '%s   %s BPM',
            values: ['[STEP_COUNT]', '[HEART_RATE] > 0 ? [HEART_RATE] : "--"'],
          },
        ],
      },
    },
  ],
  ambient: [
    {
      type: 'digits',
      font: 'clock_thin',
      y: 229,
      slots: [
        ['hh_10', 91],
        ['hh_1', 186],
        ['mm_10', 294],
        ['mm_1', 389],
      ],
    },
    { type: 'image', art: 'dots' },
  ],
};
