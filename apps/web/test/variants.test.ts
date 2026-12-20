import type { FaceDocument } from '@watchface/core';
import { describe, expect, it } from 'vitest';
import { animatedForeground, CATALOG_URL, familyName, groupFaces } from '../lib/catalog.ts';
import { BASE, SITE_URL, type SiteData } from '../lib/site.ts';
import { colorCycle } from '../lib/watch.ts';
import { facePage, homePage, type PageFace, type Site } from '../scripts/pages.ts';

function color(id: string, name: string, order: number, swatch: string): PageFace {
  return {
    doc: {
      id,
      version: 1,
      name: { en: `Prąd · ${name}` },
      variant: { family: 'prad', color: { en: name }, order, swatch },
      category: 'classic',
      wff: 4,
      size: 480,
      preview: '2026-09-25T10:08:23',
      animation: { art: 'poster', file: 'liquid.webp', frames: 180, size: 352 },
      active: [
        { type: 'image', art: 'poster' },
        { type: 'image', art: 'dots' },
      ],
      ambient: [{ type: 'image', art: 'dim' }],
    },
    data: `${id}.json`,
    description: 'A moving background.',
    stills: { full: { active: `${id}.webp` }, small: { active: `${id}-small.webp`, ambient: `${id}-dim.webp` } },
    og: `${BASE}f/${id}/og.webp`,
    apk: { path: `${id}/Published${name}-5.apk`, size: 83230 },
  };
}

const azure = color('prad', 'Azure', 0, '#38DBE0');
const iris = color('pradirys', 'Iris', 1, '#FF6D9E');
const lime = color('pradlimonka', 'Lime', 2, '#AAFF00');
const plain: PageFace = {
  ...azure,
  doc: { ...azure.doc, id: 'plain', name: { en: 'Plain · Text' }, variant: undefined, animation: undefined },
  apk: { path: 'plain/PlainText-1.apk' },
};

function site(...faces: PageFace[]): Site {
  return {
    faces: groupFaces(faces),
    assets: { css: [], font: '', js: '', watch: '' },
    guide: { html: '', title: '', sections: [] },
    sizes: new Map(),
  };
}

function embedded(html: string): SiteData {
  const json = html.match(/<script id="site-data" type="application\/json">(.*?)<\/script>/)?.[1];
  return JSON.parse(json ?? '{}') as SiteData;
}

