// Buddy: the night lamp keeper. Its body is a hub, its legs are two faceted watch hands with lume
// inserts, and its antenna is a thin third hand whose counterweight is a lamp. The lamp is the only
// light: it lights Buddy's body, throws a pool on the ground with Buddy's own shadows in it, and
// warms whatever part of the station stands near it.
//
// Each state is one sequence that runs from the start of its action to its resting pose. The
// station is drawn once per state, lit by that state's resting lamp, and text takes the colour of
// the light band it sits in. A tap plays a separate sequence. Its frames cover the figure's
// entire range of motion so that a tap during an action never shows two figures.

import type { FaceArt } from '@watchface/render';
import { c } from '@watchface/render/paint';

type G = CanvasRenderingContext2D;
type Vec = [number, number];
type RGB = [number, number, number];

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const FONT = '"Barlow Semi Condensed"';

/** Buddy stands on the ground line at (gx, gy). L leg length, R hub radius, ANT antenna length. */
const BU = { gx: 240, gy: 388, L: 70, R: 28, ANT: 86, k: 1.22, box: [96, 120, 288, 284] as const };
/** The standing legs' angle from vertical. */
const A0 = Math.asin(18 / BU.L) / RAD;
const COL = {
  teal: [51, 203, 184] as RGB,
  tealShade: [18, 107, 99] as RGB,
  tealDark: [9, 58, 54] as RGB,
  lamp: '#ff7a2e',
  lampDeep: [138, 58, 20] as RGB,
  hot: '#ffe2bd',
  cream: '#f4ecd8',
  pupil: '#061a18',
  mouth: '#082b27',
  // Line art and text by light band: outside, far, near, at the lamp.
  line: ['#2b5853', '#4c8a82', '#c7a07c', '#f0c293'],
  text: ['#b9b1a1', '#d6cdbd', '#eedbc0', '#ffd6a6'],
  time: ['#cfc7b7', '#e2d8c6', '#f3e0c4', '#ffdcb0'],
  done: '#f29a55',
};

const mix = (a: RGB, b: RGB, u: number): RGB => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
const rgb = (a: RGB, al = 1) => `rgba(${a.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')},${al})`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const smooth = (u: number) => u * u * (3 - 2 * u);
const EASE = {
  lin: (u: number) => u,
  io: smooth,
  out: (u: number) => 1 - (1 - u) * (1 - u),
  in: (u: number) => u * u,
};
type Ease = keyof typeof EASE;
type Key = [number, number] | [number, number, Ease];

/** A keyed track: [time, value, easing into this key]. */
function track(t: number, k: Key[]): number {
  const first = k[0] as Key;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < k.length; i++) {
    const [t1, v1, e = 'io'] = k[i] as Key;
    if (t <= t1) {
      const [t0, v0] = k[i - 1] as Key;
      return lerp(v0, v1, EASE[e]((t - t0) / (t1 - t0)));
    }
  }
  return (k[k.length - 1] as Key)[1];
}
/** A quick bump that rises at t0 and falls back over d seconds. */
const bump = (t: number, t0: number, d: number) => (t < t0 || t > t0 + d ? 0 : Math.sin((Math.PI * (t - t0)) / d));
/** A blink: closed at t0 + 0.08 s, open again by t0 + 0.25 s. */
const blink = (t: number, t0: number) =>
  t < t0 || t > t0 + 0.25 ? 1 : t < t0 + 0.08 ? 1 - (t - t0) / 0.08 : t < t0 + 0.12 ? 0 : (t - t0 - 0.12) / 0.13;

// ---- poses. Hub height hy and foot lift are measured up from the ground; x to the right.

type Eye = 'n' | 'w' | 'lid' | 'happy' | 'shut' | 'one';
interface Pose {
  hx: number;
  hy: number;
  sx: number;
  sy: number;
  rot: number;
  dir: number;
  feet: [Vec, Vec];
  ant: number;
  antK: number;
  lamp: number;
  open: number;
  lx: number;
  ly: number;
  eye: Eye;
  mouth: 0 | 'o' | 'smile';
  mo: number;
  sag: number;
  /** Set by the spring: the antenna's angle and curl. */
  antA: number;
  antC: number;
}

const base = (): Pose => ({
  hx: 0,
  hy: 0,
  sx: 1,
  sy: 1,
  rot: 0,
  dir: 0,
  feet: [
    [-18, 0],
    [18, 0],
  ],
  ant: 16,
  antK: 0,
  lamp: 1,
  open: 1,
  lx: 0,
  ly: 0,
  eye: 'n',
  mouth: 0,
  mo: 0,
  sag: 0,
  antA: 0,
  antC: 0,
});
/** The hub sits as high as the rigid legs allow over the planted feet, minus any sag. */
function stand(P: Pose) {
  let h = BU.L;
  for (const [x, l] of P.feet) if (l <= 0) h = Math.min(h, Math.sqrt(Math.max(0, BU.L * BU.L - (x - P.hx) ** 2)));
  P.hy = h - P.sag;
  return P;
}

