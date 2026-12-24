import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'llm-stats',
  name: 'LLM Stats',
  homeUrl: 'https://github.com/JonathanChavezTamales/llm-leaderboard',
  role: 'index',
  kind: 'git',
  // A new source publishes nothing until it is promoted. See SPEC 4.2.
  state: 'shadow',
  // Its open data ends in October 2025. It is kept for what companies said before then.
  cadence: 'monthly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 45,
  upstream: null,
  tiers: ['computational'],
  git: {
    url: 'https://github.com/JonathanChavezTamales/llm-leaderboard.git',
    include: [
      '/data/organizations/*/organization.json',
      '/data/organizations/*/models/*/model.json',
      '/data/organizations/*/models/*/benchmarks.json',
    ],
  },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl: 'https://github.com/JonathanChavezTamales/llm-leaderboard/blob/main/LICENSE.md',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'LLM Stats, github.com/JonathanChavezTamales/llm-leaderboard',
  stores: ['link', 'model', 'model_key', 'organization', 'reported_at', 'score', 'test', 'title'],
});
