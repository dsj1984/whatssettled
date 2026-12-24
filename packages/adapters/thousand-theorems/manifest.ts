import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'thousand-theorems',
  name: '1000+ theorems',
  homeUrl: 'https://1000-plus.github.io/',
  role: 'reference',
  kind: 'git',
  state: 'live',
  cadence: 'daily',
  minIntervalMs: 0,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['formal'],
  git: {
    url: 'https://github.com/1000-plus/1000-plus.github.io.git',
    include: ['/_thm/*.md'],
    context: [],
  },
  license: { spdx: 'Unlicense', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl: 'https://github.com/1000-plus/1000-plus.github.io/blob/main/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'The contributors to 1000+ theorems',
  stores: ['title', 'article', 'subject', 'formalized'],
});
