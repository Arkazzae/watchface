import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inline, ONE_FACE_ID, renderGuide } from '../lib/guide.ts';

const install = readFileSync(join(import.meta.dirname, '../../../docs/INSTALL.md'), 'utf8');

describe('the guide from docs/INSTALL.md', () => {
  const guide = renderGuide(install);

  it('keeps the title, the steps and the requirements first', () => {
    expect(guide.title).toBe('Put watchface on your watch');
    expect(guide.sections[0]?.id).toBe('get-two-files');
    const intro = guide.html.slice(0, guide.html.indexOf('<h2'));
    expect(intro).toContain('Wear OS 6 or newer');
  });

  it('turns the command tables into both systems', () => {
    expect(guide.html).toContain('<code>.\\adb pair 192.168.1.20:37123</code>');
    expect(guide.html).toContain('<code>./adb install -r watchface.apk</code>');
    expect(guide.html.match(/class="commands"/g)?.length).toBe(2);
  });

  it('gives the item about one face an address', () => {
    expect(guide.html).toContain(`<li id="${ONE_FACE_ID}">`);
  });

  it('fails when the commands are gone', () => {
    expect(() => renderGuide(install.replace(/\| Windows \| macOS and Linux \|/g, '| A | B |'))).toThrow(/Windows/);
  });
});

describe('inline Markdown', () => {
  it('escapes text and leaves code alone', () => {
    expect(inline('**Settings > About**')).toBe('<strong>Settings &gt; About</strong>');
    expect(inline('`a **b**` and [x](https://e.org)')).toBe('<code>a **b**</code> and <a href="https://e.org">x</a>');
    expect(inline('[r](CONTRIBUTING.md)', 'https://g/')).toBe('<a href="https://g/CONTRIBUTING.md">r</a>');
  });
});