function idle(t: number) {
  const P = base();
  const b = Math.sin((TAU * t) / 1.5);
  P.sy = 1 + 0.022 * b;
  P.sx = 1 - 0.014 * b;
  const LX: Key[] = [
    [0, 0],
    [1.05, 0],
    [1.28, -1, 'out'],
    [1.8, -1],
    [2.02, 0.85],
    [2.45, 0.85],
    [2.72, 0],
  ];
  P.lx = track(t, LX);
  P.ly = track(t, [
    [0, 0],
    [1.05, 0],
    [1.28, -0.4, 'out'],
    [1.8, -0.4],
    [2.02, 0.15],
    [2.45, 0.15],
    [2.72, 0],
  ]);
  const lag = track(Math.max(0, t - 0.12), LX);
  P.rot = 4 * lag;
  P.hx = 1.6 * lag;
  P.open = Math.min(blink(t, 0.5), blink(t, 2.02));
  return stand(P);
}
/** One step out to the right, turn, two steps left, turn, one step home. Feet never slide. */
const STEPS: [number, number, 0 | 1, number, number, 'in' | 'out' | 'io', number][] = [
  [0.3, 0.75, 0, -18, 54, 'in', 18],
  [1.05, 1.5, 0, 54, -18, 'in', 18],
  [1.5, 1.95, 1, 18, -54, 'out', -18],
  [2.25, 2.7, 1, -54, 18, 'io', -18],
];
function walkHub(t: number) {
  let x = 0;
  for (const [t0, t1, , a, b, e, stance] of STEPS) {
    const m0 = (stance + a) / 2;
    const m1 = (stance + b) / 2;
    if (t >= t1) x = m1;
    else {
      if (t >= t0) {
        const u = (t - t0) / (t1 - t0);
        x = lerp(
          m0,
          m1,
          e === 'in'
            ? 0.5 * EASE.in(u) + 0.5 * u
            : e === 'out'
              ? 0.5 * EASE.out(u) + 0.5 * u
              : 0.6 * smooth(u) + 0.4 * u,
        );
      }
      break;
    }
  }
  return (
    x +
    track(t, [
      [0, 0],
      [0.2, -3, 'out'],
      [0.3, 0, 'in'],
    ])
  );
}
function walk(t: number) {
  const P = base();
  const feet: [Vec, Vec] = [
    [-18, 0],
    [18, 0],
  ];
  for (const [t0, t1, f, a, b] of STEPS) {
    if (t >= t1) feet[f] = [b, 0];
    else if (t >= t0) {
      const u = (t - t0) / (t1 - t0);
      feet[f] = [lerp(a, b, smooth(u)), 9 * Math.sin(Math.PI * u)];
    }
  }
  P.feet = feet;
  P.hx = walkHub(t);
  P.dir = track(t, [
    [0, 0],
    [0.3, 1],
    [0.75, 1],
    [1.05, -1],
    [1.95, -1],
    [2.25, 1],
    [2.7, 1],
    [3.1, 0],
  ]);
  const vx = (walkHub(t + 0.02) - walkHub(t - 0.02)) / 0.04;
  P.rot =
    clamp(vx * 0.075, -7, 7) +
    track(t, [
      [0, 0],
      [0.2, -3, 'out'],
      [0.3, 0],
    ]);
  let land = 0;
  for (const [, t1] of STEPS) land = Math.max(land, bump(t, t1, 0.2));
  land = Math.max(land, 0.6 * bump(t, 0.12, 0.2), 0.5 * bump(t, 2.95, 0.3));
  P.sag = 3 * land;
  P.sy = 1 - 0.07 * land;
  P.sx = 1 + 0.05 * land;
  P.ant = 16 * clamp(P.dir * 1.6 + (Math.abs(P.dir) < 0.05 ? 1 : 0), -1, 1);
  P.lx = 0.7 * P.dir;
  // Blink while the head turns.
  P.open = Math.min(blink(t, 0.82), blink(t, 2.02));
  return stand(P);
}
function heart(t: number) {
  const P = base();
  const b = Math.sin((TAU * t) / 0.5);
  P.sy = 1 + 0.05 * b;
  P.sx = 1 - 0.03 * b;
  P.sag = 1.5 + 1.5 * b;
  P.eye = 'w';
  P.mouth = 'o';
  P.mo = 0.75 + 0.25 * b;
  P.ly = -0.2;
  // The lamp beats: two beats a second.
  const beat = (u: number) => Math.exp(-((((u % 0.5) + 0.5) % 0.5) * 9));
  P.lamp = 1 + 0.32 * beat(t);
  P.ant = 18;
  return stand(P);
}
function tired(t: number) {
  const P = base();
  const b = Math.sin((TAU * t) / 3);
  P.feet = [
    [-24, 0],
    [24, 0],
  ];
  P.sag = 6 + 1.2 * b;
  P.sy = 0.95 + 0.025 * b;
  P.sx = 1.04 - 0.015 * b;
  P.rot = -5;
  P.eye = 'lid';
  P.open = 0.48 + 0.06 * b;
  P.ly = 0.55;
  P.lx = -0.2;
  const slow = t < 2.25 || t > 2.95 ? 1 : t < 2.5 ? 1 - (t - 2.25) / 0.25 : t < 2.7 ? 0 : (t - 2.7) / 0.25;
  P.open *= slow;
  P.ant = 44 - 3 * b;
  P.antK = 0.004;
  P.lamp = track(t, [
    [0, 0.42],
    [1.7, 0.42],
    [1.78, 0.14, 'lin'],
    [1.86, 0.46, 'lin'],
    [1.94, 0.24, 'lin'],
    [2.06, 0.42, 'lin'],
  ]);
  return stand(P);
}
function cheer(t: number) {
  const P = base();
  const air = t > 0.3 && t < 0.85;
  const crouch = track(t, [
    [0, 0],
    [0.25, 1, 'out'],
    [0.3, 0, 'in'],
    [0.85, 0],
    [0.9, 0.8, 'out'],
    [1.05, 0, 'io'],
    [1.3, -0.15],
    [1.5, 0],
  ]);
  if (air) {
    const u = (t - 0.3) / 0.55;
    const h = 36 * (1 - (2 * u - 1) ** 2);
    const a = lerp(A0, 44, Math.sin(Math.PI * u));
    P.hy = BU.L * Math.cos(A0 * RAD) + h;
    const la = lerp(BU.L, BU.L * 0.92, Math.sin(Math.PI * u));
    const fy = P.hy - la * Math.cos(a * RAD);
    P.feet = [
      [-la * Math.sin(a * RAD), fy],
      [la * Math.sin(a * RAD), fy],
    ];
    const st = Math.sin(Math.PI * Math.min(1, u * 1.6));
    P.sy = 1 + 0.13 * st - 0.05 * Math.max(0, u - 0.6);
    P.sx = 1 - 0.09 * st;
  } else {
    P.sag = 7 * crouch;
    stand(P);
    P.sy = 1 - 0.18 * crouch;
    P.sx = 1 + 0.13 * crouch;
  }
  P.eye = t < 0.25 ? 'n' : 'happy';
  P.open = t < 0.25 ? 1 - 0.4 * crouch : 1;
  P.mouth = t > 0.3 ? 'smile' : 0;
  P.lamp = track(t, [
    [0, 1],
    [0.25, 0.9],
    [0.45, 1.55, 'out'],
    [0.9, 1.4],
    [1.4, 1.2],
  ]);
  P.rot = track(t, [
    [0, 0],
    [1.1, 0],
    [1.25, -4],
    [1.45, 3.5],
    [1.65, -1.5],
    [1.8, 0],
  ]);
  P.ant = 16;
  return P;
}
function sleep(t: number) {
  const P = base();
  const b = Math.sin((TAU * t) / 3);
  P.sy = 0.93 + 0.025 * b;
  P.sx = 1.06 - 0.02 * b;
  P.hy = BU.R * P.sy;
  const fx = Math.sqrt(BU.L * BU.L - P.hy * P.hy);
  P.feet = [
    [-fx, 0],
    [fx, 0],
  ];
  P.eye = 'shut';
  P.open = 0;
  // The antenna is let down: it curls over and rests the lamp on the ground beside Buddy.
  P.ant = 22 + 1.5 * b;
  P.antK = 0.03;
  P.lamp = 0.3 + 0.06 * b;
  return P;
}
function tap(t: number) {
  const P = base();
  const air = t > 0.12 && t < 0.46;
  const sq = track(t, [
    [0, 0],
    [0.08, 1, 'out'],
    [0.12, 0],
    [0.46, 0],
    [0.52, 0.7, 'out'],
    [0.7, 0],
    [0.85, -0.12],
    [1, 0],
  ]);
  if (air) {
    const u = (t - 0.12) / 0.34;
    P.hy = BU.L * Math.cos(A0 * RAD) + 16 * (1 - (2 * u - 1) ** 2);
    const fy = P.hy - BU.L * Math.cos(A0 * RAD);
    P.feet = [
      [-18, fy],
      [18, fy],
    ];
    P.sy = 1 + 0.08 * Math.sin(Math.PI * u);
    P.sx = 1 - 0.06 * Math.sin(Math.PI * u);
  } else {
    P.sag = 5 * Math.max(0, sq);
    stand(P);
    P.sy = 1 - 0.12 * sq;
    P.sx = 1 + 0.09 * sq;
  }
  P.eye = t < 0.75 ? 'w' : 'n';
  P.mouth = t < 0.7 ? 'o' : 'smile';
  P.mo = 1;
  P.open = blink(t, 0.95);
  P.lamp = track(t, [
    [0, 1],
    [0.12, 1.4, 'out'],
    [0.5, 1.25],
    [1.2, 1],
  ]);
  P.rot = track(t, [
    [0, 0],
    [0.75, 0],
    [0.85, -4],
    [0.97, 3],
    [1.1, 0],
  ]);
  return P;
}
/** Tapped while asleep: the lamp brightens, one eye opens, then sleep again. */
function stir(t: number) {
  const P = sleep(0);
  const lift = track(t, [
    [0, 0],
    [0.2, 1, 'out'],
    [1, 1],
    [1.4, 0],
  ]);
  P.lamp = 0.3 + 0.5 * lift;
  P.ant = 22 + 6 * lift;
  P.antK = 0.03 - 0.006 * lift;
  P.eye = 'one';
  P.open = track(t, [
    [0, 0],
    [0.25, 0],
    [0.4, 0.7, 'out'],
    [0.95, 0.7],
    [1.15, 0],
  ]);
  P.lx = 0.6;
  P.ly = 0.2;
  P.sy = 0.93 + 0.03 * lift;
  P.hy = BU.R * P.sy;
  return P;
}

