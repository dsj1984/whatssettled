import { defineManifest } from '@whatssettled/adapter-kit';

const API = 'https://ssd-api.jpl.nasa.gov/sentry.api';
export const REMOVED = `${API}?removed=1`;

export const manifest = defineManifest({
  id: 'nasa-sentry',
  name: 'NASA’s Sentry list of asteroids',
  homeUrl: 'https://cneos.jpl.nasa.gov/sentry/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'daily',
  minIntervalMs: 2000,
  staleAfterHours: 24 * 4,
  upstream: null,
  tiers: ['empirical'],
  file: { urls: [API, REMOVED] },
  license: {
    spdx: null,
    note: 'Work of the United States government, read through the interface that it offers to programs',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://ssd-api.jpl.nasa.gov/doc/sentry.html',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'NASA/JPL Center for Near Earth Object Studies',
  stores: ['title', 'chance', 'last_seen', 'range', 'removed', 'size_km'],
});
