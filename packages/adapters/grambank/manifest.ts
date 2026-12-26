import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'grambank',
  name: 'Grambank',
  homeUrl: 'https://grambank.clld.org/',
  role: 'registry',
  kind: 'git',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 0,
  staleAfterHours: 400,
  upstream: null,
  tiers: ['empirical'],
  git: {
    url: 'https://github.com/grambank/grambank',
    include: ['/cldf/values.csv'],
    context: ['cldf/parameters.csv', 'cldf/languages.csv', 'cldf/codes.csv'],
  },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://github.com/grambank/grambank/blob/master/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Skirgård et al., Grambank',
  stores: ['title', 'subject', 'question', 'about', 'answers'],
});
