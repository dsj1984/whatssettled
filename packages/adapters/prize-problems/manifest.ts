import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'prize-problems',
  name: 'Prizes for primes and factors',
  homeUrl: 'https://www.eff.org/awards/coop',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Two finished programs, copied once.
  file: { dir: 'packages/adapters/prize-problems/prizes', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-3.0',
    note: 'Facts only, in our words: the awards of the Electronic Frontier Foundation (CC BY), and the RSA numbers from Wikipedia',
    checkedAt: '2027-01-01',
  },
  access: {
    termsUrl: 'https://www.eff.org/copyright',
    robotsAllowed: true,
    checkedAt: '2027-01-01',
  },
  attribution: 'Electronic Frontier Foundation, and the contributors of Wikipedia',
  stores: ['title', 'facts', 'on', 'question', 'status', 'subfields', 'topic', 'word'],
});
