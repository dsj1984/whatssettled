import { defineManifest } from '@whatssettled/adapter-kit';

export const VARIANTS_URL =
  'https://erepo.clinicalgenome.org/evrepo/api/classifications/all?format=tabbed';

export const manifest = defineManifest({
  id: 'clingen-variants',
  name: 'ClinGen',
  homeUrl: 'https://erepo.clinicalgenome.org/evrepo/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 5_000,
  // The server took three and a half minutes to write the file on 2026-12-26.
  timeoutMs: 600_000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: { url: VARIANTS_URL },
  license: { spdx: 'CC0-1.0', note: null, checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://clinicalgenome.org/docs/terms-of-use/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Clinical Genome Resource (ClinGen), Evidence Repository',
  stores: [
    'title',
    'change',
    'clinvar',
    'date',
    'disease',
    'disease_id',
    'gene',
    'inheritance',
    'kind',
    'panel',
    'verdict',
  ],
});
