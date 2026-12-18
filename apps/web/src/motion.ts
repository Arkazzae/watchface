const query = window.matchMedia('(prefers-reduced-motion: reduce)');

export const onMotionChange = (listener: () => void) => query.addEventListener('change', listener);

/** Read at the moment of each turn, so a change of the setting applies at once. */
export const reducedMotion = () => query.matches;
