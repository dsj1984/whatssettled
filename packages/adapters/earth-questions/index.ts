import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions of the Earth, its seas and air, farming and the environment, as papers list them. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '2',
  keyPrefix: 'earth-question',
  guards: { minRecords: 459, maxChangePct: 10, maxGonePct: 5 },
});
