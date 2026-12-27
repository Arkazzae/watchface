// The site's HTML, written at build time.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FaceDocument } from '@watchface/core';
import { ROOT } from '../../../packages/cli/src/paths.ts';
import { familyName } from '../lib/catalog.ts';
import { formatSize } from '../lib/format.ts';
import { designs, type Family, type Group, galleryFaces, type Listed, reactsToTap } from '../lib/gallery.ts';
import { escapeHtml as esc, type Guide } from '../lib/guide.ts';
import { BASE, PICTURE, pictureUrl, SITE_URL } from '../lib/site.ts';
import { type Prototype, upcomingVersion } from '../lib/upcoming.ts';
import { REPO } from './release.ts';

export interface Assets {
  css: string;
  font: string;
  gallery: string;
  guide: string;
}

export interface Featured {
  doc: FaceDocument;
  /** URL of its FaceData. */
  data: string;
}

export interface Site {
  groups: Group[];
  live?: ReadonlyMap<string, string>;
  upcoming?: readonly Prototype[];
  /** Live dials on the first screen, the largest first. */
  featured: Featured[];
  /** Face name to its line in the changelog. */
  descriptions: ReadonlyMap<string, string>;
  guide: Guide;
  /** Size of watchface.apk, when it is known. */
  appSize?: number;
  assets: Assets;
}

const GITHUB = `https://github.com/${REPO}`;
const abs = (path: string) => new URL(path.replace(BASE, ''), SITE_URL).href;

const logo = readFileSync(join(ROOT, 'brand/logo.svg'), 'utf8')
  .replaceAll('#202323', 'currentColor')
  .replace(/<title>.*?<\/title>/, '')
  .replace('<svg ', '<svg class="logo" aria-hidden="true" focusable="false" ')
  .trim();

interface PageOptions {
  path: string;
  title: string;
  description: string;
  main: string;
  /** After the footer. */
  end?: string;
  scripts?: string[];
}

function layout({ assets }: Pick<Site, 'assets'>, p: PageOptions): string {
  const install = p.path === `${BASE}get/` ? ' aria-current="page"' : '';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(p.title)}</title>
    <meta name="description" content="${esc(p.description)}">
    <link rel="canonical" href="${abs(p.path)}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="watchface">
    <meta property="og:title" content="${esc(p.title)}">
    <meta property="og:description" content="${esc(p.description)}">
    <meta property="og:url" content="${abs(p.path)}">
    <meta property="og:image" content="${SITE_URL}brand/social.png">
    <meta property="og:image:alt" content="watchface. Free watch faces for Wear OS.">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="theme-color" content="#ffffff">
    <link rel="icon" href="${BASE}brand/icon-small.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="${BASE}brand/icon-512.png">
    <link rel="preload" href="${assets.font}" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="${assets.css}">
    <noscript><style>.switch, .swatches, .live-note { display: none !important; }</style></noscript>
${(p.scripts ?? []).map((s) => `    <script type="module" src="${s}"></script>\n`).join('')}  </head>
  <body>
    <a class="skip" href="#main">Skip to content</a>
    <header class="top">
      <a class="brand" href="${BASE}" aria-label="watchface, home">${logo}</a>
      <nav aria-label="Site"><a href="${BASE}get/"${install}>Install</a><a href="${GITHUB}">Source</a></nav>
    </header>

    <main id="main">
${p.main}
    </main>

    <footer>
      <p>Free to use, change and share, <a href="${GITHUB}/blob/main/LICENSE">not to sell</a>.</p>
      <nav aria-label="More"><a href="${GITHUB}/blob/main/CHANGELOG.md">What is new</a><a href="${GITHUB}/releases">Releases</a></nav>
    </footer>
