import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'physlib-topics',
  name: 'Physlib, the Lean library of physics',
  homeUrl: 'https://github.com/leanprover-community/physlib',
  role: 'registry',
  kind: 'git',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  git: {
    url: 'https://github.com/leanprover-community/physlib',
    include: ['/Physlib/**/*.lean'],
    // Read once. The library changes every day, and a checked proof stays one.
    commit: '272362610c71f9f131cfb2fa6ab7fc03364dd355',
  },
  license: {
    spdx: 'Apache-2.0',
    note: 'Names, links and the first sentences of its descriptions',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://github.com/leanprover-community/physlib/blob/master/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The Physlib contributors',
  stores: ['title', 'folder', 'subject', 'about', 'results'],
});
