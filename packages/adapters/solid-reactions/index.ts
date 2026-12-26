import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Which pairs of solids react when a robot heats them together. A pair reacts when the X-rays show a
 * compound that holds a metal of each, as a candidate where that is under 5% of the sample. A pair of
 * which only one side changed did not react with each other. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'solid-reaction',
  guards: { minRecords: 900, maxChangePct: 10, maxGonePct: 5 },
});
