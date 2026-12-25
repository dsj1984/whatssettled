import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'fermi-lat',
  name: 'Fermi Large Area Telescope source list',
  homeUrl: 'https://fermi.gsfc.nasa.gov/ssc/data/access/lat/psc/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 5000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  // The page that links to the newest list. The adapter follows that link.
  file: { url: 'https://fermi.gsfc.nasa.gov/ssc/data/access/lat/psc/' },
  license: {
    spdx: null,
    note: 'Free to use with an acknowledgment. Only names, classes and a few measured values are stored',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://fermi.gsfc.nasa.gov/ssc/data/policy/',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'The Fermi-LAT Collaboration and NASA’s Fermi Science Support Center',
  stores: ['title', 'kind', 'object', 'weak_match', 'names', 'position', 'sigma', 'is_flagged'],
});
