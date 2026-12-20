// A face's own page: its layouts and the always-on view.

import { CATALOG_URL, readingsIn, sampleNote, type View } from '../lib/catalog.ts';
import { formatSize } from '../lib/format.ts';
import { samples } from '../lib/playback.ts';
import { SITE_URL, type SiteFace } from '../lib/site.ts';
import { ease } from '../lib/turn.ts';
import { Dial, keepTime } from './dial.ts';
import { faceData, siteFace, viewImages } from './load.ts';
import { reducedMotion } from './motion.ts';

const FADE_MS = 150;

/** Keep the share link, installation instructions and APK in sync with the selected color. */
function selectColor(root: HTMLElement, face: SiteFace) {
  history.replaceState(history.state, '', face.href);
  document.title = `${face.name}, a free Wear OS watch face`;
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) canonical.href = new URL(face.href, SITE_URL).href;
  const meta = (selector: string, value: string) => document.querySelector(selector)?.setAttribute('content', value);
  meta('meta[name="description"]', face.description);
  meta('[property="og:description"]', face.description);
  meta('[property="og:title"]', document.title);
  if (canonical) meta('[property="og:url"]', canonical.href);
  if (face.og) meta('[property="og:image"]', new URL(face.og, SITE_URL).href);
  meta('[property="og:image:alt"]', `A watch wearing the ${face.name} face at 10:08.`);

  for (const link of root.querySelectorAll<HTMLAnchorElement>('[data-variant]')) {
    if (link.dataset.variant === face.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const selection = root.querySelector('[data-selection]');
  if (selection) selection.textContent = face.name;
  const polish = root.querySelector<HTMLElement>('[data-name-pl]');
  if (polish) {
    polish.textContent = face.namePl ?? '';
    polish.hidden = !face.namePl || face.namePl === face.name;
  }
  const lead = root.querySelector('.lead');
  if (lead) lead.textContent = face.description;
  const download = root.querySelector<HTMLAnchorElement>('[data-download]');
  if (download && face.apk) {
    download.href = CATALOG_URL + face.apk.path;
    download.textContent = `download ${face.apk.path.split('/').pop()}`;
  }
  const size = root.querySelector<HTMLElement>('[data-apk-size]');
  if (size) {
    size.hidden = !face.apk?.size;
    size.textContent = face.apk?.size ? formatSize(face.apk.size) : '';
  }
}

export function initFacePage(root: HTMLElement) {
  const host = root.querySelector<HTMLElement>('[data-face-dial]');
  const form = root.querySelector<HTMLFormElement>('[data-face-controls]');
  const note = root.querySelector<HTMLElement>('[data-face-note]');
  const initial = siteFace(host?.dataset.face ?? '');
  if (!host || !form || !initial) return;
  let selected = initial;
  const dial = new Dial(host, { animate: true });
  const scene = root.querySelector<HTMLSelectElement>('[data-scene]');
  const replay = root.querySelector<HTMLButtonElement>('[data-replay]');
  const tap = root.querySelector<HTMLButtonElement>('[data-tap]');
  const hint = root.querySelector<HTMLElement>('[data-tap-hint]');
  if (tap && hint) {
    tap.addEventListener('click', () => dial.trigger('tap'));
    replay?.addEventListener('click', () => dial.trigger('visible'));
    dial.onPlayback = (playback) => {
      if (replay) replay.disabled = !playback?.wakes;
      tap.hidden = !playback?.reacts;
      host.setAttribute('role', tap.hidden ? 'img' : 'group');
      hint.textContent = tap.hidden ? '' : 'Tap the dial for a reaction.';
    };
  }
  let frame = 0;
  let wanted = 0;

  const read = (): View => {
    const fd = new FormData(form);
    const options: Record<string, string> = {};
    for (const [k, v] of fd) if (k !== 'ambient') options[k] = String(v);
    return { options, ambient: fd.has('ambient') };
  };

  const update = async (animate: boolean) => {
    const ticket = ++wanted;
    const face = selected;
    const data = await faceData(face);
    if (ticket !== wanted) return;
    const view = read();
    const images = await viewImages(data, view);
    if (ticket !== wanted) return;
    const layout = data.face.options
      ?.map((o) => o.choices.find((c) => c.id === view.options[o.id])?.name.en)
      .join(', ');
    const mode = view.ambient ? 'always-on view' : layout ? `${layout} layout` : 'active view';
    const sample = scene?.value ? samples[face.id]?.[Number(scene.value)] : undefined;
    const time = sample ? `${sample.name} sample` : 'on your local time';
    host.setAttribute('aria-label', `${face.name}, ${mode}, ${time}`);
    host.removeAttribute('aria-busy');
    if (note) {
      const text = view.ambient ? '' : sampleNote(readingsIn(data.face, view));
      note.textContent = text;
      note.hidden = !text;
    }
    cancelAnimationFrame(frame);
    if (!animate || !dial.current || reducedMotion()) {
      dial.show({ data, view, images, sample });
      return;
    }
    dial.setNext({ data, view, images, sample });
    const start = performance.now();
    const step = (now: number) => {
      const x = Math.max(0, Math.min(1, (now - start) / FADE_MS));
      dial.fade = ease(x);
      if (x < 1) {
        dial.draw();
        frame = requestAnimationFrame(step);
      } else dial.land();
    };
    frame = requestAnimationFrame(step);
  };

  for (const link of root.querySelectorAll<HTMLAnchorElement>('[data-variant]')) {
    link.addEventListener('click', (e) => {
      if (e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const face = siteFace(link.dataset.variant ?? '');
      if (!face?.apk) return;
      e.preventDefault();
      if (selected === face) return;
      selected = face;
      host.dataset.face = face.id;
      host.setAttribute('aria-busy', 'true');
      selectColor(root, face);
      update(true).catch(() => {
        // The destination still has a static preview if its live data couldn't load.
        if (selected === face) location.href = face.href;
      });
    });
  }
  form.addEventListener('change', () => update(true).catch(console.error));
  scene?.addEventListener('change', () => update(true).catch(console.error));
  form.addEventListener('submit', (e) => e.preventDefault());
  new IntersectionObserver(([e]) => keepTime(dial, !!e?.isIntersecting)).observe(host);
  update(false).catch(console.error);
}
