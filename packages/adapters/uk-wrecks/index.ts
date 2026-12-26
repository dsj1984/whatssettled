import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Named ships whose wreck divers or a camera saw, by the records of the UK Hydrographic Office. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'uk-wreck',
  tier: 'by subject',
  guards: { minRecords: 500, maxChangePct: 10, maxGonePct: 5 },
});
