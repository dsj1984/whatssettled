import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Which measures make roads safer. For laws and programs the answer is the grade that the government gives
 * them. For road design it is a count of the well-rated estimates in its clearinghouse: found when two
 * studies or more agree, likely when only one does, and open when none is clear. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'road-safety',
  guards: { minRecords: 210, maxChangePct: 10, maxGonePct: 5 },
});
