import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'solid-reactions',
  name: 'Precursor Genome (A-Lab)',
  homeUrl: 'https://github.com/lauren-walters/precursor-genome',
  role: 'claimant',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One file of finished experiments, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/solid-reactions/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The results are theirs and shortened by us. The questions are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://github.com/lauren-walters/precursor-genome/blob/main/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Walters, McDermott, Rendy, Fei and Ceder, Precursor Genome, Lawrence Berkeley National Laboratory, 2026, doi.org/10.5281/zenodo.21285545',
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
