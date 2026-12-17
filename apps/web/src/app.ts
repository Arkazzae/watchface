// The watch app on the home page's watch. Turning the dial, by dragging round it, with the arrow
// keys or the buttons under the watch, sweeps the orange hand round and wipes the next face in.
// Put on sweeps the hand once round, as the app does while it puts a face on, and then the watch
// wears that face full size. A tap on the screen goes back to the faces.

import { defaultOptions, type View } from '../lib/catalog.ts';
import type { SiteFace } from '../lib/site.ts';
import {
  add,
  angleDelta,
  clockAngle,
  ease,
  neighbour,
  settle,
  shown,
  snapTarget,
  type TurnState,
  wrap,
} from '../lib/turn.ts';
import { APP, arcPath } from '../lib/watch.ts';
import { Dial, keepTime, type Shown } from './dial.ts';
import { faceData, siteData, viewImages } from './load.ts';
import { reducedMotion } from './motion.ts';

const WIPE_MS = 720;
const QUEUED_MS = 420;
const FADE_MS = 180;
/** The putting-on sweep; on the watch it follows the download, here it is a steady turn. */
const PUT_MS = 1300;
/** From the dial to the whole screen. */
const WEAR_MS = 380;

async function load(face: SiteFace, small: boolean): Promise<Shown> {
  const data = await faceData(face);
  const view: View = { options: defaultOptions(data.face), ambient: false };
  return { data, view, images: await viewImages(data, view, { small }) };
}

