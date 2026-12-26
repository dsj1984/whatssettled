import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** What caused one crash, fire, collapse or leak, by the reports of the US National Transportation Safety
 * Board. "Probable cause" is what the law calls each of its findings, so it is no sign of doubt. A cause that
 * the board itself calls likely is "likely" here, and one that it could not determine is open. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'accident-investigation',
  guards: { minRecords: 125, maxChangePct: 10, maxGonePct: 5 },
});
