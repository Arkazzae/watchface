// A face's own page: its layouts and the always-on view. A change sweeps the hand round,
// the same turn as on the home page.

import { readingsIn, sampleNote, type View } from '../lib/catalog.ts';
import { ease } from '../lib/turn.ts';
import { Dial, keepTime } from './dial.ts';
import { faceData, siteFace, viewImages } from './load.ts';
import { reducedMotion } from './motion.ts';

const WIPE_MS = 640;
const FADE_MS = 180;

export function initFacePage(root: HTMLElement) {
  const host = root.querySelector<HTMLElement>('[data-face-dial]');
  const form = root.querySelector<HTMLFormElement>('[data-face-controls]');
  const note = root.querySelector<HTMLElement>('[data-face-note]');
  const face = siteFace(host?.dataset.face ?? '');
  if (!host || !form || !face) return;
  const dial = new Dial(host, { hand: true, room: false });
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
    const data = await faceData(face);
    const view = read();
    const images = await viewImages(data, view);
    if (ticket !== wanted) return;
    const layout = data.face.options
      ?.map((o) => o.choices.find((c) => c.id === view.options[o.id])?.name.en)
      .join(', ');
    host.setAttribute(
      'aria-label',
      `${face.name}, ${view.ambient ? 'always-on view' : `${layout} layout`}, on your local time`,
    );
    if (note) {
      const text = view.ambient ? '' : sampleNote(readingsIn(data.face, view));
      note.textContent = text;
      note.hidden = !text;
    }
    cancelAnimationFrame(frame);
    if (!animate || !dial.current) {
      dial.show({ data, view, images });
      keepTime(dial, true);
      return;
    }
    if (dial.turn) dial.land();
    dial.setNext({ data, view, images });
    dial.mode = reducedMotion() ? 'fade' : 'wipe';
    const ms = dial.mode === 'fade' ? FADE_MS : WIPE_MS;
    const start = performance.now();
    const step = (now: number) => {
      const x = Math.min(1, (now - start) / ms);
      if (dial.mode === 'fade') dial.fade = ease(x);
      else dial.turn = 360 * ease(x);
      if (x < 1) {
        dial.draw();
        frame = requestAnimationFrame(step);
      } else dial.land();
    };
    frame = requestAnimationFrame(step);
  };

  form.addEventListener('change', () => update(true));
  form.addEventListener('submit', (e) => e.preventDefault());
  new IntersectionObserver(([e]) => dial.current && keepTime(dial, !!e?.isIntersecting)).observe(host);
  update(false).catch(console.error);
}
