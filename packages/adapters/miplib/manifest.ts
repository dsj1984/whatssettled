import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'miplib',
  name: 'MIPLIB 2017',
  homeUrl: 'https://miplib.zib.de/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://miplib.zib.de/tag_collection.html' },
  license: {
    spdx: null,
    note: 'No license stated. Facts only: names, sizes, the status and the best value',
    checkedAt: '2026-12-26',
  },
  // The site has no robots.txt. It answers that address with its home page.
  access: { termsUrl: 'https://miplib.zib.de/', robotsAllowed: true, checkedAt: '2026-12-26' },
  attribution: 'MIPLIB 2017, the Mixed Integer Programming Library, miplib.zib.de',
  stores: ['title', 'status', 'variables', 'constraints', 'submitter', 'group', 'objective'],
});
