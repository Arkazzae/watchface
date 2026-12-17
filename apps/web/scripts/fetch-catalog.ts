// Saves the live catalog.json from the catalog branch to the given file, for CATALOG_JSON in the
// build. A 404 means nothing is live yet: it saves nothing and the build shows every face.
// Used by the pages workflow; the build itself never reads the network.

import { writeFileSync } from 'node:fs';
import { CATALOG_URL, parseLiveCatalog } from '../lib/catalog.ts';

const out = process.argv[2];
if (!out) throw new Error('usage: fetch-catalog.ts <file>');
const url = `${CATALOG_URL}catalog.json`;
const res = await fetch(url);
if (res.status === 404) {
  console.log(`${url}: not there yet, so the site will show every face.`);
} else if (!res.ok) {
  throw new Error(`${url}: HTTP ${res.status}`);
} else {
  const text = await res.text();
  const live = parseLiveCatalog(text);
  writeFileSync(out, text);
  console.log(`${url}: ${live.size} live faces, saved to ${out}`);
}
