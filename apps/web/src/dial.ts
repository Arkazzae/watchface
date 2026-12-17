// A live dial: draws a face with compose(), as the watch does, on the visitor's local time.
// While turning, the orange hand sweeps round and the next view shows through the wedge behind it,
// as in the watch app. With reduced motion the next view fades in instead.

import { watchData } from '@watchface/core';
import { compose } from '@watchface/render';
import type { View } from '../lib/catalog.ts';
import type { FaceData } from '../lib/site.ts';

export interface Shown {
  data: FaceData;
  view: View;
  images: Record<string, ImageBitmap>;
}

interface Slot extends Shown {
  canvas: HTMLCanvasElement;
  second: number;
}

const HAND = '#e0623a';
const HAND_EDGE = '#141616';
const HUB = '#202323';
/** The app draws its hand around a dial of radius 152; these are its sizes in those units. */
const U = 1 / 152;
/** Room around the dial for the hand's tip, as a share of the radius. */
export const HAND_ROOM = 0.08;

const hour12 = (() => {
  const cycle = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;
  return cycle === 'h11' || cycle === 'h12';
})();

export class Dial {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private cur: Slot | null = null;
  private next: Slot | null = null;
  /** Degrees of the wipe, positive clockwise from twelve. */
  turn = 0;
  /** 0 to 1, how far the next view has faded in (reduced motion). */
  fade = 0;
  mode: 'wipe' | 'fade' = 'wipe';
  /** Draw the hand's short mark at twelve when at rest. */
  restMark = false;
  /** 0 to 1 while the face is being put on: the hand sweeps round and the face lights up behind it. */
  putting: number | null = null;
  private readonly room: number;
  private readonly withHand: boolean;
  readonly host: HTMLElement;

  /**
   * With `room`, the dial leaves space round it for the hand's tip, as in the watch app's browse
   * screen. Without it the face fills the host and the hand is drawn a little shorter.
   */
  constructor(host: HTMLElement, { hand = false, room = hand }: { hand?: boolean; room?: boolean } = {}) {
    this.host = host;
    this.withHand = hand;
    this.room = room ? HAND_ROOM : 0;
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
    return { ...s, canvas: Object.assign(document.createElement('canvas'), { width: size, height: size }), second: -1 };
  }

  show(s: Shown) {
    this.cur = this.slot(s);
    this.next = null;
    this.turn = 0;
    this.fade = 0;
    this.host.classList.add('is-live');
    this.draw();
  }

  /** What the turn reveals; null clears it. */
  setNext(s: Shown | null) {
    if (s === null) this.next = null;
    else if (!this.next || this.next.data !== s.data || this.next.view !== s.view) this.next = this.slot(s);
  }

  /** The turn is complete: the next view becomes the current one. */
  land() {
    if (this.next) this.cur = this.next;
    this.next = null;
    this.turn = 0;
    this.fade = 0;
    this.draw();
  }

  private paint(slot: Slot, now: Date) {
    const second = Math.floor(now.getTime() / 1000);
    if (slot.second === second) return;
    slot.second = second;
    const { face } = slot.data;
    compose(slot.canvas.getContext('2d') as CanvasRenderingContext2D, {
      face,
      meta: slot.data.meta,
      images: slot.images,
      data: watchData(now, { locale: 'en', hour12 }),
      options: slot.view.options,
      ambient: slot.view.ambient,
    });
  }

  draw() {
    const { ctx, canvas } = this;
    const cur = this.cur;
    if (!cur) return;
    const now = new Date();
    const W = canvas.width;
    const c = W / 2;
    const r = c / (1 + this.room);
    ctx.clearRect(0, 0, W, W);
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.clip();
    this.paint(cur, now);
    const putting = this.putting;
    if (putting !== null) {
      ctx.globalAlpha = 0.28;
      ctx.drawImage(cur.canvas, c - r, c - r, 2 * r, 2 * r);
      ctx.globalAlpha = 1;
      this.wedge(c, r, 0, putting * 360);
      ctx.drawImage(cur.canvas, c - r, c - r, 2 * r, 2 * r);
      ctx.restore();
      if (this.withHand) this.hand(c, r, putting * 360, true);
      return;
    }
    ctx.drawImage(cur.canvas, c - r, c - r, 2 * r, 2 * r);
    const next = this.next;
    if (next) {
      this.paint(next, now);
      if (this.mode === 'fade') {
        ctx.globalAlpha = this.fade;
        ctx.drawImage(next.canvas, c - r, c - r, 2 * r, 2 * r);
      } else if (Math.abs(this.turn) > 0.05) {
        const t = this.turn;
        this.wedge(c, r, t > 0 ? 0 : 360 + t, Math.abs(t));
        ctx.drawImage(next.canvas, c - r, c - r, 2 * r, 2 * r);
      }
    }
    ctx.restore();
    if (this.withHand && this.mode === 'wipe') {
      if (Math.abs(this.turn) > 0.3) this.hand(c, r, this.turn, true);
      else if (this.restMark) this.hand(c, r, 0, false);
    }
  }

  /** Clips to the wedge from `from` degrees clockwise over `sweep` degrees. */
  private wedge(c: number, r: number, from: number, sweep: number) {
    const { ctx } = this;
    ctx.beginPath();
    if (sweep >= 359.9) ctx.rect(0, 0, 2 * c, 2 * c);
    else {
      ctx.moveTo(c, c);
      ctx.arc(c, c, r * 1.5, ((from - 90) * Math.PI) / 180, ((from + sweep - 90) * Math.PI) / 180);
      ctx.closePath();
    }
    ctx.clip();
  }

  /** The watch app's hand: full while turning, a short mark at twelve at rest. */
  private hand(c: number, r: number, deg: number, full: boolean) {
    const { ctx } = this;
    // The app's hand reaches 10 units past a dial of 152; without room it stops just inside.
    const k = this.room ? r * U : (r * 0.96) / 162;
    const w = 6 * k;
    const reach = 152 + 10;
    const tail = full ? 20 : -(152 - 20);
    const top = c - reach * k;
    const len = (reach + tail) * k;
    const edge = 1.5 * k;
    const bar = (x: number, y: number, bw: number, bh: number, color: string, alpha = 1) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, bw / 2);
      ctx.fill();
    };
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.translate(-c, -c);
    bar(c - w / 2 - 2 * k, top + 2 * k, w, len, 'rgba(0,0,0,0.67)', 0.6);
    bar(c - w / 2 - edge, top - edge, w + 2 * edge, len + 2 * edge, HAND_EDGE);
    bar(c - w / 2, top, w, len, HAND);
    ctx.restore();
    ctx.globalAlpha = 1;
    if (full) {
      const dot = (rad: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(c, c, rad * k, 0, Math.PI * 2);
        ctx.fill();
      };
      dot(11.5, HAND_EDGE);
      dot(10, HAND);
      dot(4, HUB);
    }
  }
}

/** Redraws every visible dial at the start of each second. */
const ticking = new Set<Dial>();
let timer = 0;

function tick() {
  for (const d of ticking) d.draw();
  timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
}

export function keepTime(d: Dial, on: boolean) {
  if (on) ticking.add(d);
  else ticking.delete(d);
  if (ticking.size && !timer) tick();
  if (!ticking.size && timer) {
    clearTimeout(timer);
    timer = 0;
  }
}