interface State {
  fps: number;
  n: number;
  loop: boolean;
  pose: (t: number) => Pose;
}
const STATES = {
  idle: { fps: 12, n: 36, loop: true, pose: idle },
  walk: { fps: 12, n: 42, loop: false, pose: walk },
  heart: { fps: 12, n: 12, loop: true, pose: heart },
  tired: { fps: 12, n: 36, loop: true, pose: tired },
  cheer: { fps: 15, n: 30, loop: false, pose: cheer },
  sleep: { fps: 12, n: 36, loop: true, pose: sleep },
  tap: { fps: 15, n: 18, loop: false, pose: tap },
  stir: { fps: 12, n: 18, loop: false, pose: stir },
} satisfies Record<string, State>;
type StateName = keyof typeof STATES;

/** The antenna is a damped spring driven by the hub's motion: it lags, overshoots and settles. */
function spring(S: State): Vec[] {
  const T = S.n / S.fps;
  const dt = 1 / 240;
  const steps = Math.round(T / dt);
  const reps = S.loop ? 3 : 1;
  const at = (u: number) => S.pose(S.loop ? ((u % T) + T) % T : clamp(u, 0, T));
  const K = (TAU * 2.4) ** 2;
  const C = 2 * 0.2 * TAU * 2.4;
  const G = 0.8 / BU.ANT;
  let P = at(0);
  let th = (P.ant - P.rot) * RAD;
  let w = 0;
  const out: Vec[] = [];
  for (let r = 0; r < reps; r++) {
    for (let i = 0; i < steps; i++) {
      const u = i * dt;
      P = at(u);
      const a = at(u - dt);
      const b = at(u + dt);
      const ax = (b.hx - 2 * P.hx + a.hx) / (dt * dt);
      const ay = (b.hy - 2 * P.hy + a.hy) / (dt * dt);
      const ar = ((b.rot - 2 * P.rot + a.rot) * RAD) / (dt * dt);
      const ph = P.rot * RAD + th;
      const acc = -K * (th - (P.ant - P.rot) * RAD) - C * w - ar + G * (-ax * Math.cos(ph) + ay * Math.sin(ph));
      w += clamp(acc, -4000, 4000) * dt;
      th += w * dt;
      if (r === reps - 1 && i % Math.round(1 / (dt * S.fps)) === 0) out.push([th, w]);
    }
  }
  return out;
}
const seqs = new Map<StateName, { frames: Pose[]; rest: Pose }>();
/** Every frame of a state's motion; a loop rests on its first frame, a one-shot on its last. */
function seq(name: StateName) {
  const known = seqs.get(name);
  if (known) return known;
  const S: State = STATES[name];
  const sp = spring(S);
  const frames: Pose[] = [];
  for (let f = 0; f < S.n; f++) {
    const P = S.pose(f / S.fps);
    const [th, w] = (sp[f] ?? sp[sp.length - 1]) as Vec;
    P.antA = P.rot + th / RAD;
    P.antC = clamp(P.antK - w * 0.0011, -0.012, 0.05);
    frames.push(P);
  }
  const out = { frames, rest: frames[S.loop ? 0 : S.n - 1] as Pose };
  seqs.set(name, out);
  return out;
}

// ---- geometry in face pixels

const hub = (P: Pose): Vec => [BU.gx + P.hx, BU.gy - P.hy];
const foot = (P: Pose, i: 0 | 1): Vec => [BU.gx + P.feet[i][0], BU.gy - P.feet[i][1]];
function antenna(P: Pose) {
  const [x0, y0] = hub(P);
  const pts: Vec[] = [[x0, y0]];
  const n = 24;
  const ds = BU.ANT / n;
  let x = x0;
  let y = y0;
  let a = P.antA * RAD;
  for (let i = 0; i < n; i++) {
    a += (P.antC * ds) / 2;
    x += Math.sin(a) * ds;
    y -= Math.cos(a) * ds;
    a += (P.antC * ds) / 2;
    pts.push([x, y]);
  }
  return { pts, end: [x, y] as Vec, a };
}
const toFace = (p: Vec): Vec => [BU.gx + (p[0] - BU.gx) * BU.k, BU.gy + (p[1] - BU.gy) * BU.k];
const lampAt = (P: Pose) => toFace(antenna(P).end);

/** The lamp's light: stepped bands around the lamp, shrinking as the lamp dims. */
function bands(I: number) {
  const k = 0.5 + 0.5 * Math.min(1.25, I);
  return [215 * k, 150 * k, 92 * k] as const;
}
function level(x: number, y: number, L: Vec, I: number) {
  const d = Math.hypot(x - L[0], y - L[1]);
  const R = bands(I);
  return d < R[2] ? 3 : d < R[1] ? 2 : d < R[0] ? 1 : 0;
}
/** Line art is lit band by band: one stepped radial style, so one stroke per shape. */
function litStyle(g: G, L: Vec, I: number, cols: string[]) {
  const R = bands(I);
  const r0 = R[0];
  const gr = g.createRadialGradient(L[0], L[1], 0, L[0], L[1], r0 + 1);
  const stops: [number, string][] = [
    [0, cols[3] as string],
    [R[2] / r0, cols[3] as string],
    [R[2] / r0, cols[2] as string],
    [R[1] / r0, cols[2] as string],
    [R[1] / r0, cols[1] as string],
    [1, cols[1] as string],
    [1, cols[0] as string],
  ];
  for (const [p, col] of stops) gr.addColorStop(Math.min(1, p), col);
  return gr;
}

