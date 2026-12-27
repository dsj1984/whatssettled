import type { Citation, ExplanationBody } from '@whatssettled/core';

type Cited = ExplanationBody['one_line'];

export interface Ref {
  n: number;
  citation: Citation;
}

/** Numbers the sources of a text in the order in which a reader meets them. */
export function numberSources(paragraphs: readonly Cited[], citations: readonly Citation[]) {
  const byId = new Map(citations.map((citation) => [citation.id, citation]));
  const used = [...new Set(paragraphs.flatMap(({ cites }) => cites))].map((id) => {
    const citation = byId.get(id);
    if (!citation) throw new Error(`The text cites ${id}, which it does not list.`);
    return citation;
  });
  const refsOf = ({ cites }: Cited): Ref[] =>
    used.flatMap((citation, i) => (cites.includes(citation.id) ? [{ n: i + 1, citation }] : []));
  return { used, refsOf };
}
