import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions on cities, families, migration, politics, media and cooperation, as papers call them open. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '1',
  keyPrefix: 'society-question',
  guards: { minRecords: 45, maxChangePct: 10, maxGonePct: 5 },
});
