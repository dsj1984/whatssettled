import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'hugging-face',
  name: 'Hugging Face model cards',
  homeUrl: 'https://huggingface.co/datasets/Idavidrein/gpqa',
  role: 'claimant',
  kind: 'json-api',
  // A new source publishes nothing until it is promoted. See SPEC 4.2.
  state: 'shadow',
  cadence: 'daily',
  minIntervalMs: 3000,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['computational'],
  api: {
    baseUrl: 'https://huggingface.co',
    path: '/api/datasets/Idavidrein/gpqa/leaderboard',
    paging: { style: 'none' },
  },
  license: {
    spdx: null,
    note: 'Only names, scores and links are stored, which are facts',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://huggingface.co/terms-of-service',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Hugging Face, huggingface.co',
  stores: ['link', 'model', 'model_key', 'organization', 'reported_at', 'score', 'test', 'title'],
});
