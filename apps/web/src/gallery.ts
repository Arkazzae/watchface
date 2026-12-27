// The home page: colors, the always-on switch, category links and the details view.

import { type GalleryFace, PICTURE, pictureUrl } from '../lib/site.ts';
import { inDetails, watch } from './live.ts';
import { reducedMotion } from './motion.ts';
import { previewControls } from './preview.ts';

const one = <T extends Element = HTMLElement>(selector: string, from: ParentNode = document): T => {
  const el = from.querySelector<T>(selector);
  if (!el) throw new Error(`no ${selector} on the page`);
  return el;
};

const root = document.documentElement;
const wall = one('.wall');
const faces = JSON.parse(one('#face-data').textContent ?? '') as GalleryFace[];
const byId = new Map(faces.map((f) => [f.id, f]));
const faceOf = (id: string) => byId.get(id) as GalleryFace;

function picture(id: string, night: boolean, alt: string): HTMLImageElement {
  const img = new Image(PICTURE, PICTURE);
  img.src = pictureUrl(id, night);
  img.alt = alt;
  return img;
}

/* The wall. Each design remembers its chosen color for as long as the page is open. */

interface Item {
  el: HTMLElement;
  link: HTMLAnchorElement;
  family: string;
  /** The chosen color. */
  id: string;
  night?: { id: string; done: Promise<void> };
}

const items = [...wall.querySelectorAll<HTMLElement>('.item')].map((el): Item => {
  const family = el.dataset.family as string;
  return { el, link: one<HTMLAnchorElement>('.dial', el), family, id: family };
});
const itemOf = (id: string) => items.find((it) => it.family === faceOf(id).family) as Item;

/** Adds the always-on picture of the current color on top of the other one. */
function loadNight(it: Item): Promise<void> {
  if (it.night?.id === it.id) return it.night.done;
  const { id } = it;
  const add = async () => {
    const img = picture(id, true, '');
    img.className = 'aod';
    await img.decode();
    if (it.id !== id) return;
    const old = it.link.querySelector('.aod');
    if (old) old.replaceWith(img);
    else it.link.append(img);
    // One style pass at zero opacity first, or the browser would skip the fade.
    img.getBoundingClientRect();
    img.classList.add('ready');
  };
  const done = add();
  const night = { id, done };
  it.night = night;
  done.catch(() => {
    if (it.night === night) it.night = undefined;
  });
  return done;
}

async function choose(id: string) {
  const it = itemOf(id);
  if (it.id === id) return;
  it.id = id;
  it.link.hash = id;
  watch(it.link, faceOf(id));
  const radio = it.el.querySelector<HTMLInputElement>(`input[value="${id}"]`);
  if (radio) radio.checked = true;
  if (dark || it.night) loadNight(it).catch(console.error);
  // Shown once it is ready to paint, so the dial is never empty.
  const img = picture(id, false, `${faceOf(id).name} watch face`);
  await img.decode();
  if (it.id === id) one('img:not(.aod, .live)', it.link).replaceWith(img);
}

wall.addEventListener('change', (e) => {
  if (e.target instanceof HTMLInputElement) choose(e.target.value).catch(console.error);
});

/* Always-on. Warm the visible fallback pictures before turning off the lights. */

const lights = one('.switch');
const themeColor = one<HTMLMetaElement>('meta[name="theme-color"]');
let dark = false;
const nearby = new IntersectionObserver(
  (entries) => {
    if (!dark) return;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const it = items.find((item) => item.link === entry.target);
      if (it) loadNight(it).catch(console.error);
    }
  },
  { rootMargin: '200px' },
);
for (const item of items) {
  watch(item.link, faceOf(item.id));
  nearby.observe(item.link);
}

const inView = () =>
  items.filter(({ link }) => {
    const r = link.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  });
const warm = () => Promise.allSettled(inView().map(loadNight));

lights.addEventListener('pointerenter', warm);
lights.addEventListener('focus', warm);
lights.addEventListener('click', async () => {
  dark = !dark;
  lights.setAttribute('aria-checked', String(dark));
  const wanted = dark;
  // On a slow connection the page doesn't wait: late pictures fade in on their own.
  if (dark) await Promise.race([warm(), new Promise((r) => setTimeout(r, 800))]);
  if (wanted !== dark || root.classList.contains('dark') === dark) return;
  root.classList.toggle('dark', dark);
  themeColor.content = dark ? '#000000' : '#ffffff';
  document.dispatchEvent(new CustomEvent('lights', { detail: dark }));
});

/* Category links. */