// ---- Buddy

function path(g: G, pts: Vec[]) {
  g.beginPath();
  for (const [x, y] of pts) g.lineTo(x, y);
  g.closePath();
}
function leg(g: G, H: Vec, F: Vec, lamp: Vec, I: number, far: boolean, aod: boolean) {
  const dx = F[0] - H[0];
  const dy = F[1] - H[1];
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const w0 = 6.4;
  const w1 = 6.8;
  const m = 0.3;
  const P1: Vec = [H[0] + nx * w0, H[1] + ny * w0];
  const P2: Vec = [H[0] + ux * len * m + nx * w1, H[1] + uy * len * m + ny * w1];
  const Q1: Vec = [H[0] - nx * w0, H[1] - ny * w0];
  const Q2: Vec = [H[0] + ux * len * m - nx * w1, H[1] + uy * len * m - ny * w1];
  const A: Vec = [H[0] + ux * len * m, H[1] + uy * len * m];
  if (aod) {
    path(g, [P1, P2, F, Q2, Q1]);
    g.strokeStyle = rgb(COL.teal, 0.8);
    g.lineWidth = 1.3;
    g.lineJoin = 'round';
    g.stroke();
  } else {
    // A faceted hand: the facet that faces the lamp catches the light.
    const lit = mix(COL.tealShade, COL.teal, clamp(0.35 + 0.6 * I, 0, 1));
    const shade = mix(COL.tealDark, COL.tealShade, clamp(0.4 + 0.5 * I, 0, 1));
    const side = Math.sign((lamp[0] - A[0]) * nx + (lamp[1] - A[1]) * ny) || 1;
    const dim = far ? 0.72 : 1;
    path(g, [H, P1, P2, F, A]);
    g.fillStyle = rgb(mix([0, 0, 0], side > 0 ? lit : shade, dim));
    g.fill();
    path(g, [H, Q1, Q2, F, A]);
    g.fillStyle = rgb(mix([0, 0, 0], side > 0 ? shade : lit, dim));
    g.fill();
  }
  // Lume insert.
  g.beginPath();
  g.moveTo(H[0] + ux * len * 0.44, H[1] + uy * len * 0.44);
  g.lineTo(H[0] + ux * len * 0.74, H[1] + uy * len * 0.74);
  g.strokeStyle = aod ? 'rgba(244,236,216,.55)' : far ? 'rgba(244,236,216,.62)' : 'rgba(244,236,216,.92)';
  g.lineWidth = aod ? 1 : 2.2;
  g.lineCap = 'round';
  g.stroke();
}
function eyes(g: G, P: Pose, aod: boolean, I: number) {
  const d = P.dir;
  const ink = aod ? 'rgba(244,236,216,.7)' : COL.cream;
  for (const side of [-1, 1]) {
    const far = d * side < 0;
    const sx = 1 - 0.32 * Math.abs(d) * (far ? 1 : 0) + 0.06 * Math.abs(d) * (far ? 0 : 1);
    const ex = side * 10.5 * (1 - 0.25 * Math.abs(d)) + d * 7;
    const ey = -3;
    let rx = 5.4 * sx;
    let ry = 7.2;
    g.save();
    g.translate(ex, ey);
    g.lineCap = 'round';
    const closed = (y: number) => {
      g.beginPath();
      g.moveTo(-rx, y);
      g.quadraticCurveTo(0, y + 4.2, rx, y);
      g.strokeStyle = aod ? ink : rgb(COL.tealDark);
      g.lineWidth = aod ? 1.2 : 2.2;
      g.stroke();
    };
    if (P.eye === 'shut' || (P.eye === 'one' && side < 0)) {
      closed(1);
      g.restore();
      continue;
    }
    if (P.eye === 'happy') {
      g.beginPath();
      g.moveTo(-rx, 2);
      g.quadraticCurveTo(0, -7, rx, 2);
      g.strokeStyle = ink;
      g.lineWidth = aod ? 1.2 : 2.8;
      g.stroke();
      g.restore();
      continue;
    }
    const open = P.open;
    if (open < 0.12) {
      closed(1);
      g.restore();
      continue;
    }
    if (P.eye === 'w') {
      rx *= 1.12;
      ry *= 1.1;
    }
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    if (aod) {
      g.strokeStyle = ink;
      g.lineWidth = 1.1;
      g.stroke();
      // The unlit hub keeps Buddy's gaze, even when only the rim is visible.
      g.beginPath();
      g.arc(0, 0, 1.9, 0, TAU);
      g.fillStyle = rgb(COL.teal, 0.6);
      g.fill();
      g.restore();
      continue;
    }
    g.save();
    const tilt = P.eye === 'lid' ? side * 0.22 : 0;
    if (open < 1 || P.eye === 'lid') {
      const top = -ry + 2 * ry * (1 - open);
      g.rotate(tilt);
      g.beginPath();
      g.rect(-rx - 3, top, 2 * rx + 6, 2 * ry + 4);
      g.rotate(-tilt);
      g.clip();
    }
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.fillStyle = rgb(mix([120, 110, 96], [244, 236, 216], clamp(0.55 + 0.45 * I, 0, 1)));
    g.fill();
    const pr = P.eye === 'w' ? 2.3 : 2.9;
    g.beginPath();
    g.arc(P.lx * 2.3 * sx + d * 1.4, P.ly * 2.8, pr, 0, TAU);
    g.fillStyle = COL.pupil;
    g.fill();
    g.beginPath();
    g.arc(P.lx * 2.3 * sx + d * 1.4 + (P.antA > 0 ? 1 : -1), P.ly * 2.8 - 1, 0.95, 0, TAU);
    g.fillStyle = rgb([255, 219, 170], Math.min(1, I));
    g.fill();
    g.restore();
    if (open < 1 || P.eye === 'lid') {
      const top = -ry + 2 * ry * (1 - open);
      const hw = Math.sqrt(Math.max(0, 1 - (top / ry) ** 2)) * rx;
      g.save();
      g.rotate(tilt);
      g.beginPath();
      g.moveTo(-hw - 0.6, top);
      g.lineTo(hw + 0.6, top);
      g.restore();
      g.strokeStyle = rgb(COL.tealDark);
      g.lineWidth = 2;
      g.stroke();
    }
    g.restore();
  }
  if (P.mouth && !aod) {
    g.save();
    g.translate(d * 7, 11.5);
    if (P.mouth === 'o') {
      g.beginPath();
      g.ellipse(0, 0, 2.5, 3.2 * P.mo, 0, 0, TAU);
      g.fillStyle = COL.mouth;
      g.fill();
    } else {
      g.beginPath();
      g.moveTo(-4.5, -1);
      g.quadraticCurveTo(0, 3.5, 4.5, -1);
      g.strokeStyle = COL.mouth;
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.stroke();
    }
    g.restore();
  }
}
function pool(g: G, P: Pose, L: Vec, I: number) {
  const h = BU.gy - L[1];
  if (h < 4 || I <= 0) return;
  const s = clamp(h / 140, 0.45, 1);
  const cx = L[0];
  const cy = BU.gy + 1.5;
  const R = [
    [28, 0.34],
    [48, 0.17],
    [66, 0.075],
  ] as const;
  g.save();
  for (let i = R.length - 1; i >= 0; i--) {
    const [r, a] = R[i] as (typeof R)[number];
    g.beginPath();
    g.ellipse(cx, cy, r * s, r * s * 0.15, 0, 0, TAU);
    g.fillStyle = rgb([255, 138, 61], a * Math.min(1.3, I));
    g.fill();
  }
  // Buddy's own shadows, cast away from the lamp, only where the pool is lit.
  g.beginPath();
  g.ellipse(cx, cy, 66 * s, 66 * s * 0.15, 0, 0, TAU);
  g.clip();
  const proj = (x: number, y: number) => {
    const hy = BU.gy - y;
    if (hy >= h - 2) return x + (x - cx) * 30;
    return cx + ((x - cx) * h) / (h - hy);
  };
  const H = hub(P);
  g.fillStyle = 'rgba(0,0,0,.72)';
  for (const i of [0, 1] as const) {
    const F = foot(P, i);
    if (P.feet[i][1] > 2) continue;
    const sx = proj(H[0], H[1]);
    g.beginPath();
    g.moveTo(F[0], BU.gy);
    g.lineTo(sx, cy + 1.6);
    g.lineTo(sx, cy - 1.6);
    g.closePath();
    g.fill();
  }
  const a = proj(H[0] - BU.R * P.sx, H[1]);
  const b = proj(H[0] + BU.R * P.sx, H[1]);
  g.beginPath();
  g.ellipse((a + b) / 2, cy + 0.5, Math.abs(b - a) / 2, 3.2, 0, 0, TAU);
  g.fill();
  g.restore();
}

