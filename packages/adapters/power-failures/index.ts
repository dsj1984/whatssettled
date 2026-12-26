import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Why the power failed in a large region, by the Wikipedia article about the blackout. A cause that the
 * article only believes, or passes on from a minister, is "likely" here. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'power-failure',
  guards: { minRecords: 33, maxChangePct: 10, maxGonePct: 5 },
});
