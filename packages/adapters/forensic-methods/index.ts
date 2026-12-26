import { defineAnswerLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Whether the methods of crime laboratories do what they claim, by four reviews of the US government. */
export const adapter = defineAnswerLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'forensic-method',
  guards: { minRecords: 18, maxChangePct: 10, maxGonePct: 5 },
});
