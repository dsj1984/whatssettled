import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'openai-math',
  name: 'OpenAI mathematics manuscripts',
  homeUrl: 'https://github.com/openai/math',
  role: 'claimant',
  kind: 'git',
  state: 'live',
  cadence: 'every-run',
  minIntervalMs: 0,
  staleAfterHours: 48,
  upstream: null,
  tiers: ['formal'],
  git: {
    url: 'https://github.com/openai/math',
    include: ['/CONTENTS.md'],
    context: [
      'history.md',
      'lean/docs/*.md',
      'lean/ComparatorChallenges/*.json',
      'lean/ComparatorChallenges/*.lean',
    ],
  },
  license: {
    spdx: 'Apache-2.0',
    note: 'Titles, abstracts, formal statements, scope notes and links are kept. The manuscripts are not copied',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://github.com/openai/math/blob/main/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'OpenAI, openai/math',
  stores: ['title', 'challenges', 'kind', 'limits', 'manuscripts', 'released', 'withdrawn_on'],
});
