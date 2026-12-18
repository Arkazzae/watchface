// Home page preview of BrowseScreen. A single position moves the faces and their names.
// The buttons stay put, and only Put on opens the full-screen preview.

import { defaultOptions } from '../lib/catalog.ts';
import { dragPage, pageInRange, snapTarget } from '../lib/turn.ts';
import { APP, arcPath, colorCycle } from '../lib/watch.ts';
import { initCatalog, selectThumbnail, thumbnail } from './catalog.ts';
import { Dial, keepTime } from './dial.ts';
import { faceData, siteData, viewImages } from './load.ts';
import { reducedMotion } from './motion.ts';

export function initApp(root: HTMLElement) {
  const screen = root.querySelector<HTMLElement>('[data-home-watch]');
  const app = root.querySelector<HTMLElement>('[data-app]');
  const host = root.querySelector<HTMLElement>('[data-app-dial]');
  const pages = root.querySelector<HTMLElement>('[data-app-pages]');
  const wornHost = root.querySelector<HTMLElement>('[data-app-worn]');
  const back = root.querySelector<HTMLButtonElement>('[data-app-back]');
  const put = root.querySelector<HTMLButtonElement>('[data-app-put]');
  const families = siteData().faces;
  const faces = families.map((family) => colorCycle(family)?.current ?? family);
  const n = faces.length;
  if (!screen || !app || !host || !pages || !wornHost || !back || !put || !n) return;
  const pos = root.querySelector<HTMLElement>('[data-app-pos]');
  const color = root.querySelector<HTMLButtonElement>('[data-app-color]');
  const name = root.querySelector<HTMLElement>('[data-app-name]');
  const thumb = root.querySelector<SVGPathElement>('[data-app-thumb]');
  const live = root.querySelector<HTMLElement>('[data-app-live]');
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-turn]');
  const worn = new Dial(wornHost, { animate: true });
  const close = root.querySelector<HTMLButtonElement>('[data-preview-back]');
  const hint = root.querySelector<HTMLElement>('[data-swipe-hint]');
  // An interactive face uses its screen for the tap action. Back moves below the watch.
  worn.onPlayback = (playback) => {
    const reacts = !!playback?.reacts && !!close;
    if (close) close.hidden = !reacts;
    if (hint) hint.hidden = reacts;
    back.setAttribute('aria-label', reacts ? 'Tap the dial' : 'Back to the faces');
    if (reacts && live) live.textContent = `Wearing ${faces[page]?.name}. Tap the dial for a reaction.`;
  };

  let page = 0;
  let position = 0;
  let frame = 0;
  let preview = 0;
  let shown = -1;
  let draggedColor = false;

  const measure = document.createElement('canvas').getContext('2d');
  if (measure) measure.font = '600 32px "Instrument Sans", system-ui, sans-serif';
  const showName = (index: number) => {
    if (!name) return;
    const text = faces[index]?.name ?? '';
    const width = measure?.measureText(text).width ?? 0;
    const size = width > 238 ? Math.max(24, (32 * 238) / width) : 32;
    name.style.fontSize = `calc(${size} * var(--u))`;
    name.textContent = text;
  };
  document.fonts.ready.then(() => showName(shown));

  // The target stays fixed during a swipe. Only a settled page can change its action.
  const showColors = () => {
    const family = families[page];
    if (!color || !family) return;
    const pair = colorCycle(family, faces[page]?.id);
    if (pos) pos.hidden = !!pair;
    if (!pair && document.activeElement === color) host.focus({ preventScroll: true });
    color.hidden = !pair;
    if (!pair || !family.colors) return;
    const { current, next } = pair;
    color.removeAttribute('aria-disabled');
    color.setAttribute('aria-label', `Color: ${current.color}. Change to ${next.color}`);
    color.querySelector('circle')?.setAttribute('fill', current.swatch);
    const sweep = 360 / family.colors.length;
    const gap = Math.min(10, sweep / 5);
    color.querySelector('g')?.replaceChildren(
      ...family.colors.map((c, i) => {
        const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arc.setAttribute('stroke', c.swatch);
        arc.setAttribute('d', arcPath(22, -90 + i * sweep + gap / 2, sweep - gap));
        return arc;
      }),
    );
    // Warm just the next small picture, never a full-size animation.
    thumbnail(next).catch(console.error);
  };

  const draw = (value: number) => {
    position = value;
    pages.style.transform = `translateX(${-100 * position}%)`;
    if (thumb && n > 1) {
      const { r, from, sweep } = APP.bar;
      const length = Math.max(8, sweep / n);
      thumb.setAttribute('d', arcPath(r, from + (position / (n - 1)) * (sweep - length), length));
    }
    const nearest = Math.round(position);
    if (nearest !== shown) {
      shown = nearest;
      showName(nearest);
      if (pos) pos.textContent = `${nearest + 1} of ${n}`;
    }
    // The label is half a screen wide. Fade it before it reaches either fixed control.
    if (name) {
      const offset = nearest - position;
      name.style.transform = `translateX(${200 * offset}%)`;
      name.style.opacity = String(Math.max(0, 1 - 4 * Math.abs(offset)));
    }
  };

  const caption = (announce: boolean) => {
    const face = faces[page];
    if (!face) return;
    screen.dataset.face = face.id;
    showColors();
    const label = `${face.name}, ${page + 1} of ${n}`;
    host.setAttribute('aria-label', n > 1 ? `${label}. Use the left and right arrow keys to browse.` : label);
    put.setAttribute('aria-label', `Put on ${face.name}`);
    put.removeAttribute('aria-disabled');
    if (live && announce) live.textContent = label;
  };

  // Retarget from the current on-screen position, including when a swipe interrupts the snap.
  const settle = (target: number, announce = true) => {
    cancelAnimationFrame(frame);
    page = target;
    for (const b of buttons) {
      const next = page + Number(b.dataset.turn);
      b.setAttribute('aria-disabled', String(next < 0 || next >= n));
    }
    const start = performance.now();
    const from = position;
    put.setAttribute('aria-disabled', 'true');
    color?.setAttribute('aria-disabled', 'true');
    const step = (now: number) => {
      const t = reducedMotion() || from === page ? 1 : Math.min(1, Math.max(0, now - start) / 210);
      draw(page + (from - page) * (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(step);
      else {
        frame = 0;
        caption(announce);
      }
    };
    step(start);
  };

  const browse = () => {
    preview++;
    put.removeAttribute('aria-busy');
    if (live) live.textContent = '';
    wornHost.hidden = true;
    app.hidden = false;
    keepTime(worn, false);
  };

  color?.addEventListener('click', (e) => {
    if (frame || drag || (e.detail && draggedColor)) return;
    const family = families[page];
    const pair = family && colorCycle(family, faces[page]?.id);
    if (!pair) return;
    browse();
    faces[page] = pair.next;
    // The catalog and the simulated watch share the selection, but not a canvas.
    for (const el of document.querySelectorAll<HTMLElement>(`[data-catalog-dial][data-face="${pair.current.id}"]`)) {
      selectThumbnail(el, pair.next);
    }
    showName(page);
    caption(true);
  });

  put.addEventListener('click', async () => {
    const face = faces[page];
    if (!face || frame || drag || put.hasAttribute('aria-busy')) return;
    const request = ++preview;
    put.setAttribute('aria-busy', 'true');
    if (live) live.textContent = `Putting ${face.name} on`;
    try {
      const data = await faceData(face);
      const view = { options: defaultOptions(data.face), ambient: false };
      const images = await viewImages(data, view);
      // A newer preview, browsing or Escape may have superseded the download.
      if (request !== preview) return;
      put.removeAttribute('aria-busy');
      wornHost.dataset.face = face.id;
      wornHost.hidden = false;
      app.hidden = true;
      worn.show({ data, view, images });
      if (live) live.textContent = `Wearing ${face.name}. Tap the screen to go back to the faces.`;
      back.focus({ preventScroll: true });
    } catch (error) {
      if (request !== preview) return;
      browse();
      if (live) live.textContent = `Couldn't load the preview of ${face.name}.`;
      console.error(error);
    }
  });
  new IntersectionObserver(([entry]) => keepTime(worn, !!entry?.isIntersecting)).observe(wornHost);
  const returnToFaces = () => {
    browse();
    put.focus({ preventScroll: true });
  };
  close?.addEventListener('click', returnToFaces);
  back.addEventListener('click', () => {
    if (close && !close.hidden) worn.trigger('tap');
    else returnToFaces();
  });

  const turnBy = (dir: number) => {
    const target = pageInRange(page + dir, n);
    if (drag || target === page) return;
    const returnFocus = document.activeElement === back;
    browse();
    if (returnFocus) host.focus({ preventScroll: true });
    settle(target);
  };
  for (const b of buttons) b.addEventListener('click', () => turnBy(Number(b.dataset.turn)));
  root.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !(e.target instanceof Element && e.target.closest('.hero-watch'))) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      turnBy(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Escape' && (!wornHost.hidden || put.hasAttribute('aria-busy'))) {
      returnToFaces();
    }
  });

  // Only the small track on the right takes vertical drags. The rest can scroll the page.
  let drag: {
    id: number;
    x: number;
    y: number;
    width: number;
    start: number | null;
    track: boolean;
    vertical: boolean;
    lastDistance: number;
    lastTime: number;
    velocity: number;
  } | null = null;
  host.addEventListener('pointerdown', (e) => {
    if (n < 2 || !e.isPrimary || e.button !== 0 || drag) return;
    const onColor = color && e.target === color;
    draggedColor = false;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      width: host.getBoundingClientRect().width,
      start: null,
      track: !!onColor || (e.target instanceof Element && e.target.hasAttribute('data-app-track')),
      vertical: false,
      lastDistance: 0,
      lastTime: e.timeStamp,
      velocity: 0,
    };
    // A tap must still click the color button. Its captured drag events bubble to the pager.
    (onColor ? color : host).setPointerCapture(e.pointerId);
  });
  host.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = drag.x - e.clientX;
    const dy = e.clientY - drag.y;
    if (drag.start === null) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      drag.vertical = Math.abs(dy) > Math.abs(dx);
      if (drag.vertical && !drag.track) {
        drag = null;
        return;
      }
      browse();
      cancelAnimationFrame(frame);
      frame = 0;
      drag.start = position;
      draggedColor = true;
      put.setAttribute('aria-disabled', 'true');
      color?.setAttribute('aria-disabled', 'true');
    }
    const distance = drag.vertical ? dy * 2.5 : dx;
    drag.velocity = (distance - drag.lastDistance) / Math.max(8, e.timeStamp - drag.lastTime);
    drag.lastDistance = distance;
    drag.lastTime = e.timeStamp;
    if (!reducedMotion()) draw(dragPage(drag.start, distance, drag.width, n));
  });
  const release = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const swipe = drag;
    drag = null;
    if (swipe.start === null) return;
    const velocity = e.timeStamp - swipe.lastTime > 80 ? 0 : swipe.velocity;
    const distance = swipe.vertical ? (e.clientY - swipe.y) * 2.5 : swipe.x - e.clientX;
    const end = dragPage(swipe.start, distance, swipe.width, n);
    const target = e.type === 'pointerup' ? snapTarget(end, velocity) : page;
    settle(target, target !== page);
  };
  host.addEventListener('pointerup', release);
  host.addEventListener('pointercancel', release);
  host.addEventListener('lostpointercapture', release);

  initCatalog(host);
  app.hidden = false;
  screen.classList.add('is-app');
  settle(0, false);
}
