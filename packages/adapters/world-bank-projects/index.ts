import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Whether World Bank projects reached their goals, as its evaluators rate them. Only subjects that
 * the name of a project states. A rating does not show that the project caused what followed.
 */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'world-bank-project',
  guards: { minRecords: 500, maxChangePct: 10, maxGonePct: 5 },
});
