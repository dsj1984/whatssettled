import { outsideResults } from './empirical-headline.ts';
import type { Headline, HeadlineInput } from './headline.ts';
import { compareText } from './json.ts';
import { openByLists, settledByLists } from './listed-headline.ts';
import type { StatementClaim } from './statement-claims.ts';

type Rule = [Headline['rule'], string];

/**
 * `reproduced` is somebody else running the same code, test or steps. `replicated` is
 * somebody else getting there in their own way, which says more.
 */
function checkedHeadline({ vector: { reproduced, replicated } }: StatementClaim): Rule {
  const again = outsideResults(reproduced?.entries ?? []);
  const anew = outsideResults(replicated?.entries ?? []);
  const results = new Set([...again, ...anew]);
  if (results.size > 1) return ['C2', 'Reported. Outside checks had different results.'];
  if (results.has('failed')) {
    return ['C3', 'Reported, but an outside check did not get the same result.'];
  }
  if (anew.has('passed')) {
    return ['C4', 'Reported, and an independent attempt got the same result.'];
  }
  if (again.has('passed')) {
    return ['C5', 'Reported, and somebody else ran the same thing and got the same result.'];
  }
  if (results.has('partial')) {
    return ['C6', 'Reported, and an outside check got only part of the result.'];
  }
  if (reproduced || replicated) {
    return ['C7', 'Reported. The only checks we know of are by the people who reported it.'];
  }
  return ['C8', 'Reported. We know of no outside check.'];
}

/**
 * Applies the first matching rule of the second table in SPEC 4.11. The words fit a
 * paper, a test score and a predicted material alike.
 */
export function computationalHeadline(input: HeadlineInput): Headline {
  const [claim] = input.claims.toSorted((a, b) => compareText(a.id, b.id));
  if (!claim) {
    const settled = settledByLists(input.listed, 'C9');
    if (settled) return settled;
    const open = openByLists(input.listed, 'C10');
    if (open) return open;
    return { rule: 'C8', text: 'Reported. We know of no outside check.', best_claim: null };
  }
  const notice = claim.vector.retracted?.entries.at(-1)?.value;
  if (notice === 'retracted') {
    return {
      rule: 'C1',
      text: 'The paper behind this has been retracted.',
      best_claim: claim,
    };
  }
  const [rule, text] = checkedHeadline(claim);
  const concern =
    notice === 'expression_of_concern' ? ' The publisher has warned readers about the paper.' : '';
  return { rule, text: `${text}${concern}`, best_claim: claim };
}