interface Look {
  aod?: boolean;
  /** Leave out the pool of light on the ground, or draw only that. */
  pool?: 'without' | 'only';
}
/** Buddy at its scale about the ground point, clipped to its box like the prototype's frames. */
function buddy(g: G, P: Pose, look: Look = {}) {
  g.save();
  g.beginPath();
  g.rect(...BU.box);
  g.clip();
  g.translate(BU.gx, BU.gy);
  g.scale(BU.k, BU.k);
  g.translate(-BU.gx, -BU.gy);
  rig(g, P, look);
  g.restore();
}
function rig(g: G, P: Pose, { aod = false, pool: only }: Look) {
  const H = hub(P);
  const An = antenna(P);
  const L = An.end;
  const I = aod ? 0 : P.lamp;
  if (!aod && only !== 'without') pool(g, P, L, I);
  if (only === 'only') return;
  if (!aod) {
    // The lamp's halo, in two flat steps.
    for (const [r, a] of [
      [21, 0.085],
      [13, 0.2],
    ] as const) {
      g.beginPath();
      g.arc(L[0], L[1], r * Math.min(1.5, 0.75 + 0.35 * I), 0, TAU);
      g.fillStyle = rgb([255, 138, 61], a * Math.min(1.4, I));
      g.fill();
    }
  }
  // Legs behind the hub; in profile the far leg is darker.
  const far = (i: number) => (P.dir > 0.2 ? i === 1 : P.dir < -0.2 ? i === 0 : false);
  for (const i of far(0) ? ([0, 1] as const) : ([1, 0] as const)) leg(g, H, foot(P, i), L, I, far(i), aod);
  // Antenna: a thin needle that tapers towards the lamp.
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const pts = An.pts;
  if (aod) {
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x, y);
    g.strokeStyle = rgb(COL.teal, 0.8);
    g.lineWidth = 1.2;
    g.stroke();
  } else {
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1] as Vec;
      const p1 = pts[i] as Vec;
      g.beginPath();
      g.moveTo(p0[0], p0[1]);
      g.lineTo(p1[0], p1[1]);
      g.strokeStyle = rgb(mix(COL.tealShade, [120, 226, 208], clamp(0.3 + 0.55 * I * (i / pts.length) + 0.15, 0, 1)));
      g.lineWidth = 2.8 - (1.3 * i) / pts.length;
      g.stroke();
    }
  }
  // Hub.
  g.save();
  g.translate(H[0], H[1]);
  g.rotate(P.rot * RAD);
  g.scale(P.sx, P.sy);
  const R = BU.R;
  if (aod) {
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.fillStyle = '#000';
    g.fill();
    g.strokeStyle = rgb(COL.teal, 0.85);
    g.lineWidth = 1.4 / Math.sqrt(P.sx * P.sy);
    g.stroke();
  } else {
    // The lamp's direction in the hub's own frame.
    let lx = L[0] - H[0];
    let ly = L[1] - H[1];
    const ca = Math.cos(-P.rot * RAD);
    const sa = Math.sin(-P.rot * RAD);
    [lx, ly] = [(lx * ca - ly * sa) / P.sx, (lx * sa + ly * ca) / P.sy];
    const dl = Math.hypot(lx, ly) || 1;
    const ux = lx / dl;
    const uy = ly / dl;
    const near = clamp(1.25 - dl / 160, 0.35, 1);
    const lit = mix(COL.tealShade, COL.teal, clamp(0.25 + 0.7 * I * near, 0, 1));
    const shade = mix(COL.tealDark, COL.tealShade, clamp(0.3 + 0.5 * I, 0, 1));
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.fillStyle = rgb(shade);
    g.fill();
    g.save();
    g.clip();
    g.beginPath();
    g.arc(ux * R * 0.36, uy * R * 0.36, R * 1.02, 0, TAU);
    g.fillStyle = rgb(lit);
    g.fill();
    // The hub's cap: an inner ring.
    g.beginPath();
    g.arc(0, 0, R * 0.83, 0, TAU);
    g.strokeStyle = rgb(COL.tealDark, 0.32);
    g.lineWidth = 1.1;
    g.stroke();
    g.restore();
    // Warm rim on the lamp side.
    const a = Math.atan2(uy, ux);
    g.beginPath();
    g.arc(0, 0, R - 1.1, a - 0.95, a + 0.95);
    g.strokeStyle = rgb([255, 196, 150], clamp(0.95 * I * near, 0, 1));
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.stroke();
  }
  eyes(g, P, aod, I);
  g.restore();
  // The lantern's guard follows the tip of the spring, but the flame stays upright.
  g.save();
  g.translate(...L);
  g.rotate(An.a);
  const brass = aod ? '#98603b' : rgb(mix(COL.lampDeep, [255, 201, 125], clamp(I, 0, 1)));
  g.beginPath();
  g.arc(0, -10.6, 2.8, Math.PI, TAU);
  g.strokeStyle = brass;
  g.lineWidth = aod ? 1 : 1.5;
  g.stroke();
  g.beginPath();
  g.moveTo(-7, -6.5);
  g.lineTo(-3, -10);
  g.lineTo(3, -10);
  g.lineTo(7, -6.5);
  g.closePath();
  g.moveTo(-6.2, 8);
  g.lineTo(6.2, 8);
  g.moveTo(-3.5, 10.4);
  g.lineTo(3.5, 10.4);
  g.lineWidth = aod ? 1.1 : 1.9;
  g.strokeStyle = brass;
  g.stroke();
  // A pair of short and long rays on either side respond to the lamp's brightness.
  if (!aod && I > 0.48) {
    const power = clamp((I - 0.48) * 1.5, 0, 1.5);
    g.beginPath();
    for (const sign of [-1, 1]) {
      for (const tilt of [-0.5, 0, 0.5]) {
        const x = sign * Math.cos(tilt);
        const y = Math.sin(tilt);
        const r = 11 + (tilt === 0 ? 7 : 4) * power;
        g.moveTo(x * 11, y * 11);
        g.lineTo(x * r, y * r);
      }
    }
    g.strokeStyle = rgb([255, 171, 82], Math.min(0.95, power));
    g.lineWidth = 1.6;
    g.stroke();
  }
  g.restore();
  g.beginPath();
  g.arc(L[0], L[1], 7.8, 0, TAU);
  g.fillStyle = aod ? '#000' : rgb(mix(COL.tealDark, COL.tealShade, clamp(0.3 + 0.4 * I, 0, 1)));
  g.fill();
  g.strokeStyle = brass;
  g.lineWidth = aod ? 1 : 1.25;
  g.stroke();
  if (!aod) {
    const glass = I >= 1 ? COL.lamp : rgb(mix(COL.lampDeep, [255, 122, 46], clamp(I, 0, 1)));
    g.beginPath();
    g.arc(L[0], L[1], 6.1, 0, TAU);
    g.fillStyle = glass;
    g.fill();
  }
  g.save();
  g.translate(...L);
  const lean = 1 - 2 * Math.sin(An.a);
  const height = aod ? 4 : clamp(1.5 + 3.2 * I, 1.5, 5.7);
  g.beginPath();
  g.moveTo(lean, -height);
  g.bezierCurveTo(lean - 1, 0, 3.3, -1, 3.3, 1.8);
  g.bezierCurveTo(3.3, 5.4, -3.4, 5.4, -3.4, 1.6);
  g.quadraticCurveTo(-3.4, -1, lean, -height);
  g.fillStyle = aod ? '#a64b1b' : I >= 0.5 ? COL.hot : rgb([255, 170, 110], I * 1.6);
  g.fill();
  g.restore();
}

