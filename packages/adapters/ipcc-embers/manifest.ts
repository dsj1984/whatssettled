import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'ipcc-embers',
  name: 'IPCC risk diagrams ("burning embers")',
  homeUrl: 'https://climrisk.org/cree/',
  role: 'reference',
  kind: 'file',
  state: 'shadow',
  // The next assessment report is due in 2028 or later. Until then there are only corrections.
  cadence: 'monthly',
  // The crawl delay that Zenodo asks for.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 45,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://zenodo.org/records/12626976' },
  license: {
    spdx: 'CC-BY-4.0',
    note: "Its authors confirmed with the IPCC that the data may be shared. The IPCC's own text is not stored",
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://zenodo.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution:
    'Marbaix, P. and others: Climate change risks illustrated by the IPCC "burning embers", doi.org/10.5281/zenodo.12626977. Not an IPCC product',
  stores: ['title', 'theme', 'assessments'],
});
