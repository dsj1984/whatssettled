import type { Headline, HeadlineInput } from './headline.ts';
import { openByLists, settledByLists } from './listed-headline.ts';
import { formatSpan, parseSpan, type Span, yearsBetween, yearsDiffer } from './years.ts';

/**
 * Applies the first matching rule of the interpretive table in SPEC 4.11. It says how
 * far apart the views are, and never which of them is right.
 */
export function interpretiveHeadline(input: HeadlineInput): Headline {
  const settled = settledByLists(input.listed, 'I5');
  if (settled) return settled;
  const open = openByLists(input.listed, 'I6');
  if (open) return open;
  const argued = input.listed.filter(({ value }) => value === 'argued');
  // A list takes its dates from books. The dates of a named author are most likely a copy.
  const named = new Set(argued.filter(({ by_list }) => !by_list).map(({ word }) => word));
  const views = argued.filter(({ by_list, word }) => !by_list || !named.has(word));
  const spans = views.map(({ word }) => parseSpan(word)).filter((span): span is Span => !!span);
  const [first] = spans;
  const headline = (rule: Headline['rule'], text: string): Headline => ({
    rule,
    text,
    best_claim: null,
  });

  if (!first || spans.length < views.length) return headline('I4', 'Scholars have views on this.');
  if (spans.length === 1) return headline('I3', `One source dates this: ${formatSpan(first)}.`);
  const parts = (['start', 'end'] as const).flatMap((edge) => {
    const years = spans.map((span) => span[edge]);
    return yearsDiffer(years) ? [`its ${edge} from ${yearsBetween(years)}`] : [];
  });
  if (parts.length > 0) {
    return headline('I1', `${spans.length} sources differ. They put ${parts.join(', and ')}.`);
  }
  const dates =
    new Set(spans.map(formatSpan)).size === 1
      ? 'the same dates:'
      : 'nearly the same dates, such as';
  return headline('I2', `${spans.length} sources give ${dates} ${formatSpan(first)}.`);
}
