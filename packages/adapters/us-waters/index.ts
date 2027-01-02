import { defineTopicLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Waters that each state of the US took off its list of polluted waters because they met the standards, by
 * what had polluted them. Left out: waters that left the list for another reason, such as new rules or a
 * mistake, and those that came back. Maine, Vermont, Nebraska, Guam and American Samoa have under five. */
export const adapter = defineTopicLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'us-water',
  value: 'partly_settled',
  guards: { minRecords: 50, maxChangePct: 10, maxGonePct: 5 },
});
