import { defineManifest } from '@whatssettled/adapter-kit';

const HOME = 'https://model-checking.github.io/verify-rust-std/';

export const manifest = defineManifest({
  id: 'rust-verification',
  name: 'Verify Rust Standard Library',
  homeUrl: HOME,
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { url: `${HOME}print.html` },
  license: {
    spdx: 'Apache-2.0 OR MIT',
    note: 'Names, dates, prizes and who solved them. No text is copied',
    checkedAt: '2026-12-26',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-26' },
  attribution: 'The Verify Rust Standard Library effort',
  stores: ['title', 'status', 'started_on', 'reward', 'solved_by'],
});
