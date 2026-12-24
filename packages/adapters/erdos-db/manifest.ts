import { defineManifest } from '@whatssettled/adapter-kit';

// Read from git only. The website refuses automated requests, so it is linked
// to and never fetched, and none of its text is stored.
export const manifest = defineManifest({
  id: 'erdos-db',
  name: 'Erdős problems database',
  homeUrl: 'https://github.com/teorth/erdosproblems',
  role: 'registry',
  kind: 'git',
  state: 'live',
  cadence: 'every-run',
  minIntervalMs: 0,
  staleAfterHours: 48,
  upstream: null,
  tiers: ['formal'],
  git: {
    url: 'https://github.com/teorth/erdosproblems.git',
    include: ['/data/problems.yaml'],
    context: [],
  },
  license: { spdx: 'Apache-2.0', note: null, checkedAt: '2026-12-23' },
  access: {
    termsUrl: 'https://github.com/teorth/erdosproblems/blob/main/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-23',
  },
  attribution: 'Erdős problems database contributors',
  stores: [
    'title',
    'comments',
    'formal_note',
    'formal_state',
    'formal_updated',
    'formal_url',
    'informal_note',
    'informal_state',
    'informal_updated',
    'oeis',
    'prize',
    'status',
    'table_row',
    'tags',
  ],
});
