import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Old claims about the climate that measurements have answered, by the list of Skeptical Science. Claims
 * about policy, people or money are left out, and so are answers that the list itself hedges. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'climate-answer',
  guards: { minRecords: 55, maxChangePct: 10, maxGonePct: 5 },
});
