import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'museum-paintings',
  name: 'Open collections of the Met and the National Gallery of Art',
  homeUrl: 'https://github.com/metmuseum/openaccess',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  // From the two museums' files of December 2026, copied once.
  file: { dir: 'packages/adapters/museum-paintings/results', extensions: ['.json'] },
  license: {
    spdx: 'CC0-1.0',
    note: 'Both museums give their collection data away under Creative Commons Zero',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://github.com/NationalGalleryOfArt/opendata',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The Metropolitan Museum of Art and the National Gallery of Art, December 2026',
  stores: ['title', 'culture', 'date', 'museum', 'now', 'number', 'painter', 'painting', 'word'],
});
