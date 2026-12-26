import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Whether climate change made one heatwave, flood, drought or storm worse, by the studies of World Weather
 * Attribution. A study finds a role, finds none, or cannot tell. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'weather-attribution',
  guards: { minRecords: 120, maxChangePct: 10, maxGonePct: 5 },
});
