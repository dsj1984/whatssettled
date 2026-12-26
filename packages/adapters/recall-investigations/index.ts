import { defineTopicLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** The closed defect investigations of the US road safety agency that led to a recall, by the part that
 * failed. That is a decision of an office. It does not prove what caused each failure. */
export const adapter = defineTopicLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'recall-investigation',
  value: 'solved_unspecified',
  guards: { minRecords: 20, maxChangePct: 10, maxGonePct: 5 },
});
