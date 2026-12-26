import { defineProofLibrary } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * The library of the Lean proof assistant. Of its 196,000 theorems and lemmas, only those that
 * mathematicians know by name are read.
 */
export const adapter = defineProofLibrary({
  manifest,
  parserVersion: '1',
  system: 'Lean',
  linkTo: ({ item, file }) =>
    `https://leanprover-community.github.io/mathlib4_docs/Mathlib/${file?.replace(/\.lean$/, '.html')}#${encodeURIComponent(item)}`,
  guards: { minRecords: 350, maxChangePct: 20, maxGonePct: 5 },
});