const bar = one('.bar');
const nav = one('nav', bar);
const links = [...nav.querySelectorAll('a')];
const groups = links.map((a) => one(a.hash));

function mark() {
  const line = bar.offsetHeight + 140;
  let at = groups.findLastIndex((g) => g.getBoundingClientRect().top < line);
  if (innerHeight + scrollY >= root.scrollHeight - 4) at = groups.length - 1;
  links.forEach((a, i) => {
    if (i !== at) {
      a.removeAttribute('aria-current');
      return;
    }
    if (a.hasAttribute('aria-current')) return;
    a.setAttribute('aria-current', 'true');
    nav.scrollTo({ left: a.offsetLeft - nav.offsetLeft - 24, behavior: reducedMotion() ? 'instant' : 'smooth' });
  });
}
addEventListener('scroll', mark, { passive: true });
addEventListener('resize', mark);
mark();

/* Details. The hash carries the face, so a link opens it and Back closes it. */

const dialog = one<HTMLDialogElement>('dialog');
const part = (selector: string) => one(selector, dialog);
let open: string | null = null;

const hashId = () => location.hash.slice(1);

function show(id: string) {
  const face = faceOf(id);
  open = id;
  inDetails(true);
  choose(id).catch(console.error);
  part('.day').replaceChildren(picture(id, false, `${face.name} watch face`));
  part('.night').replaceChildren(picture(id, true, 'Always-on view'));
  previewControls(part('.controls'), face.upcoming ? id : '');
  watch(part('.day'), face, false);
  watch(part('.night'), face, true);
  part('h2').textContent = face.name;
  part('.colors').hidden = !face.color;
  part('.colors p').textContent = face.color ?? '';
  part('[data-about]').textContent = face.about;
  const file = part('[data-file]');
  file.hidden = !face.apk;
  file.replaceChildren();
  part('[data-how]').textContent = face.upcoming
    ? `Preview only. Coming in ${face.upcoming}.`
    : `On your watch, open watchface, turn to ${face.name} and tap Put on.`;
  if (face.apk) {
    const apk = document.createElement('a');
    apk.href = face.apk;
    apk.textContent = 'Download the APK';
    file.append(apk, face.size ? `, ${face.size}` : '');
  }
  const colors = part('.swatches');
  const hadFocus = colors.contains(document.activeElement);
  colors.replaceChildren(...(face.color ? faces.filter((f) => f.family === face.family).map(swatch) : []));
  if (!dialog.open) dialog.showModal();
  // Replacing the focused swatch would drop focus out of the dialog, and the arrow keys with it.
  else if (hadFocus) part('.details').focus({ preventScroll: true });
  // The neighbors, so that Previous and Next answer at once.
  for (const step of [-1, 1]) for (const night of [false, true]) picture(neighbor(id, step), night, '');
}

function swatch(face: GalleryFace): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.title = face.color ?? '';
  b.setAttribute('aria-label', b.title);
  b.setAttribute('aria-pressed', String(face.id === open));
  const dot = document.createElement('span');
  dot.style.background = face.swatch ?? '';
  b.append(dot);
  b.addEventListener('click', () => {
    go(face.id);
    part('.swatches [aria-pressed="true"]').focus();
  });
  return b;
}

const neighbor = (id: string, step: number) =>
  (items[(items.indexOf(itemOf(id)) + step + items.length) % items.length] as Item).id;

function go(id: string) {
  show(id);
  history.replaceState(null, '', `#${id}`);
}

wall.addEventListener('click', (e) => {
  const link = (e.target as Element).closest<HTMLAnchorElement>('.dial');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const id = link.hash.slice(1);
  show(id);
  location.hash = id;
});

dialog.addEventListener('click', (e) => {
  const target = e.target as Element;
  const step = target.closest<HTMLElement>('[data-step]');
  if (step && open) go(neighbor(open, Number(step.dataset.step)));
  else if (target === dialog || target.closest('[data-close]')) dialog.close();
});
dialog.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!step || !open || e.altKey || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  go(neighbor(open, step));
});
dialog.addEventListener('close', () => {
  // A new hash can reopen the dialog before the previous close event arrives.
  if (!open || dialog.open) return;
  const id = open;
  const { link } = itemOf(id);
  open = null;
  watch(part('.day'));
  watch(part('.night'));
  inDetails(false);
  if (hashId() === id) history.replaceState(null, '', location.pathname + location.search);
  link.focus();
});

function fromHash() {
  const id = hashId();
  if (byId.has(id)) {
    if (id !== open || !dialog.open) show(id);
  } else if (dialog.open) dialog.close();
}
addEventListener('hashchange', fromHash);
fromHash();
