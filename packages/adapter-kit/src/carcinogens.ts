import type { FactsInput } from './facts.ts';
import { type ListedQuestion, listedFacts } from './wikipedia.ts';

export interface Carcinogen
  extends Pick<ListedQuestion, 'title' | 'value' | 'word' | 'url' | 'on' | 'facts'> {
  /** The number of the substance at the Chemical Abstracts Service, or its name without one. */
  readonly substance: string;
  readonly name: string;
}

/** One page for each substance, which every agency that rates it shares. */
export const carcinogenFacts = ({ substance, name, ...said }: Carcinogen): FactsInput =>
  listedFacts({
    ...said,
    key: `carcinogen:${substance}`,
    names: [name],
    label: 'The question',
    question: null,
    // Health, toxicology and mutagenesis.
    subfield: '2307',
    tier: 'empirical',
    article: said.url,
  });
