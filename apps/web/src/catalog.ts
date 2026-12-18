// Every face in the list runs live on the same time, but only while it is on screen.

import { defaultOptions } from '../lib/catalog.ts';
import type { SiteColor, SiteFace } from '../lib/site.ts';
import { Dial, keepTime } from './dial.ts';
import { faceData, siteData, siteFace, viewImages } from './load.ts';

type Thumbnail = HTMLElement & { dial?: Dial };

export async function thumbnail(face: SiteFace | SiteColor) {
  const data = await faceData(face);
  const view = { options: defaultOptions(data.face), ambient: false };
  return { data, view, images: await viewImages(data, view, { small: true }) };
}

/** Reuse the same canvas. Ignore a late response if another color was picked in the meantime. */
export function selectThumbnail(host: Thumbnail, face: SiteFace | SiteColor) {
  host.dataset.face = face.id;
  const link = host.closest('a');
  if (link) link.href = face.href;
  if (!host.dial) return;
  thumbnail(face)
    .then((loaded) => {
      if (host.dataset.face === face.id) host.dial?.show(loaded);
    })
    .catch(console.error);
}

export function initCatalog(root: ParentNode) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const host = e.target as Thumbnail;
        if (e.isIntersecting && !host.dial) {
          const id = host.dataset.face ?? '';
          const face =
            siteFace(id) ??
            siteData()
              .faces.flatMap((f) => f.colors ?? [])
              .find((c) => c.id === id);
          if (!face) continue;
          const dial = new Dial(host);
          host.dial = dial;
          // A fast swipe can hide this page before its images load. Only visibility changes
          // should start or stop ticking.
          keepTime(dial, true);
          selectThumbnail(host, face);
        } else if (host.dial) keepTime(host.dial, e.isIntersecting);
      }
    },
    { rootMargin: '200px 0px' },
  );
  for (const el of root.querySelectorAll<HTMLElement>('[data-catalog-dial]')) io.observe(el);
}
