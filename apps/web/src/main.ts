import './style.css';
import { initApp } from './app.ts';
import { initCatalog } from './catalog.ts';
import { initFacePage } from './face-page.ts';
import { initFilter } from './filter.ts';
import { initGuide } from './guide.ts';

const hero = document.querySelector<HTMLElement>('[data-hero]');
if (hero) initApp(hero);
const page = document.querySelector<HTMLElement>('[data-face-page]');
if (page) initFacePage(page);
const catalog = document.querySelector<HTMLElement>('[data-catalog]');
if (catalog) {
  initFilter(catalog);
  initCatalog(catalog);
}
const guide = document.querySelector<HTMLElement>('[data-guide]');
if (guide) initGuide(guide);
