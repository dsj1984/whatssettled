import { defineManifest } from '@whatssettled/adapter-kit';

const FILES = 'https://www.orphadata.com/data/xml';

export const manifest = defineManifest({
  id: 'orphanet',
  name: 'Orphanet',
  homeUrl: 'https://www.orpha.net/',
  role: 'index',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 3_000,
  timeoutMs: 300_000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // With the genes. `sources.ts` has the other lists that are read.
  file: { url: `${FILES}/en_product6.xml` },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Names and kinds of disease also from Mondo, CC BY 4.0. Approved uses from openFDA, CC0, and from the European Medicines Agency, which allows reuse with credit',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.orphadata.com/legal-notice/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Orphadata, by Orphanet and INSERM. Kinds of disease: Mondo Disease Ontology. Approved medicines: openFDA and the European Medicines Agency',
  stores: [
    'title',
    'genes',
    'in_text',
    'inheritance',
    'kinds',
    'linked_genes',
    'medicines',
    'mondo',
    'names',
    'onset',
    'prevalence',
  ],
});
