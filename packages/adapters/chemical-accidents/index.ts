import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** What caused one fire, explosion or toxic leak, by the closed investigations of the US Chemical Safety
 * Board. A cause that the board calls probable or likely is "likely" here. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'chemical-accident',
  guards: { minRecords: 55, maxChangePct: 10, maxGonePct: 5 },
});
