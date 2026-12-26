import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Who wrote a text, whether a verse belongs to it and whether a document is real. By Wikipedia's
 * articles, in our words. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'doubtful-text',
  tier: 'by subject',
  speaks: false,
  guards: { minRecords: 120, maxChangePct: 10, maxGonePct: 5 },
});
