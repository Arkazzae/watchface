// A live dial: draws a face with compose(), as the watch does, on the visitor's local time.

import type { FaceDocument, SequenceLayer, Trigger, WatchData } from '@watchface/core';
import { compose } from '@watchface/render';
import { animatedForeground, type View, visibleLayers } from '../lib/catalog.ts';
import { Playback, readingsAt, type Sample } from '../lib/playback.ts';
import type { FaceData } from '../lib/site.ts';
import { sequenceImages } from './load.ts';
import { onMotionChange, reducedMotion } from './motion.ts';

export interface Shown {
  data: FaceData;
  view: View;
  images: Record<string, ImageBitmap>;
  sample?: Sample;
}

interface Slot extends Shown {
  canvas: HTMLCanvasElement;
  second: number;
  readings?: WatchData;
  foreground?: FaceDocument;
  hasSequences: boolean;
}

interface Scene {
  layers: SequenceLayer[];
  images?: Shown['images'];
  playback?: Playback;
}

const hour12 = (() => {
  const cycle = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;
  return cycle === 'h11' || cycle === 'h12';
})();

export class Dial {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private cur: Slot | null = null;
  private next: Slot | null = null;
  private readonly animate: boolean;
  private motion?: HTMLImageElement;
  private sweep = 0;
  private readonly sequences = new Map<string, Promise<Shown['images']>>();
  private scene?: Scene;
  private frame = 0;
  private playing = false;
  onPlayback?: (playback?: Playback) => void;
  fade = 0;
  readonly host: HTMLElement;

  constructor(host: HTMLElement, { animate = false } = {}) {
    this.host = host;
    this.animate = animate;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'live';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    host.append(this.canvas);
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }

  get current(): Shown | null {
    return this.cur;
  }

  private resize() {
    const css = this.host.clientWidth;
    const px = Math.max(1, Math.round(css * Math.min(window.devicePixelRatio || 1, 3)));
    if (this.canvas.width !== px) {
      this.canvas.width = px;
      this.canvas.height = px;
      if (this.cur) this.draw();
    }
  }

  private slot(s: Shown): Slot {
    const size = s.data.face.size;
    const hasSequences =
      this.animate && !s.view.ambient && [...visibleLayers(s.data.face, s.view)].some((l) => l.type === 'sequence');
    return {
      ...s,
      canvas: Object.assign(document.createElement('canvas'), { width: size, height: size }),
      second: -1,
      hasSequences,
    };
  }

  /** Re-evaluate the active branch on each new reading. A new scene wakes once its frames are ready. */
  private selectScene(slot: Slot, readings: WatchData) {
    const layers = [...visibleLayers(slot.data.face, slot.view, readings)].filter((l) => l.type === 'sequence');
    const before = this.scene?.layers;
    if (before && before.length === layers.length && layers.every((layer, i) => layer === before[i])) return;
    const scene: Scene = { layers };
    this.scene = scene;
    this.onPlayback?.();
    if (!layers.length) {
      this.sequences.clear();
      return;
    }
    sequenceImages(slot.data, new Set(layers.map((l) => l.art)), this.sequences)
      .then((images) => {
        if (this.scene !== scene || this.cur !== slot) return;
        scene.images = { ...slot.images, ...images };
        scene.playback = new Playback(layers, slot.data.meta, performance.now());
        this.onPlayback?.(scene.playback);
        this.draw();
      })
      .catch(console.error);
  }

  trigger(event: Trigger) {
    if (!this.scene?.playback || this.next) return;
    this.scene.playback.trigger(event, performance.now());
    this.draw();
  }

