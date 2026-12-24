import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'discarded-theories',
  name: 'Wikipedia’s list of superseded theories',
  homeUrl: 'https://en.wikipedia.org/wiki/Superseded_theories_in_science',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://en.wikipedia.org/wiki/Superseded_theories_in_science' },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, subjects and links. No text is copied',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Wikipedia contributors, “Superseded theories in science”',
  stores: ['title', 'section'],
});
