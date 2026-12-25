import { defineManifest } from '@whatssettled/adapter-kit';

export const RECORDS = 'https://de-crypt.org/decrypt-web/';

export const manifest = defineManifest({
  id: 'historical-ciphers',
  name: 'DECODE',
  homeUrl: `${RECORDS}RecordsList`,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 10_000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  file: { url: `${RECORDS}RecordsList` },
  license: {
    spdx: null,
    note: 'No license stated. Facts and links only: where a document is kept, its year, who wrote it and whether it is read. No picture or text of a document',
    checkedAt: '2026-12-25',
  },
  access: {
    // The site has no robots.txt and no terms, and opens its public records to everybody.
    termsUrl: 'https://de-crypt.org/',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'The DECODE Database of Historical Ciphers and Keys, by the DECRYPT project',
  stores: ['title', 'status', 'place', 'years', 'author', 'pages'],
});
