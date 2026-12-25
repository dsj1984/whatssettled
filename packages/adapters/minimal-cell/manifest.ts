import { defineManifest } from '@whatssettled/adapter-kit';

export const PAPER = 'https://doi.org/10.7554/eLife.36842';

export const manifest = defineManifest({
  id: 'minimal-cell',
  name: 'Breuer et al., the genes of a minimal cell',
  homeUrl: PAPER,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Rows of Supplementary file 3 of one finished study, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/minimal-cell/genes', extensions: ['.csv'] },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-25' },
  access: { termsUrl: PAPER, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution: 'Breuer et al., “Essential metabolism for a minimal cell”, eLife, 2019',
  stores: ['title', 'letters', 'needed'],
});
