import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'marine-species',
  name: 'World Register of Marine Species',
  homeUrl: 'https://www.marinespecies.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once, for a few groups. The register does not want its whole list passed on.
  file: { dir: 'packages/adapters/marine-species/results', extensions: ['.json'] },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://www.marinespecies.org/about.php',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'WoRMS Editorial Board (2026), World Register of Marine Species',
  stores: [
    'title',
    'authority',
    'family',
    'key',
    'kind',
    'name',
    'order',
    'reason',
    'status',
    'updated',
  ],
});
