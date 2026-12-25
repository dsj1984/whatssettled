import { defineReviewAdapter } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Ways of doing research that were themselves tested in experiments: how papers are reviewed,
 * how people are asked to join a trial or to answer a questionnaire. Each review pools the
 * trials of others, and only its own verdicts are read.
 */
export const adapter = defineReviewAdapter({
  manifest,
  parserVersion: '2',
  keyPrefix: 'research-method',
  subfield: 'own:research-on-research',
  guards: { minRecords: 40, maxChangePct: 10, maxGonePct: 5 },
});
