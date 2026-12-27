import type { FaceDocument } from '@watchface/core';
import { describe, expect, it } from 'vitest';
import { animatedForeground, CATALOG_URL, familyName } from '../lib/catalog.ts';
import { categoryGroups, designs, galleryFaces, type Listed, pickFeatured, reactsToTap } from '../lib/gallery.ts';
import { BASE, type GalleryFace, SITE_URL } from '../lib/site.ts';
import { prototypes } from '../lib/upcoming.ts';
import { homePage, notFoundPage, redirects, type Site } from '../scripts/pages.ts';

function color(id: string, name: string, order: number, swatch: string): Listed & { doc: FaceDocument } {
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
    file: `${id}/Published${name}-5.apk`,
    size: 83230,
  };
}

const azure = color('prad', 'Azure', 0, '#38DBE0');
const iris = color('pradirys', 'Iris', 1, '#FF6D9E');
const lime = color('pradlimonka', 'Lime', 2, '#AAFF00');
const plain = {
  doc: { ...azure.doc, id: 'plain', name: { en: 'Plain · Text' }, category: 'sport', variant: undefined },
  file: 'plain/PlainText-1.apk',
} satisfies Listed;
const reactive: FaceDocument = {
  ...iris.doc,
  id: 'reactive',
  active: [...iris.doc.active, { type: 'sequence', art: 'splash', play: 'tap', fps: 12 }],
};

const descriptions = new Map([
  ['Prąd', 'A moving background.'],
  ['Prąd · Lime', 'A lime one.'],
]);

function site(faces: Listed[], featured: FaceDocument[] = [azure.doc]): Site {
  return {
    groups: categoryGroups(faces),
    featured: featured.map((doc) => ({ doc, data: `${doc.id}.json` })),
    descriptions,
    assets: { css: '', font: '', gallery: '', guide: '' },
    guide: { html: '', title: '', sections: [] },
  };
}

function embedded(html: string): GalleryFace[] {
  const json = /<script type="application\/json" id="face-data">(.*?)<\/script>/.exec(html)?.[1];
  return JSON.parse(json ?? '') as GalleryFace[];
}

describe('groups and counts', () => {
  it('puts designs, not colors, under the categories that have any, in the order of the wall', () => {
    const groups = categoryGroups([lime, plain, azure, iris]);
    expect(groups.map((g) => [g.id, g.families.length])).toEqual([
      ['sport', 1],
      ['classic', 1],
    ]);
    expect(groups[1]?.families[0]?.variants.map((v) => v.doc.id)).toEqual(['prad', 'pradirys', 'pradlimonka']);
  });

  it('writes the numbers from the data', () => {
    expect([designs(1), designs(10)]).toEqual(['1 design', '10 designs']);
    const html = homePage(site([azure, iris, lime, plain]));
    expect(html).toContain('<p>2 designs, no account, no ads.');
    expect(html).toContain('content="2 free watch faces for Wear OS.');
    expect(html.match(/<p>1 design<\/p>/g)).toHaveLength(2);
    expect(html.match(/class="item"/g)).toHaveLength(2);
    expect(html).not.toContain('href="#gaming"');
  });
});

describe('face data', () => {
  it('ties each color to its own live APK, size and text', () => {
    const faces = embedded(homePage(site([lime, iris, plain])));
    expect(faces.map((f) => [f.id, f.family, f.name])).toEqual([
      ['plain', 'plain', 'Plain · Text'],
      ['pradirys', 'pradirys', 'Prąd'],
      ['pradlimonka', 'pradirys', 'Prąd'],
    ]);
    expect(faces[1]).toEqual({
      id: 'pradirys',
      family: 'pradirys',
      name: 'Prąd',
      color: 'Iris',
      swatch: '#FF6D9E',
      about: 'A moving background.',
      apk: `${CATALOG_URL}pradirys/PublishedIris-5.apk`,
      size: '83 kB',
    });
    expect(faces[2]?.about).toBe('A lime one.');
    expect(faces[0]?.size).toBeUndefined();
  });

  it('offers colors only for a family with more than one', () => {
    expect(homePage(site([azure, iris]))).toContain('aria-label="Prąd color"');
    expect(homePage(site([azure]))).not.toContain('role="radiogroup"');
    expect(familyName(plain.doc)).toBe('Plain · Text');
  });

  it('refuses a face whose address belongs to a part of the page', () => {
    const taken = { ...plain, doc: { ...plain.doc, id: 'faces' } };
    expect(() => homePage(site([taken]))).toThrow(/faces/);
  });

  it('escapes the data inside the page', () => {
    const [face] = galleryFaces(categoryGroups([azure]), new Map([['Prąd', '</script>']]));
    expect(face?.about).toBe('</script>');
    const html = homePage({ ...site([azure]), descriptions: new Map([['Prąd', '</script>']]) });
    expect(embedded(html)[0]?.about).toBe('</script>');
  });
});

