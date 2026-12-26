import { defineAssessmentAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** What exercise does, by the panel behind the exercise guidelines of the United States. */
export const adapter = defineAssessmentAdapter({
  manifest,
  parserVersion: '1',
  grades: { Strong: 'assessed_high', Moderate: 'assessed_medium', Limited: 'assessed_low' },
  guards: { minRecords: 70, maxChangePct: 10, maxGonePct: 5 },
});