${p.end ?? ''}  </body>
</html>
`;
}

const picture = (id: string, attrs: string) =>
  `<img src="${pictureUrl(id)}" width="${PICTURE}" height="${PICTURE}" ${attrs}>`;

function liveDials(featured: readonly Featured[]): string {
  const dials = featured.map(({ doc, data }) => {
    const name = esc(familyName(doc));
    const attrs = `class="live-dial" data-live="${data}"`;
    return reactsToTap(doc)
      ? `<button type="button" ${attrs} aria-label="${name}, a live dial. Tap for a reaction.">${picture(doc.id, 'alt=""')}</button>`
      : `<div ${attrs} role="img" aria-label="${name}, a live dial">${picture(doc.id, 'alt=""')}</div>`;
  });
  const names = featured.filter(({ doc }) => reactsToTap(doc)).map(({ doc }) => esc(familyName(doc)));
  const tap =
    names.length === featured.length ? ['', 'this one', 'these two', 'these three'][names.length] : names.join(' or ');
  return `<div class="trio">
          ${dials.join('\n          ')}
          <p class="live-note">All faces show your time.${tap ? ` <span>Tap ${tap}.</span>` : ''}</p>
        </div>`;
}

function wallItem(id: string, title: string, variants: Family['variants'] = []): string {
  const name = esc(title);
  const swatches = variants.map(({ doc: v }, i) => {
    const color = esc(v.variant?.color.en ?? '');
    return `<label title="${color}"><input type="radio" name="color-${id}" value="${v.id}" aria-label="${color}" autocomplete="off"${i ? '' : ' checked'}><span style="background:${v.variant?.swatch}"></span></label>`;
  });
  return `
            <li class="item" data-family="${id}">
              <a class="dial" href="#${id}" aria-label="${name}, details">${picture(id, `alt="${name} watch face" loading="lazy" decoding="async"`)}</a>
              <h3>${name}</h3>${
                variants.length > 1
                  ? `
              <div class="swatches" role="radiogroup" aria-label="${name} color">${swatches.join('')}</div>`
                  : ''
              }
            </li>`;
}

const wallGroup = (g: Group) => `
        <section class="group" id="${g.id}" aria-labelledby="${g.id}-name">
          <header><h2 id="${g.id}-name">${g.name}</h2><p>${designs(g.families.length)}</p></header>
          <ul class="items">${g.families.map(({ doc, variants }) => wallItem(doc.id, familyName(doc), variants)).join('')}
          </ul>
        </section>`;

export function homePage(site: Site): string {
  const { groups, assets } = site;
  const previews = site.upcoming ?? [];
  const faces = [
    ...previews.map(({ id, name, about }) => ({ id, family: id, name, about, upcoming: upcomingVersion })),
    ...galleryFaces(groups, site.descriptions).map((face) => ({ ...face, live: site.live?.get(face.id) })),
  ];
  const upcoming = previews.length
    ? `
        <section class="group" id="upcoming" aria-labelledby="upcoming-name">
          <header><h2 id="upcoming-name">Upcoming in ${upcomingVersion}</h2><p>${designs(previews.length)} in preview</p></header>
          <ul class="items">${previews.map(({ id, name }) => wallItem(id, name)).join('')}
          </ul>
        </section>`
    : '';
  const n = groups.reduce((sum, g) => sum + g.families.length, 0);
  const html = layout(site, {
    path: BASE,
    title: 'watchface: free watch faces for Wear OS',
    description: `${n} free watch ${n === 1 ? 'face' : 'faces'} for Wear OS. No account, no ads. Compare colors and always-on views, then put a face on from the app on your watch.`,
    scripts: [assets.gallery],
    main: `      <section class="intro">
        <div class="words">
          <h1>Free watch faces for Wear OS</h1>
          <p>${designs(n)}, no account, no ads. Pick one here, then put it on from the app on your watch.</p>
          <a class="get" href="${BASE}get/">Get the app</a>
          <p class="needs">For Wear OS 6 or newer. You need a computer once, to install the app.</p>
        </div>
        ${liveDials(site.featured)}
      </section>

      <div class="wall" id="faces">
        <div class="bar">
          <nav aria-label="Categories">${upcoming ? '<a href="#upcoming">Upcoming</a>' : ''}
            ${groups.map((g) => `<a href="#${g.id}">${g.name}</a>`).join('\n            ')}
          </nav>
          <button class="switch" type="button" role="switch" aria-checked="false">Always-on<span></span></button>
        </div>
