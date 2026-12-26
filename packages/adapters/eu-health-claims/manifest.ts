import { defineManifest } from '@whatssettled/adapter-kit';

const PORTAL = 'https://ec.europa.eu/food/food-feed-portal';
export const REGISTER_URL = `${PORTAL}/backend/api/policy-items?foodDomain=nut&authorisationType=nut_auth`;
export const claimUrl = (code: string) =>
  `${PORTAL}/screen/health-claims/eu-register/details/${code}`;

export const manifest = defineManifest({
  id: 'eu-health-claims',
  name: 'EU Register of Health Claims',
  homeUrl: `${PORTAL}/screen/health-claims/eu-register`,
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 5_000,
  // One file of 20 MB, which the server writes when asked.
  timeoutMs: 180_000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: { url: REGISTER_URL },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://commission.europa.eu/legal-notice_en',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: '© European Union, EU Register of Health Claims',
  stores: ['title', 'claim', 'effect', 'food', 'opinion', 'opinion_url', 'status'],
});
