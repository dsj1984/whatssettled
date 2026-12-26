import { defineProofLibrary } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * The proof assistant that checked the Kepler conjecture. `thousand-theorems` names its best known
 * proofs already, so only theorems on Fourier series that it lacks are read here.
 */
export const adapter = defineProofLibrary({
  manifest,
  parserVersion: '1',
  system: 'HOL Light',
  linkTo: ({ file }) => `https://github.com/jrh13/hol-light/blob/master/${file}`,
  guards: { minRecords: 5, maxChangePct: 20, maxGonePct: 5 },
});
