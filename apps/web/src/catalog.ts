// Every face in the list runs live on the same time, but only while it is on screen.

import { defaultOptions } from '../lib/catalog.ts';
import { Dial, keepTime } from './dial.ts';
import { faceData, siteFace, viewImages } from './load.ts';

export function initCatalog(root: ParentNode) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const host = e.target as HTMLElement & { dial?: Dial };
        if (e.isIntersecting && !host.dial) {
          const face = siteFace(host.dataset.face ?? '');
          if (!face) continue;
          const dial = new Dial(host);
          host.dial = dial;
          faceData(face)
            .then(async (data) => {
              const view = { options: defaultOptions(data.face), ambient: false };
              dial.show({ data, view, images: await viewImages(data, view, { small: true }) });
              keepTime(dial, true);
            })
            .catch(console.error);
        } else if (host.dial) keepTime(host.dial, e.isIntersecting);
      }
    },
    { rootMargin: '200px 0px' },
  );
  for (const el of root.querySelectorAll<HTMLElement>('[data-catalog-dial]')) io.observe(el);
}
