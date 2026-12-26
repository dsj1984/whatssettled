import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** The best measured solar cell of each kind. A record that a test center measured is confirmed, and one
 * that only its makers measured is not yet. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'solar-cell',
  guards: { minRecords: 80, maxChangePct: 10, maxGonePct: 5 },
});
