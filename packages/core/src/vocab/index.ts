import { computational } from './computational.ts';
import { empirical } from './empirical.ts';
import { formal } from './formal.ts';

export const TIERS = ['formal', 'computational', 'empirical', 'interpretive'] as const;
export type Tier = (typeof TIERS)[number];

/**
 * Allowed words by tier. They are checked here and not by database constraints,
 * so a new field needs no migration. A tier gets its entry with its first field.
 */
const VOCABULARIES = { formal, computational, empirical } as const satisfies Partial<
  Record<Tier, unknown>
>;

type TierWithVocabulary = keyof typeof VOCABULARIES;
type Vocabulary = (typeof VOCABULARIES)[TierWithVocabulary];
export type PositionValue = Vocabulary['positions'][number];
export type ClaimEffect = Vocabulary['effects'][number];

function hasVocabulary(tier: Tier): tier is TierWithVocabulary {
  return Object.hasOwn(VOCABULARIES, tier);
}

export function vocabularyFor(tier: Tier): Vocabulary {
  if (!hasVocabulary(tier)) {
    throw new Error(
      `The ${tier} tier has no vocabulary yet. Add packages/core/src/vocab/${tier}.ts`,
    );
  }
  return VOCABULARIES[tier];
}

export function isPositionValue(tier: Tier, value: string): value is PositionValue {
  return (vocabularyFor(tier).positions as readonly string[]).includes(value);
}

export function isClaimEffect(tier: Tier, value: string): value is ClaimEffect {
  return (vocabularyFor(tier).effects as readonly string[]).includes(value);
}
