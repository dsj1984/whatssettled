import { defineTopicLists } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** The ingredients of cleaning products that the US environment agency lists as safer, by their use.
 * That is a decision of an office about one use. It does not prove that a chemical is safe. */
export const adapter = defineTopicLists({
  manifest,
  parserVersion: '1',
  keyPrefix: 'safer-chemical',
  value: 'solved_unspecified',
  guards: { minRecords: 15, maxChangePct: 10, maxGonePct: 5 },
});
