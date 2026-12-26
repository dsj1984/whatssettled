import { defineAssessmentAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** What food does to health, by the panel behind the dietary guidelines of the United States. */
export const adapter = defineAssessmentAdapter({
  manifest,
  parserVersion: '1',
  grades: {
    Strong: 'assessed_high',
    Moderate: 'assessed_medium',
    Limited: 'assessed_low',
    'Grade not assignable': 'stated_open',
  },
  guards: { minRecords: 45, maxChangePct: 10, maxGonePct: 5 },
});
