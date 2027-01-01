import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'workshop-problems',
  name: 'Problem lists of workshops and conferences',
  homeUrl: 'https://aimath.org/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Links go to an archived copy: the site has no valid certificate, so a browser warns about it.
  // The lists are rarely kept up, so each problem was checked against newer papers and copied once.
  file: { dir: 'packages/adapters/workshop-problems/lists', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-SA-3.0',
    note: 'The problems of the American Institute of Mathematics, quoted. The collections on arXiv are CC BY 4.0. From the Conference on Learning Theory only titles, names and links are kept. The titles of the pages are in our words',
    checkedAt: '2027-01-01',
  },
  access: {
    termsUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    robotsAllowed: true,
    checkedAt: '2027-01-01',
  },
  attribution: 'The American Institute of Mathematics, and the authors of each list and problem',
  stores: [
    'title',
    'asked_by',
    'claim',
    'license',
    'list',
    'names',
    'note',
    'papers',
    'quote',
    'status',
    'subfields',
  ],
});
