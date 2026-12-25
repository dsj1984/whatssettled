import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions of astronomy, as papers list them or call them open. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '1',
  keyPrefix: 'astronomy-question',
  guards: { minRecords: 420, maxChangePct: 10, maxGonePct: 5 },
});
