// The site's HTML, written at build time. Every page reads and works without JavaScript.

import { type FaceDocument, triggers } from '@watchface/core';
import {
  allViews,
  CATALOG_URL,
  CATEGORY_NAMES,
  count,
  defaultOptions,
  familyName,
  readingsIn,
  sampleNote,
  showFilter,
  viewKey,
  visibleLayers,
} from '../lib/catalog.ts';
import { formatSize } from '../lib/format.ts';
import { escapeHtml as esc, type Guide, ONE_FACE_ID } from '../lib/guide.ts';
import { samples } from '../lib/playback.ts';
import { BASE, SITE_URL, type SiteData } from '../lib/site.ts';
import { APP, arcPath } from '../lib/watch.ts';
import { icon, logo } from './icons.ts';
import { REPO } from './release.ts';

export interface PageFace {
  doc: FaceDocument;
  data: string;
  description: string;
  /** View key to still picture URL: full size for the default view, small for every view. */
  stills: { full: Record<string, string>; small: Record<string, string> };
  og: string;
  /** The face's APK, relative to CATALOG_URL, and its size when the live catalog gives it. */
  apk: { path: string; size?: number };
}

export interface Assets {
  css: string[];
  js: string;
  font: string;
  /** The drawn watch. */
  watch: string;
}

export interface Site {
  faces: (PageFace & { variants: PageFace[] })[];
  sizes: Map<string, number>;
  assets: Assets;
  guide: Guide;
}

const GITHUB = `https://github.com/${REPO}`;
/** The app is the only file in the releases; the faces are served from the catalog. */
const download = (file: string) => `${GITHUB}/releases/latest/download/${file}`;
const facePath = (id: string) => `${BASE}faces/${id}/`;
const abs = (path: string) => new URL(path.replace(BASE, ''), SITE_URL).href;

const NEEDS = 'For Wear OS 6 or newer. You need a computer once, to install the app.';

function sized(site: Site, file: string): string {
  const size = site.sizes.get(file);
  return size ? ` <span class="size">${formatSize(size)}</span>` : '';
}

const defaultKey = (face: FaceDocument) => viewKey(face, { options: defaultOptions(face), ambient: false });

/** The drawn watch with a screen; the screen holds whatever is passed in. */
function watch(site: Site, screen: string, attrs = ''): string {
  return `<div class="watch">
    <img class="case" src="${site.assets.watch}" width="760" height="849" alt="">
    <div class="screen"${attrs}>${screen}</div>
  </div>`;
}

/** The face full size on the watch's screen. */
function worn(f: PageFace, alt: string): string {
  return `<img class="still" src="${f.stills.full[defaultKey(f.doc)]}" width="480" height="480" alt="${esc(alt)}" fetchpriority="high">`;
}

interface PageOptions {
  path: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  body: string;
  current?: 'faces' | 'get';
  variants?: PageFace[];
}

