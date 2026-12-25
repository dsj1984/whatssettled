import { defineManifest } from '@whatssettled/adapter-kit';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';
export const ELEMENTS = 'List_of_misidentified_chemical_elements';
export const MOLECULES = 'List_of_interstellar_and_circumstellar_molecules';

export const manifest = defineManifest({
  id: 'chemistry-lists',
  name: 'Wikipedia’s chemistry lists',
  homeUrl: ARTICLES + ELEMENTS,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { urls: [ARTICLES + ELEMENTS, ARTICLES + MOLECULES] },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, years, people and links. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'Wikipedia contributors, its lists of misidentified elements and of molecules in space',
  stores: ['title', 'list', 'year', 'claimed_by', 'really', 'formula'],
});
