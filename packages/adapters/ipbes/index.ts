import { defineAssessmentAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** The state of nature, by the panel that governments set up for it. */
export const adapter = defineAssessmentAdapter({
  manifest,
  parserVersion: '1',
  grades: {
    'Well established': 'assessed_high',
    'Established but incomplete': 'assessed_medium',
  },
  guards: { minRecords: 28, maxChangePct: 10, maxGonePct: 5 },
});