// ---- sequences

/** Half a second of the first pose before the action: the watch shows a play about 0.5 s in. */
const lead = (fps: number) => Math.round(fps / 2);
/**
 * Which frame of the motion each listed frame shows. A loop plays `rounds` times and ends on its
 * first frame, its resting pose; a one-shot ends on its last. Repeated frames share one file.
 */
function order(name: StateName, rounds = 1): number[] {
  const S = STATES[name];
  const hold = Array<number>(lead(S.fps)).fill(0);
  if (!S.loop) return [...hold, ...Array.from({ length: S.n }, (_, i) => i)];
  const round = Array.from({ length: S.n }, (_, i) => (i + 1) % S.n);
  return [...hold, ...Array.from({ length: rounds }, () => round).flat()];
}
function sequence(name: StateName, rounds?: number) {
  const list = order(name, rounds);
  return { frames: list.length, draw: (i: number) => buddy(c, seq(name).frames[list[i] as number] as Pose) };
}

/** Clear the full jump, including the lamp behind the clock. Leave the live step track alone. */
const COVER_ROWS = [BU.box[1], 387] as const;
/** How far the cover reaches past the figure, in face pixels. */
const COVER_GROW = 2;
const covers = new Map<string, HTMLCanvasElement>();
/**
 * The resting lamp's pool over black, opaque wherever any pose of the state draws a pixel.
 */
function cover(rest: StateName): HTMLCanvasElement {
  const key = `${rest}@${c.canvas.width}`;
  const known = covers.get(key);
  if (known) return known;
  const { width: W, height: H } = c.canvas;
  const k = W / 480;
  const layer = (fill: boolean) => {
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = cv.getContext('2d', { willReadFrequently: true }) as G;
    if (fill) {
      g.fillStyle = '#000';
      g.fillRect(0, 0, W, H);
    }
    g.setTransform(k, 0, 0, k, 0, 0);
    if (fill) buddy(g, seq(rest).rest, { pool: 'only' });
    else for (const pose of seq(rest).frames) buddy(g, pose, { pool: 'without' });
    return { cv, g, data: g.getImageData(0, 0, W, H) };
  };
  const figure = layer(false).data.data;
  const under = layer(true);
  const out = under.g.createImageData(W, H);
  const grow = Math.round(COVER_GROW * k);
  const top = COVER_ROWS[0] * k;
  const bottom = COVER_ROWS[1] * k;
  const hit = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (figure[(y * W + x) * 4 + 3]) hit[y * W + x] = 1;
  for (let y = top; y < bottom; y++) {
    for (let x = 0; x < W; x++) {
      let on = false;
      for (let dy = -grow; dy <= grow && !on; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= H) continue;
        for (let dx = -grow; dx <= grow; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < W && hit[yy * W + xx]) {
            on = true;
            break;
          }
        }
      }
      if (!on) continue;
      const i = (y * W + x) * 4;
      out.data.set(under.data.data.subarray(i, i + 3), i);
      out.data[i + 3] = 255;
    }
  }
  under.g.putImageData(out, 0, 0);
  covers.set(key, under.cv);
  return under.cv;
}
/**
 * The reaction to a tap over a state's resting figure. The pool of light under the figure stays
 * as the resting figure throws it, unless `pool` is set: the tired lamp's pool lies off to the
 * side and is dim, so there the reaction adds its own. The last frame is listed twice, as the
 * watch hides a hidden-after part's last frame.
 */
function reaction(name: 'tap' | 'stir', rest: StateName, pool = false) {
  const n = STATES[name].n;
  return {
    frames: n + 1,
    draw: (i: number) => {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(cover(rest), 0, 0);
      c.restore();
      buddy(c, seq(name).frames[Math.min(i, n - 1)] as Pose, pool ? {} : { pool: 'without' });
    },
  };
}

