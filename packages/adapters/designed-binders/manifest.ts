import { defineManifest } from '@whatssettled/adapter-kit';

export const DATASET = 'https://doi.org/10.5281/zenodo.15722219';

export const manifest = defineManifest({
  id: 'designed-binders',
  name: 'Overath et al., tests of proteins designed by computer',
  homeUrl: DATASET,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Counted once from the table of a finished study. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/designed-binders/results', extensions: ['.csv'] },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-25' },
  access: { termsUrl: DATASET, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution:
    'Overath et al., “Predicting Experimental Success in De Novo Binder Design: A Meta-Analysis of 3,766 Experimentally Characterised Binders”, 2025',
  stores: ['title', 'about', 'bound', 'designers'],
});
