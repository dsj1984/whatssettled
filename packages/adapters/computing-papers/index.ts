import { defineQuestionPapers } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Open questions of computing, AI, robotics, statistics and applied mathematics, as papers list them. */
export const adapter = defineQuestionPapers({
  manifest,
  parserVersion: '2',
  keyPrefix: 'computing-question',
  guards: { minRecords: 400, maxChangePct: 10, maxGonePct: 5 },
});
