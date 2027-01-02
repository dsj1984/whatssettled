import { defineManifest } from '@whatssettled/adapter-kit';

export const TABLE = 'https://doi.org/10.1088/1674-1137/abddae';

export const manifest = defineManifest({
  id: 'near-stable-nuclides',
  name: 'NUBASE2020',
  homeUrl: TABLE,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. The table is an edition that does not change.
  file: { dir: 'packages/adapters/near-stable-nuclides/lists', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-3.0',
    note: 'The license of the article that the table belongs to. The sentences are ours',
    checkedAt: '2027-01-02',
  },
  access: { termsUrl: TABLE, robotsAllowed: true, checkedAt: '2027-01-02' },
  attribution:
    'F.G. Kondev, M. Wang, W.J. Huang, S. Naimi and G. Audi, The NUBASE2020 evaluation of nuclear physics properties, Chinese Physics C 45, 030001 (2021)',
  stores: ['title', 'abundance', 'decay', 'element', 'half_life', 'nuclide', 'symbol'],
});
