// The category filter. The build adds it only when the list is long enough to need it.

export function initFilter(root: HTMLElement) {
  const bar = root.querySelector<HTMLElement>('[data-filter]');
  if (!bar) return;
  const items = [...root.querySelectorAll<HTMLElement>('[data-category]')];
  const buttons = [...bar.querySelectorAll<HTMLButtonElement>('button')];
  bar.hidden = false;
  for (const b of buttons) {
    b.addEventListener('click', () => {
      for (const o of buttons) o.setAttribute('aria-pressed', String(o === b));
      for (const i of items) i.hidden = !!b.value && i.dataset.category !== b.value;
    });
  }
}
