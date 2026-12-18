import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { buildTable, TABLE_FILE, tableJson } from './wff-schema.ts';

it('the committed schema table matches third_party/wff-xsd (run `pnpm schema` if not)', () => {
  expect(readFileSync(TABLE_FILE, 'utf8')).toBe(tableJson(buildTable()));
});

it('allows the substitutes of an abstract element, not the element itself', () => {
  const table = buildTable();
  const part = table.elements.find((e) => e.name === 'PartAnimatedImage');
  expect(Object.keys(part?.children ?? {})).toEqual(expect.arrayContaining(['SequenceImages', 'AnimatedImages']));
  expect(part?.children).not.toHaveProperty('AnimatableImageElement');
  expect(part?.required).toEqual([['AnimationController'], ['AnimatedImage', 'AnimatedImages', 'SequenceImages']]);
});
