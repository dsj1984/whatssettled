import { defineManifest } from '@whatssettled/adapter-kit';

export const PROPERTIES = 'https://www.minlplib.org/instancedata.csv';
export const STATUSES = 'https://www.minlplib.org/minlplib.solu';

export const manifest = defineManifest({
  id: 'minlplib',
  name: 'MINLPLib',
  homeUrl: 'https://www.minlplib.org/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { urls: [PROPERTIES, STATUSES] },
  license: { spdx: 'CC-BY-4.0', note: 'Stated on every page', checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://www.minlplib.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'MINLPLib, maintained by Stefan Vigerske, minlplib.org',
  stores: [
    'title',
    'application',
    'kind',
    'status',
    'sense',
    'variables',
    'constraints',
    'found',
    'bound',
  ],
});