  /** Keep a working static dial until the browser has decoded this particular view's background. */
  syncMotion() {
    if (!this.animate) return;
    const slot = this.cur;
    cancelAnimationFrame(this.sweep);
    this.sweep = 0;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.scene = undefined;
    this.onPlayback?.();
    this.playing = !!slot && !slot.view.ambient && ticking.has(this) && !document.hidden && !reducedMotion();
    if (!this.playing || !slot?.hasSequences) this.sequences.clear();
    if (this.motion) {
      this.motion.remove();
      this.motion.removeAttribute('src');
      this.motion = undefined;
      if (slot?.foreground) {
        slot.foreground = undefined;
        slot.second = -1;
        this.draw();
      }
    }
    if (slot?.hasSequences) {
      slot.second = -1;
      this.draw();
    }
    if (!slot || !this.playing) return;
    // Only the large dial needs a continuous sweep. Miniatures use the shared one-second timer.
    const smooth = [...visibleLayers(slot.data.face, slot.view)].some((layer) => {
      if (layer.type === 'hand') return layer.angle.includes('[SECOND_MILLISECOND]');
      return (
        layer.type === 'image' &&
        (layer.frame?.includes('[SECOND_MILLISECOND]') || layer.shift?.some((v) => v.includes('[SECOND_MILLISECOND]')))
      );
    });
    if (smooth) {
      const step = () => {
        this.sweep = requestAnimationFrame(step);
        // A running transition already draws both dials on every frame.
        if (!this.next) this.draw();
      };
      this.sweep = requestAnimationFrame(step);
    }
    if (!slot.data.animationUrl) return;
    const foreground = animatedForeground(slot.data.face, slot.view.ambient);
    if (!foreground) return;
    const image = new Image();
    this.motion = image;
    image.className = 'live';
    image.alt = '';
    image.decoding = 'async';
    image.onload = () => {
      if (this.motion !== image || this.cur !== slot) return;
      this.canvas.before(image);
      slot.foreground = foreground;
      slot.second = -1;
      this.draw();
    };
    image.src = slot.data.animationUrl;
  }

  show(s: Shown) {
    this.cur = this.slot(s);
    this.next = null;
    this.fade = 0;
    this.host.classList.add('is-live');
    this.syncMotion();
    this.draw();
  }

  setNext(s: Shown) {
    // When choices change rapidly, start the next fade from the last visible frame.
    if (this.next && this.cur) {
      this.cur.canvas.getContext('2d')?.drawImage(this.canvas, 0, 0, this.cur.canvas.width, this.cur.canvas.height);
    }
    this.next = this.slot(s);
    this.fade = 0;
  }

  land() {
    if (this.next) this.cur = this.next;
    this.next = null;
    this.fade = 0;
    this.syncMotion();
    this.draw();
  }

  private paint(slot: Slot, now: Date) {
    const second = Math.floor(now.getTime() / 1000);
    const refresh = slot.second !== second;
    if (refresh || !slot.readings) {
      slot.second = second;
      slot.readings = readingsAt(now, hour12, slot.sample);
      if (slot.hasSequences && this.playing && slot === this.cur) this.selectScene(slot, slot.readings);
    } else if (this.sweep) {
      slot.readings.SECOND_MILLISECOND = now.getSeconds() + now.getMilliseconds() / 1000;
    }
    const scene = slot === this.cur ? this.scene : undefined;
    const frame = scene?.playback?.frame(performance.now());
    if (frame?.playing && !this.frame && !this.sweep && !this.next) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.draw(true);
      });
    }
    if (!refresh && !this.sweep && !frame?.changed) return false;
    compose(slot.canvas.getContext('2d') as CanvasRenderingContext2D, {
      face: slot.foreground ?? slot.data.face,
      transparent: !!slot.foreground,
      meta: slot.data.meta,
      images: scene?.images ?? slot.images,
      data: slot.readings,
      options: slot.view.options,
      ambient: slot.view.ambient,
      moment: frame?.moment,
    });
    return true;
  }

  draw(onlyChanges = false) {
    const { ctx, canvas } = this;
    const cur = this.cur;
    if (!cur) return;
    const now = new Date();
    const changed = this.paint(cur, now);
    if (onlyChanges && !changed && !this.next) return;
    const W = canvas.width;
    const c = W / 2;
    ctx.clearRect(0, 0, W, W);
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(cur.canvas, 0, 0, W, W);
    const next = this.next;
    if (next) {
      this.paint(next, now);
      ctx.globalAlpha = this.fade;
      ctx.drawImage(next.canvas, 0, 0, W, W);
    }
    ctx.restore();
  }
}

/** Redraws every visible dial at the start of each second. */
const ticking = new Set<Dial>();
let timer = 0;

function refreshMotion() {
  for (const dial of ticking) dial.syncMotion();
}

onMotionChange(refreshMotion);
document.addEventListener('visibilitychange', refreshMotion);

function tick() {
  for (const d of ticking) d.draw();
  timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
}

export function keepTime(d: Dial, on: boolean) {
  if (ticking.has(d) === on) return;
  if (on) ticking.add(d);
  else ticking.delete(d);
  d.syncMotion();
  if (ticking.size && !timer) tick();
  if (!ticking.size && timer) {
    clearTimeout(timer);
    timer = 0;
  }
}
