import { defineAssessmentAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** What lead does to people and to nature, from the two tables of verdicts in the assessment. */
export const adapter = defineAssessmentAdapter({
  manifest,
  parserVersion: '1',
  grades: {
    Causal: 'assessed_high',
    'Likely to be causal': 'assessed_medium',
    'Likely causal': 'assessed_medium',
    Suggestive: 'assessed_low',
    Inadequate: 'stated_open',
  },
  guards: { minRecords: 42, maxChangePct: 10, maxGonePct: 5 },
});
