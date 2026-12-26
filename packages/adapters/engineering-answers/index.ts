import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Engineering questions that agencies of the United States settled by a test, a ruling or a prize. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'engineering-answer',
  guards: { minRecords: 130, maxChangePct: 10, maxGonePct: 5 },
});
