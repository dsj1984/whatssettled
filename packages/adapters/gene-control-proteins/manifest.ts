import { defineManifest } from '@whatssettled/adapter-kit';

export const PAPER = 'https://doi.org/10.1038/s41586-026-10798-9';

export const manifest = defineManifest({
  id: 'gene-control-proteins',
  name: 'Codebook, a census of human transcription factors',
  homeUrl: PAPER,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Supplementary Table 14 of one finished study, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/gene-control-proteins/census', extensions: ['.csv'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The column `dna` is ours. It sums up the motifs of Supplementary Data 1',
    checkedAt: '2026-12-25',
  },
  access: { termsUrl: PAPER, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution:
    '“An expanded codebook of human transcription factor DNA-binding specificity”, Nature, 2026',
  stores: ['title', 'assessment', 'dna', 'domain', 'motif'],
});
