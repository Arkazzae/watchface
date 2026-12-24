// The dials on the first screen, drawn as the watch draws them, on the visitor's time.
// gallery.ts announces the always-on switch with a "lights" event.

import { defaultOptions } from '../lib/catalog.ts';
import { Dial, keepTime } from './dial.ts';
import { faceData, viewImages } from './load.ts';
import { reducedMotion } from './motion.ts';

const FADE_MS = 400;

/** Cubic, slow at both ends. */
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

async function start(host: HTMLElement) {
  let ambient = document.documentElement.classList.contains('dark');
  let request = 0;
  let frame = 0;

  // Before the data arrives, so that no use of the switch is missed.
  document.addEventListener('lights', (e) => {
    ambient = (e as CustomEvent<boolean>).detail;
    if (request) change().catch(console.error);
  });

  const data = await faceData(host.dataset.live as string);
  const shown = async (on: boolean) => {
    const view = { options: defaultOptions(data.face), ambient: on };
    return { data, view, images: await viewImages(data, view) };
  };
  const dial = new Dial(host);

  const change = async () => {
    const ticket = ++request;
    const next = await shown(ambient);
    if (ticket !== request) return;
    cancelAnimationFrame(frame);
    if (!dial.current || reducedMotion()) return dial.show(next);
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

  host.addEventListener('click', () => dial.trigger('tap'));
  await change();
  new IntersectionObserver(([e]) => keepTime(dial, !!e?.isIntersecting)).observe(host);
  // Ready before the switch is used, so all dials fade together.
  await shown(true);
}

// A dial that fails to load keeps its picture.
for (const host of document.querySelectorAll<HTMLElement>('[data-live]')) start(host).catch(console.error);
