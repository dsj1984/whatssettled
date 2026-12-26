import type { FactsInput } from './facts.ts';
import { type ListedQuestion, listedFacts } from './wikipedia.ts';

export interface LiverHarm
  extends Pick<ListedQuestion, 'title' | 'value' | 'word' | 'url' | 'on' | 'facts'> {
  /** The name without the salt, such as `diclofenac` for diclofenac sodium. Part of the key. */
  readonly drug: string;
  readonly name: string;
}

/** One page for each drug or herb, which every list that rates its risk to the liver shares. */
export const liverHarmFacts = ({ drug, name, ...said }: LiverHarm): FactsInput =>
  listedFacts({
    ...said,
    key: `liver-harm:${drug}`,
    names: [name],
    label: 'The question',
    question: null,
    // Toxicology.
    subfield: '3005',
    tier: 'empirical',
    article: said.url,
  });