function layout(site: Site, p: PageOptions): string {
  const data: SiteData = {
    faces: (p.variants ?? site.faces).map((f, index) => ({
      id: f.doc.id,
      href: facePath(f.doc.id),
      name: p.variants ? f.doc.name.en : familyName(f.doc),
      description: f.description,
      data: f.data,
      ...(p.variants && { apk: f.apk, og: f.og, namePl: f.doc.name.pl }),
      colors:
        p.path === BASE && (site.faces[index]?.variants.length ?? 0) > 1
          ? site.faces[index]?.variants.flatMap(({ doc, data }) =>
              doc.variant
                ? [
                    {
                      id: doc.id,
                      name: doc.name.en,
                      href: facePath(doc.id),
                      data,
                      color: doc.variant.color.en,
                      swatch: doc.variant.swatch,
                    },
                  ]
                : [],
            )
          : undefined,
    })),
  };
  const nav = (href: string, label: string, key?: PageOptions['current']) =>
    `<a href="${href}"${key && key === p.current ? ' aria-current="page"' : ''}>${label}</a>`;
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
<meta property="og:image" content="${abs(p.image)}">
<meta property="og:image:alt" content="${esc(p.imageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#e4e4e1">
<meta name="color-scheme" content="light">
<link rel="icon" href="${BASE}brand/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${BASE}brand/icon-512.png">
<link rel="preload" href="${site.assets.font}" as="font" type="font/woff2" crossorigin>
${site.assets.css.map((c) => `<link rel="stylesheet" href="${c}">`).join('\n')}
<script>document.documentElement.classList.add('js')</script>
<script type="module" src="${site.assets.js}"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="brand" href="${BASE}" aria-label="watchface, home">${logo()}</a>
  <nav aria-label="Site">
    ${nav(`${BASE}#faces`, 'Faces', 'faces')}
    ${nav(`${BASE}get/`, 'Install', 'get')}
    ${nav(GITHUB, 'Source')}
  </nav>
</header>
<main id="main">
${p.body}
</main>
<footer class="foot">
  <p>Free to use, change and share, <a href="${GITHUB}/blob/main/LICENSE">not to sell</a>.</p>
  <p><a href="${GITHUB}/blob/main/CHANGELOG.md">What is new</a> <a href="${GITHUB}/releases">Releases</a></p>
</footer>
<script id="site-data" type="application/json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</body>
</html>
`;
}

function smallDial(f: PageFace, className: string): string {
  return `<span class="${className}" data-catalog-dial data-face="${f.doc.id}"><img class="still" src="${f.stills.small[defaultKey(f.doc)]}" width="288" height="288" alt="" loading="lazy" decoding="async"></span>`;
}

function swatch(f: PageFace): string {
  return f.doc.variant ? `<span class="swatch" style="background-color:${esc(f.doc.variant.swatch)}"></span>` : '';
}

function colors(variants: PageFace[], id: string): string {
  if (variants.length < 2) return '';
  return `<nav class="colors" aria-label="Color">${variants
    .map(
      (v) =>
        `<a href="${facePath(v.doc.id)}" data-variant="${v.doc.id}"${v.doc.id === id ? ' aria-current="page"' : ''}>${swatch(v)}${esc(v.doc.variant?.color.en ?? v.doc.name.en)}</a>`,
    )
    .join('')}</nav>`;
}

function catalog(site: Site): string {
  const { faces } = site;
  const filter = showFilter(faces.map((f) => f.doc))
    ? `<div class="filter" data-filter role="group" aria-label="Category" hidden>
  <button type="button" value="" aria-pressed="true">All</button>
  ${[...new Set(faces.map((f) => f.doc.category))]
    .map(
      (c) =>
        `<button type="button" value="${c}" aria-pressed="false">${icon(`category_${c.replace('-', '_')}`)}${CATEGORY_NAMES[c]}</button>`,
    )
    .join('')}
</div>`
    : '';
  const items = faces
    .map(
      (f) => `<li data-category="${f.doc.category}">
  <a href="${facePath(f.doc.id)}">
    ${smallDial(f, 'disc')}
    <span class="name">${esc(familyName(f.doc))}</span>
    ${f.variants.length > 1 ? `<span class="swatches"><span class="sr-only">${f.variants.length} colors</span>${f.variants.map(swatch).join('')}</span>` : ''}
  </a>
</li>`,
    )
    .join('\n');
  return `<section class="faces" id="faces" data-catalog aria-labelledby="faces-title">
  <div class="faces-head">
    <h2 id="faces-title">All ${count(faces.length)} faces, on your time</h2>
    <p>Steps, heart rate, battery and weather on them are samples.</p>
  </div>
  ${filter}
  <ul class="grid">
${items}
  </ul>
</section>`;
}

export function homePage(site: Site): string {
  const [first] = site.faces;
  if (!first) throw new Error('no faces');
  const n = site.faces.length;
  const name = familyName(first.doc);
  const pages = site.faces.map((f) => `<div class="app-page">${smallDial(f, 'app-face')}</div>`).join('\n');
  // The watch app's browse screen. Without JavaScript the watch simply wears the first face.
  const app = `${worn(first, `${name} showing 10:08`)}
      <div class="app" data-app hidden>
        <div class="app-dial" data-app-dial tabindex="0" role="group" aria-roledescription="carousel" aria-label="${esc(name)}">
          <div class="app-pages" data-app-pages aria-hidden="true">${pages}</div>
          <p class="app-name" data-app-name aria-hidden="true">${esc(name)}</p>
          <span class="app-track" data-app-track aria-hidden="true"></span>
          <button type="button" class="app-color" data-app-color hidden>
            <svg viewBox="210 210 60 60" aria-hidden="true"><g fill="none" stroke-width="7"></g><circle cx="240" cy="240" r="13"/></svg>
          </button>
        </div>
        <p class="app-pos" data-app-pos aria-hidden="true">1 of ${n}</p>
        <a class="app-all" href="#faces" aria-label="All faces">${icon('all_faces_small')}</a>
        <div class="app-edge"><button type="button" class="app-put" data-app-put>${icon('put_on')}<span>Put on</span></button></div>
        <svg class="app-bar" viewBox="0 0 480 480" aria-hidden="true"><path class="track" d="${arcPath(APP.bar.r, APP.bar.from, APP.bar.sweep)}"/><path class="thumb" data-app-thumb d=""/></svg>
      </div>
      <div class="worn" data-app-worn hidden><button type="button" class="app-back" data-app-back aria-label="Back to the faces"></button></div>
      <p class="sr-only" aria-live="polite" data-app-live></p>`;
  const back = '<button type="button" class="hint" data-preview-back hidden>Back to faces</button>';
  const turners =
    n > 1
      ? `<div class="turners" role="group" aria-label="Browse faces">
      <button type="button" data-turn="-1" aria-label="Previous face">${icon('next', 'icon flip')}</button>
      <span class="hint" data-swipe-hint>Swipe left or right</span>
      ${back}
      <button type="button" data-turn="1" aria-label="Next face">${icon('next')}</button>
    </div>`
      : `<div class="turners">${back}</div>`;
  const body = `<section class="hero" data-hero aria-labelledby="hero-title">
  <div class="hero-text">
    <h1 id="hero-title">Free watch faces for Wear OS</h1>
    <p>Swipe through the faces and tap Put on to try one here.${site.faces.some((f) => f.variants.length > 1) ? ' Tap the colored ring to change colors.' : ''} On your watch, you can also turn the bezel or crown to browse.</p>
    <p class="hero-actions"><a class="action" href="${BASE}get/">Get the app</a> <a class="quiet" href="${BASE}get/">How to install it</a></p>
    <p class="needs">${NEEDS}</p>
  </div>
  <div class="hero-watch">
    ${watch(site, app, ` data-home-watch data-face="${first.doc.id}"`)}
    ${turners}
  </div>
</section>
${catalog(site)}`;
  return layout(site, {
    path: BASE,
    title: 'watchface: free watch faces for Wear OS',
    description: `Try ${n} free watch faces for Wear OS. Preview colors, layouts and always-on views, then choose a face on your watch.`,
    image: `${BASE}brand/social.png`,
    imageAlt: 'watchface. Free watch faces for Wear OS.',
    body,
    current: 'faces',
  });
}

export function facePage(site: Site, i: number, f: PageFace): string {
  const variants = site.faces[i]?.variants ?? [f];
  const n = site.faces.length;
  const prev = site.faces[(i - 1 + n) % n] as PageFace;
  const next = site.faces[(i + 1) % n] as PageFace;
  const doc = f.doc;
  const name = doc.name.en;
  const file = f.apk.path;
  const fileName = file.split('/').pop() ?? file;
  const apkSize = f.apk.size ? formatSize(f.apk.size) : '';
  const options = (doc.options ?? [])
    .map(
      (o) => `<fieldset class="seg">
      <legend>${esc(o.name.en)}</legend>
      <div class="seg-row">${o.choices
        .map(
          (c) =>
            `<label><input type="radio" name="${o.id}" value="${c.id}"${c.id === o.default ? ' checked' : ''}><span>${esc(c.name.en)}</span></label>`,
        )
        .join('')}</div>
    </fieldset>`,
    )
    .join('\n');
  // Without JavaScript the layouts and the always-on view are small pictures.
  const first = doc.options?.[0];
  const pictures = [
    ...(first?.choices ?? []).map((c) => ({
      key: viewKey(doc, { options: { ...defaultOptions(doc), [first?.id ?? '']: c.id }, ambient: false }),
      label: c.name.en,
    })),
    { key: viewKey(doc, { options: defaultOptions(doc), ambient: true }), label: 'Always-on' },
  ];
  const layouts = `<ul class="static-views" aria-label="Layouts">${pictures
    .map(
      (p) =>
        `<li><img src="${f.stills.small[p.key]}" width="288" height="288" alt="" loading="lazy"><span>${esc(p.label)}</span></li>`,
    )
    .join('')}</ul>`;
  const note = sampleNote(readingsIn(doc, { options: defaultOptions(doc), ambient: false }));
  const scenes = samples[doc.id];
  // A color change keeps this page mounted. Any variant may have a tap reaction.
  const reacts = variants.some(({ doc }) =>
    allViews(doc).some(
      (view) =>
        !view.ambient &&
        [...visibleLayers(doc, view)].some((layer) => layer.type === 'sequence' && triggers(layer).includes('tap')),
    ),
  );
  const tap =
    reacts || scenes
      ? '<button type="button" class="app-back" data-tap aria-label="Tap the dial" hidden></button>'
      : '';
  const picker = scenes
    ? `<div>
        <select data-scene aria-label="Sample scene">
          <option value="">Local time</option>
          ${scenes.map((s, i) => `<option value="${i}">${esc(s.name)}</option>`).join('')}
        </select>
        <button type="button" data-replay disabled>Replay</button>
      </div>`
    : '';
  const controls = tap ? `<div class="scenes">${picker}<p class="hint" data-tap-hint></p></div>` : '';
  const body = `<article class="face-page" data-face-page>
  <div class="face-watch">
    ${watch(site, worn(f, '') + tap, ` data-face-dial data-face="${doc.id}" role="img" aria-label="${esc(name)} showing 10:08"`)}
    ${controls}
  </div>
  <div class="face-info">
    <header>
      <h1>${esc(variants.length > 1 ? familyName(doc) : name)}</h1>
      <p class="note" lang="pl" data-name-pl${doc.name.pl && doc.name.pl !== name ? '' : ' hidden'}>${esc(doc.name.pl ?? '')}</p>
    </header>
    <p class="lead">${esc(f.description)}</p>
    ${colors(variants, doc.id)}
    <form class="controls" data-face-controls>
      ${options}
      <label class="switch"><input type="checkbox" name="ambient" role="switch"><span>Always-on</span></label>
    </form>
    <noscript>${layouts}</noscript>
    <p class="note" data-face-note${note ? '' : ' hidden'}>${esc(note)}</p>
    ${doc.complications?.length ? '<p class="note">On your watch, edit the face to replace a reading with a short text complication from a compatible app.</p>' : ''}
    <div class="face-get">
      <p>In the watchface app, ${variants.length > 1 ? 'choose' : 'turn to'} <span data-selection>${esc(name)}</span> and tap Put on.</p>
      <p class="hero-actions"><a class="action" href="${BASE}get/">Get the app</a></p>
      <p class="needs">${NEEDS} Or <a data-download href="${CATALOG_URL}${file}">download ${fileName}</a> <span class="size" data-apk-size${apkSize ? '' : ' hidden'}>${apkSize}</span> on its own, <a href="${BASE}get/#${ONE_FACE_ID}">as the guide shows</a>.</p>
    </div>
    ${
      n > 1
        ? `<nav class="pager" aria-label="Other faces">
      <a href="${facePath(prev.doc.id)}" rel="prev">${icon('next', 'icon flip')}${esc(familyName(prev.doc))}</a>
      <a href="${facePath(next.doc.id)}" rel="next">${esc(familyName(next.doc))}${icon('next')}</a>
    </nav>`
        : ''
    }
  </div>
</article>`;
  return layout(site, {
    path: facePath(doc.id),
    variants,
    title: `${name}, a free Wear OS watch face`,
    description: f.description,
    image: f.og,
    imageAlt: `A watch wearing the ${name} face at 10:08.`,
    body,
    current: 'faces',
  });
}

export function guidePage(site: Site): string {
  const { guide } = site;
  const split = guide.html.indexOf('<h2');
  const intro = guide.html.slice(0, split);
  const rest = guide.html.slice(split);
  const toc = guide.sections.map((s) => `<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('');
  const body = `<article class="guide" data-guide>
  <header class="guide-head">
    <h1>${esc(guide.title)}</h1>
    ${intro}
    <p class="guide-download"><a class="action" href="${download('watchface.apk')}">${icon('put_on')}Download watchface.apk</a>${sized(site, 'watchface.apk')}</p>
  </header>
  <nav class="toc" aria-label="Steps"><ol>${toc}</ol></nav>
  <div class="guide-body">
    ${rest}
  </div>
</article>
<template id="copy-button"><button type="button" class="copy">${icon('check', 'icon done')}<span data-label>Copy</span></button></template>`;
  return layout(site, {
    path: `${BASE}get/`,
    title: 'Put watchface on your watch',
    description:
      'How to install the watchface app on a watch with Wear OS 6 or newer, with a computer, once. Then you choose faces on the watch.',
    image: `${BASE}brand/social.png`,
    imageAlt: 'watchface. Free watch faces for Wear OS.',
    body,
    current: 'get',
  });
}

export function notFoundPage(site: Site): string {
  const [first] = site.faces;
  const pic = first ? `<div class="missing-watch">${watch(site, worn(first, ''))}</div>` : '';
  return layout(site, {
    path: `${BASE}404.html`,
    title: 'Not here | watchface',
    description: 'This page does not exist.',
    image: `${BASE}brand/social.png`,
    imageAlt: 'watchface. Free watch faces for Wear OS.',
    body: `<section class="missing">${pic}<div><h1>Nothing here</h1><p>This address leads nowhere. <a href="${BASE}">All faces</a> are on the first page.</p></div></section>`,
  });
}
