import { defineManifest } from '@whatssettled/adapter-kit';
import { QUESTIONS } from './names.ts';

export const manifest = defineManifest({
  id: 'long-bets',
  name: 'Long Bets',
  homeUrl: 'https://longbets.org/bets/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 3000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: { urls: Object.keys(QUESTIONS).map((number) => `https://longbets.org/${number}/`) },
  license: {
    spdx: null,
    note: 'No license stated. Facts only: who bet, on which years, and who won. The questions are ours',
    checkedAt: '2026-12-26',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-26' },
  attribution: 'Long Bets, a project of the Long Now Foundation',
  stores: ['title', 'predictor', 'challenger', 'years', 'winner'],
});
