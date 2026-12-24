import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'open-quantum',
  name: 'Open Problems in Quantum Mechanics',
  homeUrl: 'https://openquantumproblems.com/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  // One page for each entry, so a full read is about 280 requests.
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://openquantumproblems.com/sitemap.xml' },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl: 'https://openquantumproblems.com/about',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Open Problems in Quantum Mechanics, by Jean-Philippe Bruneton, CC BY 4.0',
  stores: ['title', 'status', 'scope', 'area', 'statement', 'why', 'lean', 'edited'],
});
