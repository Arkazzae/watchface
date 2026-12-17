// The watch app's icon set, read from its vector drawables, as inline SVG for the site.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../../packages/cli/src/paths.ts';

const DRAWABLE = join(ROOT, 'apps/watch/app/src/main/res/drawable');

/** Paths named "mark" keep the brand's orange dot; the rest take the text colour. */
export function icon(name: string, className = 'icon'): string {
  const xml = readFileSync(join(DRAWABLE, `ic_${name}.xml`), 'utf8');
  const view = /viewportWidth="([\d.]+)"[\s\S]*?viewportHeight="([\d.]+)"/.exec(xml);
  if (!view) throw new Error(`ic_${name}.xml has no viewport`);
  const paths = [...xml.matchAll(/<path([\s\S]*?)\/>/g)].map(([, attrs = '']) => {
    const d = /pathData="([^"]+)"/.exec(attrs)?.[1];
    const mark = /android:name="mark"/.test(attrs);
    return `<path d="${d}"${mark ? ' class="mark"' : ''}/>`;
  });
  return `<svg class="${className}" viewBox="0 0 ${view[1]} ${view[2]}" aria-hidden="true" focusable="false">${paths.join('')}</svg>`;
}

/** The logo, without its title, for use inside a labelled link. */
export function logo(): string {
  return readFileSync(join(ROOT, 'brand/logo.svg'), 'utf8')
    .replace(/<title>.*?<\/title>/, '')
    .replace('<svg ', '<svg class="logo" aria-hidden="true" focusable="false" ');
}
