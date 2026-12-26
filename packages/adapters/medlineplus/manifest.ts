import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'medlineplus',
  name: 'MedlinePlus',
  homeUrl: 'https://medlineplus.gov/healthtopics.html',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once, because a person has to choose the sentence that answers each question.
  file: { dir: 'packages/adapters/medlineplus/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as works of the United States government. The encyclopedia of MedlinePlus is not, and none of it is used',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://medlineplus.gov/about/using/usingcontent/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'MedlinePlus, National Library of Medicine, with the National Institutes of Health and the Centers for Disease Control and Prevention',
  stores: [
    'cause',
    'cure',
    'in_text',
    'mondo',
    'mondo_name',
    'names',
    'prevent',
    'subfield',
    'title',
    'treat',
    'verdict',
    'wiped_out',
  ],
});
