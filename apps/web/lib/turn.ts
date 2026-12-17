// Turning from one face to the next, as in the watch app: the hand's angle in degrees.
// Past 180 the next face is the one shown, at 360 the turn is complete. The list wraps around.

export interface TurnState {
  /** The face the turn starts from. */
  idx: number;
  /** Degrees, positive towards the next face. */
  turn: number;
  count: number;
}

export const wrap = (i: number, n: number) => ((i % n) + n) % n;

/** Below this the hand is at rest. */
const REST = 0.3;

export function shown({ idx, turn, count }: TurnState): number {
  if (turn >= 180) return wrap(idx + 1, count);
  if (turn <= -180) return wrap(idx - 1, count);
  return idx;
}

/** The face the hand wipes in, or null at rest. */
export function neighbour({ idx, turn, count }: TurnState): number | null {
  if (count < 2 || Math.abs(turn) <= REST) return null;
  return wrap(idx + Math.sign(turn), count);
}

/** Adds degrees; whole turns move on by a face each. */
export function add(s: TurnState, deg: number): TurnState {
  let { idx, turn } = s;
  turn += deg;
  while (turn >= 360) {
    idx++;
    turn -= 360;
  }
  while (turn <= -360) {
    idx--;
    turn += 360;
  }
  return { ...s, idx: wrap(idx, s.count), turn };
}

/** Where a released hand goes: on to the next face past half way, else back. */
export function snapTarget(turn: number): number {
  if (turn >= 180) return 360;
  if (turn <= -180) return -360;
  return 0;
}

/** Lands a turn that reached `to` (0 or a full turn either way). */
export function settle(s: TurnState, to: number): TurnState {
  return { ...s, idx: wrap(s.idx + Math.round(to / 360), s.count), turn: 0 };
}

/** The short way from angle a to angle b, in (-180, 180]. */
export function angleDelta(a: number, b: number): number {
  const d = wrap(b - a, 360);
  return d > 180 ? d - 360 : d;
}

/** Clockwise from twelve o'clock, in degrees, of point (x, y) around (cx, cy). */
export function clockAngle(cx: number, cy: number, x: number, y: number): number {
  return wrap((Math.atan2(x - cx, cy - y) * 180) / Math.PI, 360);
}

/** The watch app's ease: cubic in and out. */
export const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
