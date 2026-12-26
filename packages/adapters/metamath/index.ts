import { defineProofLibrary } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Proofs from the axioms of set theory, in steps so small that a short program can check them.
 * Of its 48,000 theorems, only those that mathematicians know by name are read.
 */
export const adapter = defineProofLibrary({
  manifest,
  parserVersion: '1',
  system: 'Metamath',
  linkTo: ({ item }) => `https://us.metamath.org/mpeuni/${item}.html`,
  guards: { minRecords: 70, maxChangePct: 20, maxGonePct: 5 },
});
