import { defineManifest } from '@whatssettled/adapter-kit';

export const GARDEN = 'https://www.openproblemgarden.org';

export const manifest = defineManifest({
  id: 'open-problem-garden',
  name: 'Open Problem Garden',
  homeUrl: `${GARDEN}/`,
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Few entries of the Garden are kept up, so each one here was checked against newer papers and copied once.
  file: { dir: 'packages/adapters/open-problem-garden/questions', extensions: ['.yaml'] },
  license: {
    spdx: 'GFDL-1.2-or-later',
    note: 'Facts only: which questions are listed, and links. The questions are in our words, and no text is copied',
    checkedAt: '2026-12-29',
  },
  access: {
    termsUrl: `${GARDEN}/robots.txt`,
    robotsAllowed: true,
    checkedAt: '2026-12-29',
  },
  attribution: 'The contributors of the Open Problem Garden, and the papers that each page links',
  stores: ['title', 'asked', 'claim', 'names', 'papers', 'question', 'status', 'subfields'],
});
