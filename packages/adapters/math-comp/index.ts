import { defineProofLibrary } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/**
 * The library behind the checked proof of the Feit–Thompson theorem. Most of its 15,000 lemmas are
 * small steps, so only the theorems with a name are read. All but four have a page already.
 */
export const adapter = defineProofLibrary({
  manifest,
  parserVersion: '1',
  system: 'Rocq',
  linkTo: ({ file }) => `https://github.com/math-comp/${file}`,
  guards: { minRecords: 20, maxChangePct: 20, maxGonePct: 5 },
});
