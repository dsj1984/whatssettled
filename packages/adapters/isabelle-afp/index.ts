import { defineProofLibrary } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * Proofs in the Isabelle proof assistant, sent in and reviewed like papers. Of its 1,077 entries,
 * only those about one theorem that mathematicians know by name are read.
 */
export const adapter = defineProofLibrary({
  manifest,
  parserVersion: '1',
  system: 'Isabelle',
  linkTo: ({ item }) => `https://www.isa-afp.org/entries/${item}.html`,
  guards: { minRecords: 120, maxChangePct: 20, maxGonePct: 5 },
});