export function initApp(root: HTMLElement) {
  const screen = root.querySelector<HTMLElement>('[data-home-watch]');
  const app = root.querySelector<HTMLElement>('[data-app]');
  const host = root.querySelector<HTMLElement>('[data-app-dial]');
  const wornHost = root.querySelector<HTMLElement>('[data-app-worn]');
  const back = root.querySelector<HTMLButtonElement>('[data-app-back]');
  const put = root.querySelector<HTMLButtonElement>('[data-app-put]');
  const faces = siteData().faces;
  if (!screen || !app || !host || !wornHost || !back || !put || faces.length === 0) return;
  const name = root.querySelector<HTMLElement>('[data-app-name]');
  const pos = root.querySelector<HTMLElement>('[data-app-pos]');
  const thumb = root.querySelector<SVGPathElement>('[data-app-thumb]');
  const live = root.querySelector<HTMLElement>('[data-app-live]');
  const n = faces.length;
  let state: TurnState = {
    idx: Math.max(
      0,
      faces.findIndex((f) => f.id === screen.dataset.face),
    ),
    turn: 0,
    count: n,
  };
  const dial = new Dial(host, { hand: true });
  dial.restMark = true;
  const worn = new Dial(wornHost);
  const loaded = new Map<number, Shown>();
  const loading = new Map<number, Promise<Shown>>();

  const get = (i: number) => {
    let p = loading.get(i);
    if (!p) {
      p = load(faces[i] as SiteFace, true).then((s) => {
        loaded.set(i, s);
        render();
        return s;
      });
      loading.set(i, p);
    }
    return p;
  };
  const warm = () => {
    if (n < 2) return;
    get(wrap(state.idx + 1, n));
    get(wrap(state.idx - 1, n));
  };

  let label = -1;
  const caption = () => {
    const i = shown(state);
    if (i === label) return;
    label = i;
    const f = faces[i] as SiteFace;
    if (name) name.textContent = f.name;
    if (pos) pos.textContent = `${i + 1} of ${n}`;
    host.setAttribute('aria-label', `${f.name}, ${i + 1} of ${n}. Left and right arrow keys turn to the other faces.`);
    put.setAttribute('aria-label', `Put on ${f.name}`);
  };

  // The position bar on the crown side, as in the app.
  const bar = () => {
    if (!thumb || n < 2) return;
    const { r, from, sweep } = APP.bar;
    const th = Math.max(8, sweep / n);
    const p = Math.min(n - 1, Math.max(0, state.idx + state.turn / 360));
    thumb.setAttribute('d', arcPath(r, from + (p / (n - 1)) * (sweep - th), th));
  };

  function render() {
    const cur = loaded.get(state.idx);
    if (!cur) return;
    if (dial.current?.data !== cur.data) dial.show(cur);
    const next = neighbour(state);
    dial.setNext(next === null ? null : (loaded.get(next) ?? null));
    if (next !== null && !loaded.has(next)) get(next);
    dial.turn = state.turn;
    dial.draw();
    caption();
    bar();
  }

  // Animation: towards 0 or a full turn either way. Presses that come during a turn queue up.
  let anim: { from: number; to: number; start: number; ms: number } | null = null;
  let queued = 0;
  let frame = 0;

  const step = (now: number) => {
    if (!anim) return;
    const x = Math.min(1, (now - anim.start) / anim.ms);
    if (dial.mode === 'fade') {
      dial.fade = ease(x);
      state = { ...state, turn: anim.to };
    } else state = { ...state, turn: anim.from + (anim.to - anim.from) * ease(x) };
    if (x < 1) {
      render();
      frame = requestAnimationFrame(step);
      return;
    }
    const to = anim.to;
    anim = null;
    state = settle(state, to);
    dial.land();
    render();
    if (to !== 0 && live) live.textContent = `${(faces[state.idx] as SiteFace).name}, ${state.idx + 1} of ${n}`;
    warm();
    if (queued) {
      const dir = Math.sign(queued);
      queued -= dir;
      start(dir * 360, QUEUED_MS);
    }
  };

  const start = (to: number, ms: number) => {
    cancelAnimationFrame(frame);
    // With reduced motion a turn from rest fades; a released drag finishes the wipe it started.
    dial.mode = reducedMotion() && to !== 0 && Math.abs(state.turn) < 1 ? 'fade' : 'wipe';
    if (dial.mode === 'fade') {
      ms = FADE_MS;
      dial.fade = 0;
      state = { ...state, turn: to };
    }
    anim = { from: state.turn, to, start: performance.now(), ms };
    const next = neighbour({ ...state, turn: to || state.turn });
    if (next !== null && !loaded.has(next)) {
      // The next face is not here yet: wait for it, then turn.
      const pending = anim;
      get(next).then(() => {
        if (anim === pending) {
          anim.start = performance.now();
          frame = requestAnimationFrame(step);
        }
      });
      return;
    }
    frame = requestAnimationFrame(step);
  };

  // Putting on, then wearing.
  let mode: 'browse' | 'putting' | 'worn' = 'browse';
  let putFrame = 0;

  const wear = async () => {
    const i = state.idx;
    const f = faces[i] as SiteFace;
    mode = 'putting';
    screen.classList.add('is-putting');
    if (live) live.textContent = `Putting ${f.name} on`;
    const full = load(f, false);
    const sweep = new Promise<void>((done) => {
      if (reducedMotion()) {
        dial.putting = 1;
        dial.draw();
        window.setTimeout(done, 300);
        return;
      }
      const t0 = performance.now();
      const tick = (now: number) => {
        const x = Math.min(1, (now - t0) / PUT_MS);
        dial.putting = ease(x);
        dial.draw();
        if (x < 1) putFrame = requestAnimationFrame(tick);
        else done();
      };
      putFrame = requestAnimationFrame(tick);
    });
    const [s] = await Promise.all([full, sweep]);
    if (mode !== 'putting') return;
    mode = 'worn';
    worn.show(s);
    keepTime(worn, true);
    wornHost.hidden = false;
    screen.classList.remove('is-putting');
    screen.classList.add('is-worn');
    // Let the worn face grow from the dial's place.
    requestAnimationFrame(() => screen.classList.add('is-worn-in'));
    window.setTimeout(
      () => {
        if (mode !== 'worn') return;
        app.hidden = true;
        keepTime(dial, false);
        dial.putting = null;
      },
      reducedMotion() ? 0 : WEAR_MS,
    );
    if (live) live.textContent = `Wearing ${f.name}. Tap the screen to go back to the faces.`;
    back.focus({ preventScroll: true });
  };

  const browse = (focus: boolean) => {
    if (mode === 'browse') return;
    cancelAnimationFrame(putFrame);
    mode = 'browse';
    dial.putting = null;
    app.hidden = false;
    screen.classList.remove('is-putting', 'is-worn', 'is-worn-in');
    wornHost.hidden = true;
    keepTime(worn, false);
    keepTime(dial, true);
    render();
    if (focus) put.focus({ preventScroll: true });
  };

  const turnBy = (dir: 1 | -1) => {
    if (n < 2) return;
    browse(false);
    if (anim && Math.sign(anim.to) === dir) {
      queued = Math.max(-3, Math.min(3, queued + dir));
      return;
    }
    if (anim) {
      // The other way during a turn: send the hand back.
      queued = 0;
      const to = anim.to + dir * 360;
      if (Math.abs(to) <= 360) {
        start(to, WIPE_MS / 2);
        return;
      }
    }
    start(dir * 360, WIPE_MS);
  };

  put.addEventListener('click', () => {
    if (mode !== 'browse' || anim || Math.abs(state.turn) >= 1 || !loaded.has(state.idx)) return;
    wear().catch(console.error);
  });
  back.addEventListener('click', () => browse(true));
  back.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') browse(true);
  });

  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-turn]')) {
    b.addEventListener('click', () => turnBy(Number(b.dataset.turn) > 0 ? 1 : -1));
    b.addEventListener('pointerenter', warm, { once: true });
    b.addEventListener('focus', warm, { once: true });
  }

  host.addEventListener('focus', warm);
  host.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      turnBy(e.key === 'ArrowRight' ? 1 : -1);
    }
  });

  // Dragging round the dial. The page keeps vertical scrolling on touch (touch-action: pan-y);
  // when the browser takes a gesture for scrolling, the hand goes back.
  let drag: { id: number; angle: number } | null = null;
  const centre = () => {
    const b = host.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 };
  };
  host.addEventListener('pointerdown', (e) => {
    if (n < 2 || e.button !== 0 || mode !== 'browse') return;
    const c = centre();
    if (Math.hypot(e.clientX - c.x, e.clientY - c.y) > c.r) return;
    warm();
    cancelAnimationFrame(frame);
    if (anim) {
      if (dial.mode === 'fade') {
        state = settle(state, anim.to);
        dial.land();
      }
      anim = null;
    }
    queued = 0;
    dial.mode = 'wipe';
    drag = { id: e.pointerId, angle: clockAngle(c.x, c.y, e.clientX, e.clientY) };
    host.setPointerCapture(e.pointerId);
    host.classList.add('is-turning');
  });
  host.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const c = centre();
    // Near the centre the angle jumps about with every pixel.
    if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < c.r * 0.18) return;
    const a = clockAngle(c.x, c.y, e.clientX, e.clientY);
    // A whole turn during a drag lands on the next face, and the hand starts again from twelve.
    state = add(state, angleDelta(drag.angle, a));
    drag.angle = a;
    render();
  });
  const release = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    host.classList.remove('is-turning');
    const to = e.type === 'pointercancel' ? 0 : snapTarget(state.turn);
    start(to, 140 + Math.abs(to - state.turn) * 1.1);
  };
  host.addEventListener('pointerup', release);
  host.addEventListener('pointercancel', release);

  new IntersectionObserver(([entry]) => {
    const on = !!entry?.isIntersecting;
    keepTime(mode === 'worn' ? worn : dial, on);
  }).observe(screen);
  get(state.idx).then(() => {
    app.hidden = false;
    screen.classList.add('is-app');
    render();
    keepTime(dial, true);
  }, console.error);
}