// ---- the station, lit by a state's resting lamp

const light = (st: StateName) => {
  const rest = seq(st).rest;
  return { L: lampAt(rest), I: rest.lamp };
};
const textCol = (x: number, y: number, st: StateName) => {
  const { L, I } = light(st);
  return COL.text[level(x, y, L, I)] as string;
};

/** The ground is the keeper's round: ten lengths, lit as the day's steps come in. */
const TRACK = { x0: 64, x1: 416, y: BU.gy + 1, n: 10, gap: 4 };
const segment = (TRACK.x1 - TRACK.x0 - TRACK.gap * (TRACK.n - 1)) / TRACK.n;
function ground(g: G, style: string | CanvasGradient, lw: number) {
  g.lineCap = 'butt';
  for (let i = 0; i < TRACK.n; i++) {
    const a = TRACK.x0 + i * (segment + TRACK.gap);
    g.beginPath();
    g.moveTo(a, TRACK.y);
    g.lineTo(a + segment, TRACK.y);
    g.strokeStyle = style;
    g.lineWidth = lw;
    g.stroke();
  }
}
/** The goal post at the end of the round. */
function flag(g: G, style: string | CanvasGradient) {
  const { x1, y } = TRACK;
  g.beginPath();
  g.moveTo(x1 + 7, y + 1);
  g.lineTo(x1 + 7, y - 17);
  g.lineTo(x1 + 15, y - 13.5);
  g.lineTo(x1 + 7, y - 10);
  g.strokeStyle = style;
  g.lineWidth = 1.5;
  g.lineJoin = 'round';
  g.stroke();
}
const lit = (g: G, st: StateName) => {
  const { L, I } = light(st);
  return litStyle(g, L, I, COL.line);
};

/** The fuel tank that feeds the lamp, without its fuel. */
const TANK = { w: 26, h: 46 };
const tankTop = BU.gy - 2 - TANK.h;
const slot = { y: tankTop + 7, h: TANK.h - 14 };
function tank(g: G, x: number, st: StateName) {
  const { w, h } = TANK;
  g.save();
  g.lineWidth = 1.6;
  g.strokeStyle = lit(g, st);
  g.lineJoin = 'round';
  g.beginPath();
  g.roundRect(x - w / 2, tankTop, w, h, 6);
  g.stroke();
  g.beginPath();
  g.moveTo(x - 5, tankTop);
  g.lineTo(x - 5, tankTop - 5);
  g.lineTo(x + 5, tankTop - 5);
  g.lineTo(x + 5, tankTop);
  g.stroke();
  g.lineWidth = 1.1;
  g.beginPath();
  g.roundRect(x - 4, slot.y, 8, slot.h, 3);
  g.stroke();
  g.restore();
}
/** Frame zero leaves the tank empty. A 15% charge rounds to four pixels, 16% to five. */
const FUEL = { x: 92, max: slot.h - 3 };
function fuel(height: number) {
  if (!height) return;
  c.beginPath();
  c.roundRect(FUEL.x - 2.2, slot.y + slot.h - 1.5 - height, 4.4, height, 1.6);
  c.fillStyle = height <= 4 ? COL.lamp : rgb(COL.teal, 0.95);
  c.fill();
}
/** A post with a hook: unread letters hang from it. */
const POST = { x: 386, top: BU.gy - 72 };
function post(g: G, st: StateName) {
  const { x, top } = POST;
  g.save();
  g.strokeStyle = lit(g, st);
  g.lineWidth = 1.6;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x, BU.gy - 1);
  g.lineTo(x, top);
  g.lineTo(x - 24, top);
  g.stroke();
  g.restore();
}
function letters(g: G, n: number, st: StateName) {
  const { x, top } = POST;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 0; i < Math.min(n, 3); i++) {
    const ex = x - 31 + i * 4;
    const ey = top + 9 + i * 5;
    if (i === 0) {
      g.beginPath();
      g.moveTo(x - 20, top);
      g.lineTo(x - 20, ey);
      g.strokeStyle = lit(g, st);
      g.lineWidth = 1.1;
      g.stroke();
    }
    g.beginPath();
    g.rect(ex - 11, ey, 22, 15);
    g.fillStyle = '#000';
    g.fill();
    g.strokeStyle = textCol(ex, ey, st);
    g.lineWidth = 1.4;
    g.stroke();
    g.beginPath();
    g.moveTo(ex - 11, ey);
    g.lineTo(ex, ey + 8);
    g.lineTo(ex + 11, ey);
    g.stroke();
  }
  g.restore();
}
function heartIcon(g: G, x: number, y: number, s: number, col: string) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath();
  g.moveTo(0, 7);
  g.bezierCurveTo(-9, 0, -9, -7, -4.5, -7);
  g.bezierCurveTo(-2, -7, -0.5, -5.5, 0, -3.5);
  g.bezierCurveTo(0.5, -5.5, 2, -7, 4.5, -7);
  g.bezierCurveTo(9, -7, 9, 0, 0, 7);
  g.closePath();
  g.strokeStyle = col;
  g.lineWidth = 1.6 / s;
  g.lineJoin = 'round';
  g.stroke();
  // The beat line through it.
  g.beginPath();
  g.moveTo(-7, -1);
  g.lineTo(-3, -1);
  g.lineTo(-1.5, -4);
  g.lineTo(1, 2);
  g.lineTo(2.5, -1);
  g.lineTo(7, -1);
  g.lineWidth = 1.3 / s;
  g.stroke();
  g.restore();
}
/** Weather pictures in frame order; the face picks one from the weather condition and the time of day. */
const SKIES = [
  'cloudy',
  'clearDay',
  'clearNight',
  'partlyDay',
  'partlyNight',
  'fog',
  'rain',
  'snow',
  'storm',
  'wind',
  'sleet',
];
function weatherIcon(g: G, x: number, y: number, sky: string, col: string) {
  const isDay = !sky.endsWith('Night');
  const cond = sky.replace(/Day|Night/, '');
  g.save();
  g.translate(x, y);
  g.strokeStyle = col;
  g.lineWidth = 1.7;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const cloud = (cx: number, cy: number, s: number) => {
    g.beginPath();
    g.moveTo(cx - 14 * s, cy + 8 * s);
    g.arc(cx - 8 * s, cy + 2 * s, 6 * s, Math.PI * 0.5, Math.PI * 1.45);
    g.arc(cx + 1 * s, cy - 3 * s, 9 * s, Math.PI * 1.1, Math.PI * 1.95);
    g.arc(cx + 10 * s, cy + 3 * s, 5 * s, Math.PI * 1.5, Math.PI * 0.5);
    g.closePath();
    g.fillStyle = '#000';
    g.fill();
    g.stroke();
  };
  const sun = (cx: number, cy: number, r: number) => {
    if (isDay) {
      g.beginPath();
      g.arc(cx, cy, r, 0, TAU);
      g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * (r + 3.5), cy + Math.sin(a) * (r + 3.5));
        g.lineTo(cx + Math.cos(a) * (r + 7), cy + Math.sin(a) * (r + 7));
        g.stroke();
      }
    } else {
      g.beginPath();
      g.arc(cx, cy, r + 1, Math.PI * 0.35, Math.PI * 1.65);
      g.arc(cx + r * 0.55, cy - r * 0.15, r * 0.85, Math.PI * 1.45, Math.PI * 0.55, true);
      g.closePath();
      g.stroke();
    }
  };
  if (cond === 'clear') sun(0, 0, 8);
  else if (cond === 'partly') {
    sun(-5, -6, 6.5);
    cloud(4, 4, 0.85);
  } else if (cond === 'fog') {
    for (const [yy, w] of [
      [-6, 16],
      [0, 20],
      [6, 14],
    ] as const) {
      g.beginPath();
      g.moveTo(-w / 2, yy);
      g.lineTo(w / 2, yy);
      g.stroke();
    }
  } else if (cond === 'wind') {
    g.beginPath();
    g.moveTo(-12, -3);
    g.lineTo(3, -3);
    g.arc(3, -7, 4, TAU / 4, -TAU / 2, true);
    g.moveTo(-9, 3);
    g.lineTo(7, 3);
    g.arc(7, 7, 4, -TAU / 4, TAU / 2);
    g.stroke();
  } else {
    cloud(0, -2, 1);
    if (cond === 'rain' || cond === 'sleet') {
      for (const xx of cond === 'rain' ? [-7, 0, 7] : [-7, 7]) {
        g.beginPath();
        g.moveTo(xx + 1.5, 10);
        g.lineTo(xx - 1.5, 16);
        g.stroke();
      }
    }
    if (cond === 'snow' || cond === 'sleet') {
      for (const xx of cond === 'snow' ? [-7, 0, 7] : [0]) {
        g.beginPath();
        g.arc(xx, 13, 1.3, 0, TAU);
        g.fillStyle = col;
        g.fill();
      }
    }
    if (cond === 'storm') {
      g.beginPath();
      g.moveTo(1, 8);
      g.lineTo(-3, 14);
      g.lineTo(2, 14);
      g.lineTo(-2, 20);
      g.stroke();
    }
  }
  g.restore();
}
/** The UV index on its own scale of eleven. Each unit lights one mark. */
function uvScale(k: number) {
  for (let i = 0; i < 11; i++) {
    const x = 246 + i * 7;
    const on = i < k;
    c.beginPath();
    c.moveTo(x, 428);
    c.lineTo(x, on ? 415 : 421);
    c.strokeStyle = on ? COL.done : (COL.line[1] as string);
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.stroke();
  }
}

