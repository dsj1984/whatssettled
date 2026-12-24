import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'particle-data-group',
  name: 'Particle Data Group',
  homeUrl: 'https://pdg.lbl.gov',
  role: 'registry',
  kind: 'file',
  state: 'shadow',
  // The Review comes out once a year, with corrections in between.
  cadence: 'monthly',
  minIntervalMs: 5000,
  staleAfterHours: 24 * 70,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://pdglive.lbl.gov/' },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The 2026 Review of Particle Physics. Names, groups and ratings are stored',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://pdgapi.lbl.gov/doc/about.html',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'F. Takahashi et al. (Particle Data Group), Int. J. Mod. Phys. A 41, 2630011 (2026)',
  stores: ['title', 'status', 'ascii', 'group', 'other_names'],
});
