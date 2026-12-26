import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** What people ask about earthquakes, volcanoes, the ocean and storms, as answered by the public agencies
 * that watch them. Questions about maps, products and safety advice are left out. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '2',
  keyPrefix: 'earth-answer',
  guards: { minRecords: 103, maxChangePct: 10, maxGonePct: 5 },
});