// ---- clock

/** Digit centres, as the prototype sets four 52 px cells around a 22 px colon. */
const CLOCK = { px: 100, cw: 52, colon: 22, y: 178 };
const DIGIT_CELL: [number, number] = [60, 76];
/** The cell's top edge sits this far above the baseline. */
const DIGIT_TOP = 73;
function digit(color: string, outline: boolean) {
  return (ch: string) => {
    c.font = `700 ${CLOCK.px}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    if (outline) {
      c.strokeStyle = color;
      c.lineWidth = 1.3;
      c.lineJoin = 'round';
      c.strokeText(ch, DIGIT_CELL[0] / 2, DIGIT_TOP);
    } else {
      c.fillStyle = color;
      c.fillText(ch, DIGIT_CELL[0] / 2, DIGIT_TOP);
    }
  };
}
function colon(color: string, outline: boolean) {
  return () => {
    c.save();
    c.translate(240 - DIGIT_CELL[0] / 2, CLOCK.y - 4 - DIGIT_TOP);
    digit(color, outline)(':');
    c.restore();
  };
}

// ---- always on: thin outlines, no light

const DIM_LINE = 'rgba(43,88,83,1)';

// ---- the art

const STATIONS: StateName[] = ['idle', 'walk', 'heart', 'tired', 'cheer', 'sleep'];
/** Rounds a looping state plays when the screen comes on: about three seconds. */
const ROUNDS: Partial<Record<StateName, number>> = { idle: 1, heart: 3, tired: 1, sleep: 1 };
const cap = (s: string) => (s[0] ?? '').toUpperCase() + s.slice(1);

const stateArt: FaceArt['art'] = {};
for (const st of STATIONS) {
  stateArt[st] = sequence(st, ROUNDS[st]);
  stateArt[`tap${cap(st)}`] = st === 'sleep' ? reaction('stir', st) : reaction('tap', st, st === 'tired');
  stateArt[`ground${cap(st)}`] = () => ground(c, lit(c, st), 1.5);
  stateArt[`flag${cap(st)}`] = () => flag(c, lit(c, st));
  stateArt[`calm${cap(st)}`] = () => {
    tank(c, FUEL.x, st);
    post(c, st);
  };
  stateArt[`mail${cap(st)}`] = { frames: 4, draw: (n: number) => letters(c, n, st) };
  stateArt[`body${cap(st)}`] = () => {
    heartIcon(c, 110, 262, 1.75, textCol(108, 264, st));
    tank(c, 394, st);
  };
  stateArt[`sky${cap(st)}`] = {
    frames: SKIES.length,
    draw: (i: number) => {
      c.save();
      c.translate(112, 258);
      c.scale(1.45, 1.45);
      c.translate(-112, -258);
      weatherIcon(c, 112, 258, SKIES[i] as string, textCol(112, 262, st));
      c.restore();
    },
  };
}

/** Time colour per light level, as the prototype picks it from the band at the clock. */
const timeLevel = (st: StateName) => {
  const { L, I } = light(st);
  return level(240, 160, L, I);
};
const LEVELS = [...new Set(STATIONS.map(timeLevel))];

export const art: FaceArt['art'] = {
  ...stateArt,
  flagDone: () => flag(c, COL.done),
  fuel: { frames: FUEL.max + 1, draw: fuel },
  uv: { frames: 12, draw: uvScale },
  ...Object.fromEntries(LEVELS.map((l) => [`colon${l}`, colon(COL.time[l] as string, false)])),
  dimGround: () => ground(c, DIM_LINE, 1),
  dimColon: colon('#b6aea1', true),
  dimBuddy: () => buddy(c, seq('idle').rest, { aod: true }),
  dimSleep: () => buddy(c, seq('sleep').rest, { aod: true }),
};

export const fonts: FaceArt['fonts'] = {
  ...Object.fromEntries(
    LEVELS.map((l) => [
      `time${l}`,
      { cell: DIGIT_CELL, chars: '0123456789', draw: digit(COL.time[l] as string, false) },
    ]),
  ),
  time_dim: { cell: DIGIT_CELL, chars: '0123456789', draw: digit('#b6aea1', true) },
};