describe('published colors', () => {
  it('keeps the Polish package name with its color and omits a duplicate subtitle', () => {
    const translated = color('prad', 'Azure', 0, '#38DBE0');
    translated.doc.name.pl = 'Prąd · Lazur';
    const family = site(translated, iris);
    const html = facePage(family, 0, translated);
    expect(html).toContain('lang="pl" data-name-pl>Prąd · Lazur</p>');
    expect(embedded(html).faces.map((f) => f.namePl)).toEqual(['Prąd · Lazur', undefined]);
    expect(facePage(family, 0, iris)).toContain('data-name-pl hidden');
    translated.doc.name.pl = translated.doc.name.en;
    expect(facePage(family, 0, translated)).toContain('data-name-pl hidden');
  });

  it('uses the first available color in browse and the catalog, even without the default package', () => {
    const partial = site(lime, plain, iris);
    expect(partial.faces.map((f) => f.doc.id)).toEqual(['pradirys', 'plain']);
    const home = homePage(partial);
    expect(embedded(home).faces.map((f) => f.name)).toEqual(['Prąd', 'Plain · Text']);
    expect(home.match(/class="app-page"/g)).toHaveLength(2);
    expect(home.match(/class="disc"/g)).toHaveLength(2);
    expect(home).toContain(`href="${BASE}faces/pradirys/"`);
    expect(embedded(home).faces[0]?.colors?.map((c) => c.id)).toEqual(['pradirys', 'pradlimonka']);
    expect(home).not.toContain('src="pradlimonka-small.webp"');
    expect(home).not.toContain('liquid.webp');
  });

  it('cycles the single demo page through exact colors without opening a second carousel', () => {
    const home = homePage(site(iris, plain, lime, azure));
    const [current, fixed] = embedded(home).faces;
    if (!current || !fixed) throw new Error('missing demo faces');
    expect(home.match(/data-app-color/g)).toHaveLength(1);
    expect(home.match(/class="app-page"/g)).toHaveLength(2);
    expect(colorCycle(fixed)).toBeUndefined();
    expect(colorCycle(current)?.current.id).toBe('prad');
    expect(colorCycle(current, 'missing')?.current.id).toBe('prad');
    expect(colorCycle(current, 'prad')?.next).toEqual({
      id: 'pradirys',
      data: iris.data,
      name: iris.doc.name.en,
      href: `${BASE}faces/pradirys/`,
      color: 'Iris',
      swatch: '#FF6D9E',
    });
    expect(colorCycle(current, 'pradirys')?.next.id).toBe('pradlimonka');
    expect(colorCycle(current, 'pradlimonka')?.next.id).toBe('prad');
    expect(colorCycle({ ...current, colors: current.colors?.slice(1, 2) })).toBeUndefined();
  });

  it('keeps links, stills, AOD and the live APK tied to the exact color without JavaScript', () => {
    const html = facePage(site(lime, iris, azure, plain), 0, iris);
    expect(embedded(html).faces.map((f) => f.id)).toEqual(['prad', 'pradirys', 'pradlimonka']);
    expect(embedded(html).faces[1]?.apk).toEqual(iris.apk);
    expect(html).toContain(`rel="canonical" href="${SITE_URL}faces/pradirys/"`);
    expect(html).toContain(`href="${BASE}faces/prad/" data-variant="prad"`);
    expect(html).toContain('data-variant="pradirys" aria-current="page"');
    expect(html).toContain('background-color:#FF6D9E');
    expect(html).toContain('src="pradirys.webp"');
    expect(html).toContain('src="pradirys-dim.webp"');
    expect(html).toContain(`href="${CATALOG_URL}pradirys/PublishedIris-5.apk"`);
    expect(html).toContain(`href="${BASE}faces/plain/" rel="next"`);
  });

  it('does not offer missing colors or rename a standalone face', () => {
    expect(familyName(plain.doc)).toBe('Plain · Text');
    const single = facePage(site(iris), 0, iris);
    expect(single).toContain('<h1>Prąd · Iris</h1>');
    expect(single).not.toContain('data-variant');
    expect(single).not.toContain('rel="next"');
    expect(facePage(site(plain), 0, plain)).not.toContain('data-variant');
  });
});

describe('animated foreground', () => {
  it('lets a color react to taps without requiring a sample scene or a replay button', () => {
    const reactive: PageFace = {
      ...iris,
      doc: { ...iris.doc, active: [...iris.doc.active, { type: 'sequence', art: 'splash', play: 'tap', fps: 12 }] },
    };
    const family = site(azure, reactive);
    for (const color of [azure, reactive]) {
      const html = facePage(family, 0, color);
      expect(html).toContain('data-tap aria-label=');
      expect(html).toContain('data-tap-hint');
      expect(html).not.toContain('data-scene');
      expect(html).not.toContain('data-replay');
    }
    expect(facePage(site(plain), 0, plain)).not.toContain('data-tap');
  });

  it('draws the clock over the WebP while preserving the original static fallback and ambient layers', () => {
    const foreground = animatedForeground(azure.doc, false);
    expect(foreground?.active).toEqual([{ type: 'image', art: 'dots' }]);
    expect(azure.doc.active[0]).toEqual({ type: 'image', art: 'poster' });
    expect(foreground?.ambient).toEqual(azure.doc.ambient);
    expect(animatedForeground(azure.doc, true)).toBeUndefined();
    expect(animatedForeground(plain.doc, false)).toBeUndefined();
  });

  it('keeps static art if the first active layer does not match', () => {
    const wrong: FaceDocument = { ...azure.doc, active: [{ type: 'image', art: 'clock' }, ...azure.doc.active] };
    expect(animatedForeground(wrong, false)).toBeUndefined();
  });
});
