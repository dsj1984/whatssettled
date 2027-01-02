import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'us-supreme-court',
  name: 'Supreme Court of the United States',
  homeUrl: 'https://www.supremecourt.gov/opinions/opinions.aspx',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // robots.txt asks for one second.
  minIntervalMs: 3_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://www.supremecourt.gov/opinions/slipopinion' },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2027-01-02',
  },
  access: {
    termsUrl: 'https://www.supremecourt.gov/policies/web_policies_and_notices.aspx',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution: 'Supreme Court of the United States',
  stores: ['title', 'argued', 'case', 'decided', 'docket', 'holding'],
});