${upcoming}${groups.map(wallGroup).join('')}
      </div>`,
    end: `
    <dialog aria-labelledby="face-name">
      <div class="details" tabindex="-1" autofocus>
        <div class="steps">
          <button type="button" data-step="-1">Previous</button>
          <button type="button" data-step="1">Next</button>
          <button type="button" data-close>Close</button>
        </div>
        <div class="day"></div>
        <div class="title">
          <h2 id="face-name" aria-live="polite"></h2>
          <div class="colors"><p></p><div class="swatches" role="group" aria-label="Color"></div></div>
        </div>
        <div class="night"></div>
        <p class="caption">Always-on view</p>
        <div class="about">
          <p data-about></p>
          <div class="controls" hidden></div>
          <p data-how></p>
          <p data-file></p>
        </div>
      </div>
    </dialog>

    <script type="application/json" id="face-data">${JSON.stringify(faces).replaceAll('<', '\\u003c')}</script>
`,
  });
  // An address such as #koi opens a face, so no other element may answer to it.
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const f of faces) if (ids.has(f.id)) throw new Error(`the id of the face ${f.id} is taken by the page`);
  return html;
}

export function guidePage(site: Site): string {
  const { guide, appSize, assets } = site;
  const split = guide.html.indexOf('<h2');
  return layout(site, {
    path: `${BASE}get/`,
    title: 'Put watchface on your watch',
    description:
      'How to install the watchface app on a watch with Wear OS 6 or newer, with a computer, once. Then you choose faces on the watch.',
    scripts: [assets.guide],
    main: `      <article class="guide" data-guide>
        <header>
          <h1>${esc(guide.title)}</h1>
          ${guide.html.slice(0, split)}
          <p class="download"><a class="get" href="${GITHUB}/releases/latest/download/watchface.apk">Download watchface.apk</a>${appSize ? ` <span>${formatSize(appSize)}</span>` : ''}</p>
        </header>
        <nav class="toc" aria-label="Steps"><ol>${guide.sections.map((s) => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ol></nav>
        <div class="steps-text">
${guide.html.slice(split)}
        </div>
      </article>`,
  });
}

export function notFoundPage(site: Site): string {
  const [first] = site.featured;
  return layout(site, {
    path: `${BASE}404.html`,
    title: 'Not here | watchface',
    description: 'This page does not exist.',
    main: `      <section class="missing">
        <div>
          <h1>Nothing here</h1>
          <p>This address leads nowhere. <a href="${BASE}">All faces</a> are on the first page.</p>
        </div>
        ${first ? picture(first.doc.id, 'alt=""') : ''}
      </section>`,
  });
}

/** Each face had a page of its own once. Its address leads to the face's details on the home page. */
export function redirectPage(hash: string, title: string, description: string, image: string): string {
  const to = `${BASE}#${hash}`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>${esc(title)}</title>
    <meta http-equiv="refresh" content="0; url=${to}">
    <meta name="description" content="${esc(description)}">
    <link rel="canonical" href="${abs(to)}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:image" content="${abs(image)}">
  </head>
  <body><a href="${to}">${esc(title)}</a></body>
</html>
`;
}

/** Path to HTML for every old address. */
export function redirects(faces: readonly Listed[], descriptions: Site['descriptions']): Map<string, string> {
  const pages = new Map([
    [
      'faces/index.html',
      redirectPage('faces', 'All watchface faces', 'Free watch faces for Wear OS.', `${BASE}brand/social.png`),
    ],
  ]);
  for (const { doc } of faces) {
    const about = descriptions.get(doc.name.en) ?? descriptions.get(familyName(doc)) ?? 'Free watch face for Wear OS.';
    pages.set(
      `faces/${doc.id}/index.html`,
      redirectPage(doc.id, `${doc.name.en}, a free Wear OS watch face`, about, pictureUrl(doc.id)),
    );
  }
  return pages;
}
