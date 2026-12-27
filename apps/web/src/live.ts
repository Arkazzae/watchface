// One observer for the hero, gallery, colors and both views in the details dialog.
import { defaultOptions } from '../lib/catalog.ts';
import { reactsToTap } from '../lib/gallery.ts';
import type { GalleryFace } from '../lib/site.ts';
import { prototypes } from '../lib/upcoming.ts';
import { Dial, keepTime } from './dial.ts';
import { faceData, viewImages } from './load.ts';
import { reducedMotion } from './motion.ts';
import { preview } from './preview.ts';

const FADE_MS = 400;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

interface Target {
  host: HTMLElement;
  face: Pick<GalleryFace, 'id' | 'live' | 'upcoming'>;
  /** In details each view has a fixed mode. Other dials follow the switch. */
  fixed?: boolean;
  visible: boolean;
  controller?: AbortController;
  change?: (ambient: boolean) => Promise<void>;
}

async function start(target: Target, signal: AbortSignal) {
  const { host, face, fixed } = target;
  const ambient = () => fixed ?? document.documentElement.classList.contains('dark');
  if (face.upcoming) {
    const model = prototypes.find((p) => p.id === face.id);
    if (model) await preview(host, model, ambient(), signal);
    return;
  }
  if (!face.live) return;
  const data = await faceData(face.live, signal);
  if (signal.aborted) return;
  const dial = new Dial(host);
  let request = 0;
  let frame = 0;
  if (!host.matches('a')) host.addEventListener('click', () => dial.trigger('tap'), { signal });
  if (fixed === false && reactsToTap(data.face)) {
    host.setAttribute('role', 'button');
    host.setAttribute('aria-label', `${data.face.name.en}. Tap for a reaction.`);
    host.tabIndex = 0;
    host.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          dial.trigger('tap');
        }
      },
      { signal },
    );
    signal.addEventListener('abort', () => {
      for (const attr of ['role', 'aria-label', 'tabindex']) host.removeAttribute(attr);
    });
  }
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    dial.destroy();
  });
  target.change = async (on) => {
    const ticket = ++request;
    const view = { options: defaultOptions(data.face), ambient: on };
    const next = { data, view, images: await viewImages(data, view) };
    if (signal.aborted || ticket !== request) return;
    cancelAnimationFrame(frame);
    if (!dial.current || reducedMotion()) {
      dial.show(next);
      keepTime(dial, true);
      return;
    }
    dial.setNext(next);
    const from = performance.now();
    const step = (now: number) => {
      const x = Math.max(0, Math.min(1, (now - from) / FADE_MS));
      dial.fade = ease(x);
      if (x < 1) {
        dial.draw();
        frame = requestAnimationFrame(step);
      } else dial.land();
    };
    frame = requestAnimationFrame(step);
  };
  await target.change(ambient());
}

const targets = new Map<HTMLElement, Target>();
let details = false;

function stop(t: Target) {
  t.controller?.abort();
  t.controller = undefined;
  t.change = undefined;
}

function refresh(t: Target) {
  if (document.hidden || !t.visible || details !== (t.fixed !== undefined)) return stop(t);
  if (t.controller) return;
  t.controller = new AbortController();
  const { signal } = t.controller;
  // A fast scroll should not start a download for every row passed on the way.
  const timer = window.setTimeout(
    () => {
      start(t, signal).catch((error) => {
        if (signal.aborted) return;
        stop(t);
        console.error(error);
      });
    },
    t.fixed === undefined ? 80 : 0,
  );
  signal.addEventListener('abort', () => clearTimeout(timer));
}

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const t = targets.get(entry.target as HTMLElement);
    if (!t) continue;
    t.visible = entry.isIntersecting;
    refresh(t);
  }
});

export function watch(host: HTMLElement, face?: Target['face'], fixed?: boolean) {
  const old = targets.get(host);
  if (old) stop(old);
  if (!face) {
    targets.delete(host);
    observer.unobserve(host);
    return;
  }
  const t = { host, face, fixed, visible: old?.visible ?? false };
  targets.set(host, t);
  observer.observe(host);
  refresh(t);
}

function refreshAll() {
  for (const t of targets.values()) refresh(t);
}

export function inDetails(open: boolean) {
  details = open;
  refreshAll();
}

document.addEventListener('visibilitychange', refreshAll);
document.addEventListener('lights', (event) => {
  for (const t of targets.values()) {
    if (t.fixed !== undefined || !t.controller) continue;
    if (t.face.upcoming) {
      stop(t);
      refresh(t);
    } else t.change?.((event as CustomEvent<boolean>).detail).catch(console.error);
  }
});

for (const host of document.querySelectorAll<HTMLElement>('[data-live]'))
  watch(host, { id: '', live: host.dataset.live });
