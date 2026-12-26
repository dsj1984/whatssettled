import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions of the Earth, its seas and air, farming and the environment, as papers list them. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '1',
  keyPrefix: 'earth-question',
  guards: { minRecords: 450, maxChangePct: 10, maxGonePct: 5 },
});
