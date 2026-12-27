import { type Prototype, prototypes } from '../lib/upcoming.ts';
import { reducedMotion } from './motion.ts';

interface Stopwatch {
  start?: number;
  elapsed: number;
}
const timers = new Map<string, Stopwatch>();
let hole = 1;

const elapsed = (timer: Stopwatch) => timer.elapsed + (timer.start === undefined ? 0 : performance.now() - timer.start);

/** Keep the controls and both views of the dial in sync, even after scrolling away. */
export function previewControls(host: HTMLElement, id: string) {
  host.replaceChildren();
  const model = prototypes.find((p) => p.id === id);
  host.hidden = true;
  if (!model || !('control' in model)) return;
  host.hidden = false;
  const changed = () => document.dispatchEvent(new Event('previewchange'));
  if (model.control === 'hole') {
    const field = document.createElement('select');
    field.setAttribute('aria-label', 'Hole');
    for (let n = 1; n <= 18; n++) field.add(new Option(`Hole ${n} of 18`, String(n)));
    field.value = String(hole);
    field.onchange = () => {
      hole = Number(field.value);
      changed();
    };
    host.append(field);
    return;
  }
  const timer: Stopwatch = timers.get(id) ?? { elapsed: 0 };
  timers.set(id, timer);
  const toggle = document.createElement('button');
  const reset = document.createElement('button');
  reset.textContent = 'Reset';
  const label = () => {
    toggle.textContent =
      timer.start !== undefined ? 'Pause stopwatch' : timer.elapsed ? 'Resume stopwatch' : 'Start stopwatch';
  };
  label();
  toggle.onclick = () => {
    if (timer.start === undefined) timer.start = performance.now();
    else {
      timer.elapsed = elapsed(timer);
      timer.start = undefined;
    }
    label();
    changed();
  };
  reset.onclick = () => {
    timer.start = undefined;
    timer.elapsed = 0;
    label();
    changed();
  };
  host.append(toggle, reset);
}

/** Load drawing code on first sight of a prototype. No sprites are kept off screen. */
export async function preview(host: HTMLElement, model: Prototype, ambient: boolean, signal: AbortSignal) {
  const { analog } = await import('./analog.ts');
  if (signal.aborted) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'live';
  canvas.setAttribute('aria-hidden', 'true');
  const size = () => Math.min(1200, Math.ceil(host.clientWidth * Math.min(devicePixelRatio, 3)));
  canvas.width = canvas.height = size();
  const paint = analog(canvas, model, ambient);
  let timeout = 0;
  const draw = () => {
    if (signal.aborted) return;
    clearTimeout(timeout);
    const now = new Date();
    const clock = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds() + now.getMilliseconds() / 1000;
    const watch = timers.get(model.id);
    // Show the counters running on the wall until the visitor opens the stopwatch.
    const ms = watch ? elapsed(watch) : clock * 1000;
    const reduced = reducedMotion();
    const interval = ambient ? 60000 : reduced ? 1000 : watch?.start !== undefined ? 100 : 1000 / model.ticks;
    paint(reduced ? Math.floor(clock) : clock, now.getDate(), Math.floor(ms / 100) / 10, hole);
    timeout = window.setTimeout(draw, Math.ceil(interval - (now.getTime() % interval)));
  };
  draw();
  host.append(canvas);
  host.classList.add('is-live');
  const observer = new ResizeObserver(() => {
    if (size() === canvas.width) return;
    canvas.width = canvas.height = size();
    draw();
  });
  observer.observe(host);
  document.addEventListener('previewchange', draw, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    clearTimeout(timeout);
    canvas.remove();
    host.classList.remove('is-live');
  });
}
