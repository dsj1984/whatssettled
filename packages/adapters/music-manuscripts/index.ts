import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Whether a well-known composer wrote the music that an old manuscript puts under that name. RISM marks
 * a name as doubtful, or as wrong and gives the right one. A composer can have set the same words
 * twice, so each question is about the music of the manuscript. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'music-manuscript',
  tier: 'by subject',
  guards: { minRecords: 600, maxChangePct: 10, maxGonePct: 5 },
});
