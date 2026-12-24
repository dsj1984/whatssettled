import type { Headline, HeadlineInput } from './headline.ts';
import { compareText } from './json.ts';
import { listedHeadline } from './listed-headline.ts';
import type { VectorEntry } from './records.ts';
import type { StatementClaim } from './statement-claims.ts';

/** What the studies on record add up to, leaving out those by the people behind the claim. */
export function outsideResults(entries: readonly VectorEntry[]): Set<string> {
  return new Set(entries.filter((entry) => !entry.by_claimant).map((entry) => entry.value));
}

function repeatHeadline(repeats: readonly VectorEntry[]): [Headline['rule'], string] | null {
  const outside = repeats.filter((entry) => !entry.by_claimant);
  const results = outsideResults(repeats);
  const one = outside.length === 1;
  if (results.size > 1) return ['E3', 'Repeat studies of this paper had different results.'];
  if (results.has('failed')) {
    const text = one ? 'a repeat study did not find it' : 'repeat studies did not find it';
    return ['E4', `Reported, but ${text}.`];
  }
  if (results.has('passed')) {
    return ['E5', `Reported, and found again by ${one ? 'a repeat study' : 'repeat studies'}.`];
  }
  if (results.has('partial')) {
    const text = one ? 'a repeat study' : 'repeat studies';
    return ['E10', `Reported, and only partly found again by ${text}.`];
  }
  return null;
}

/**
 * Applies the first matching rule of the table in SPEC 4.11. The words are about
 * the paper, because sources pair a repeat with a paper and not with one finding.
 * Where lists give a verdict, theirs comes first.
 */
export function empiricalHeadline(input: HeadlineInput): Headline {
  const fromLists = listedHeadline(input);
  if (fromLists) return fromLists;
  const [paper]: readonly StatementClaim[] = input.claims.toSorted((a, b) =>
    compareText(a.id, b.id),
  );
  if (!paper) {
    return { rule: 'E9', text: 'Reported. We know of no outside check.', best_claim: null };
  }
  const { replicated, reproduced, retracted } = paper.vector;
  const notice = retracted?.entries.at(-1);
  if (notice?.value === 'retracted') {
    return {
      rule: 'E1',
      text: 'The paper behind this has been retracted.',
      best_claim: paper,
    };
  }
  const concern =
    notice?.value === 'expression_of_concern'
      ? ' The publisher has warned readers about the paper.'
      : '';
  const rerun = outsideResults(reproduced?.entries ?? []);
  const rerunProblem = rerun.has('failed') || rerun.has('partial');

  const repeated = repeatHeadline(replicated?.entries ?? []);
  let [rule, text]: [Headline['rule'], string] = ['E9', 'Reported. We know of no outside check.'];
  if (repeated) {
    [rule, text] = repeated;
    if (rerunProblem) text += ' Running the same data again raised problems.';
  } else if (rerunProblem) {
    [rule, text] = ['E6', 'Reported, but running the same data again raised problems.'];
  } else if (rerun.has('passed')) {
    [rule, text] = [
      'E7',
      'Reported. The same data gives the same result. We know of no repeat with new data.',
    ];
  } else if (replicated || reproduced) {
    [rule, text] = [
      'E11',
      'Reported. The only repeat studies we know of share an author with the paper.',
    ];
  }
  return { rule, text: `${text}${concern}`, best_claim: paper };
}
