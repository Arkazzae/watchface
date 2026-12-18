// The home page uses a continuous position measured in screen widths. Both ends are stops.
export const pageInRange = (page: number, count: number) => Math.max(0, Math.min(count - 1, page));

/** A single swipe can reach either neighbour, even if the pointer leaves the watch. */
export function dragPage(start: number, distance: number, width: number, count: number): number {
  const page = Math.round(start);
  return pageInRange(Math.max(page - 1, Math.min(page + 1, start + distance / width)), count);
}

/** A slow drag settles on the nearer face. A short flick (CSS px/ms) commits in its direction. */
export function snapTarget(position: number, velocity: number): number {
  if (velocity > 0.45) return Math.ceil(position);
  if (velocity < -0.45) return Math.floor(position);
  return Math.round(position);
}

/** Cubic easing for layout switches on a face's own page. */
export const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
