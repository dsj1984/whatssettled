import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** When the early manuscripts of the Etymologiae of Isidore of Seville were written, by the catalog of Evina Steinova. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'isidore-manuscript',
  tier: 'by subject',
  speaks: false,
  guards: { minRecords: 480, maxChangePct: 10, maxGonePct: 5 },
});
