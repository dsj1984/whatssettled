import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'conservation-actions',
  name: 'What Works in Conservation 2021',
  homeUrl: 'https://doi.org/10.11647/OBP.0267',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One finished edition of a book. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/conservation-actions/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Stated on the copyright page of the book. We wrote the questions and shortened the summaries',
    checkedAt: '2027-01-01',
  },
  access: {
    // The copy that the distributor of the publisher keeps at the Internet Archive.
    termsUrl: 'https://archive.org/details/c79ca878-a17e-4ca5-929f-3b417bcc8d9c',
    robotsAllowed: true,
    checkedAt: '2027-01-01',
  },
  attribution:
    'Sutherland, W.J., Dicks, L.V., Petrovan, S.O., and Smith, R.K. What Works in Conservation 2021. Cambridge, UK: Open Book Publishers, 2021. https://doi.org/10.11647/OBP.0267',
  stores: [
    'title',
    'agency',
    'agency_id',
    'decided',
    'details',
    'entry',
    'list',
    'quote',
    'subfield',
    'topic',
    'verdict',
    'word',
  ],
});
