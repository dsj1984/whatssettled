import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'topp',
  name: 'The Open Problems Project',
  homeUrl: 'https://topp.openproblem.net/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://topp.openproblem.net/problems_by_number' },
  license: {
    spdx: null,
    note: 'No license stated. Titles, the word for the status and links only',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: null,
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'The Open Problems Project, by Demaine, Mitchell and O’Rourke',
  stores: ['title', 'status'],
});