describe('live gallery', () => {
  it('switches live layers with each color, including non-featured families', () => {
    const html = homePage({
      ...site([plain, azure, iris], [plain.doc]),
      live: new Map([
        ['plain', 'plain.json'],
        ['prad', 'azure.json'],
        ['pradirys', 'iris.json'],
      ]),
    });
    expect(embedded(html).map((f) => [f.id, f.live])).toEqual([
      ['plain', 'plain.json'],
      ['prad', 'azure.json'],
      ['pradirys', 'iris.json'],
    ]);
    expect(html).not.toContain('href="#upcoming"');
  });

  it('puts all upcoming designs before the catalog without inflating the count or offering APKs', () => {
    const html = homePage({ ...site([plain]), upcoming: prototypes });
    const faces = embedded(html);
    expect(html).toContain('href="#upcoming"');
    expect(html).toContain('Upcoming in 0.4.0');
    expect(html).toContain('<p>1 design, no account, no ads.');
    expect(faces.map((f) => f.id)).toEqual(['rally', 'graphite', 'fairway', 'dash', 'paper', 'depth', 'plain']);
    for (const f of faces.slice(0, -1)) {
      expect(f.upcoming).toBe('0.4.0');
      expect(f.apk).toBeUndefined();
      expect(html).toContain(`href="#${f.id}"`);
    }
    expect(faces.at(-1)?.apk).toBeTruthy();
  });
});

describe('featured dials', () => {
  const pick = (...ids: string[]) => pickFeatured(ids.map((id) => ({ id }))).map((f) => f.id);

  it('takes the first three of the list that are there', () => {
    expect(pick('buddy', 'kurs', 'lis', 'mainspring', 'koi')).toEqual(['lis', 'koi', 'kurs']);
    expect(pick('azymut', 'buddy', 'kurs', 'mainspring')).toEqual(['kurs', 'mainspring', 'buddy']);
  });

  it('fills up with other faces', () => {
    expect(pick('azymut', 'shelter', 'buddy', 'redline')).toEqual(['buddy', 'azymut', 'shelter']);
    expect(pick('redline')).toEqual(['redline']);
  });

  it('asks for a tap only where a dial reacts', () => {
    expect([reactsToTap(azure.doc), reactsToTap(reactive)]).toEqual([false, true]);
    const faces = [azure];
    const third = { ...reactive, id: 'third' };
    expect(homePage(site(faces, [reactive, third]))).toContain('All faces show your time. <span>Tap these two.</span>');
    expect(homePage(site(faces, [reactive, azure.doc]))).toContain('<span>Tap Prąd.</span>');
    const still = homePage(site(faces));
    expect(still).toContain('All faces show your time.</p>');
    expect(still).toContain('<div class="live-dial"');
  });
});

describe('addresses', () => {
  it('sends the old face pages to the details on the home page', () => {
    const pages = redirects([azure, iris], descriptions);
    expect([...pages.keys()]).toEqual(['faces/index.html', 'faces/prad/index.html', 'faces/pradirys/index.html']);
    const html = pages.get('faces/pradirys/index.html');
    expect(html).toContain(`http-equiv="refresh" content="0; url=${BASE}#pradirys"`);
    expect(html).toContain('<title>Prąd · Iris, a free Wear OS watch face</title>');
    expect(html).toContain('name="description" content="A moving background."');
    expect(html).toContain(`rel="canonical" href="${SITE_URL}#pradirys"`);
    expect(pages.get('faces/index.html')).toContain(`url=${BASE}#faces"`);
    expect(homePage(site([azure]))).toContain('id="faces"');
  });

  it('are absolute on the page for missing ones, which is served at any depth', () => {
    const html = notFoundPage(site([azure]));
    expect(html).toContain(`href="${BASE}get/"`);
    expect(html).toContain(`src="${BASE}img/prad.webp"`);
  });
});

describe('animated foreground', () => {
  it('draws the clock over the WebP while preserving the original static fallback and ambient layers', () => {
    const foreground = animatedForeground(azure.doc, false);
    expect(foreground?.active).toEqual([{ type: 'image', art: 'dots' }]);
    expect(azure.doc.active[0]).toEqual({ type: 'image', art: 'poster' });
    expect(foreground?.ambient).toEqual(azure.doc.ambient);
    expect(animatedForeground(azure.doc, true)).toBeUndefined();
    expect(animatedForeground({ ...azure.doc, animation: undefined }, false)).toBeUndefined();
  });

  it('keeps static art if the first active layer does not match', () => {
    const wrong: FaceDocument = { ...azure.doc, active: [{ type: 'image', art: 'clock' }, ...azure.doc.active] };
    expect(animatedForeground(wrong, false)).toBeUndefined();
  });
});
