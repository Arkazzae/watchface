import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { buildTable, TABLE_FILE, tableJson } from './wff-schema.ts';

it('the committed schema table matches third_party/wff-xsd (run `pnpm schema` if not)', () => {
  expect(readFileSync(TABLE_FILE, 'utf8')).toBe(tableJson(buildTable()));
});
