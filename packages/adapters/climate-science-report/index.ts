import { defineAssessmentAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Weather, water and the sea, by the first volume of the Fourth US National Climate Assessment. Where a
 * key finding has several ratings, the grade is the one of the sentence that answers the question. */
export const adapter = defineAssessmentAdapter({
  manifest,
  parserVersion: '1',
  grades: {
    'Very high confidence': 'assessed_high',
    'High confidence': 'assessed_high',
    'Medium to high confidence': 'assessed_medium',
    'Medium confidence': 'assessed_medium',
    'Low confidence': 'assessed_low',
  },
  guards: { minRecords: 26, maxChangePct: 10, maxGonePct: 5 },
});
