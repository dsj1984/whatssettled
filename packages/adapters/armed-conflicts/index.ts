import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** How each war since 1946 ended, and the ones still fought in 2024. An end is not a lasting peace. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'armed-conflict',
  guards: { minRecords: 500, maxChangePct: 10, maxGonePct: 5 },
});
