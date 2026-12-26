import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'scheduling-theory',
  name: 'Complexity results for scheduling problems',
  homeUrl: 'https://www.uni-osnabrueck.de/fb6/informatik/knust',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once on 2026-12-26 from tables that were last changed between 1998 and 2006.
  file: { dir: 'packages/adapters/scheduling-theory/tables', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'No license stated. Facts only: formulas, answers and who found them',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: null,
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Peter Brucker and Sigrid Knust, Osnabrück University',
  stores: [
    'title',
    'machines',
    'rules',
    'goal',
    'answer',
    'shown_by',
    'small_numbers',
    'page',
    'on',
  ],
});
