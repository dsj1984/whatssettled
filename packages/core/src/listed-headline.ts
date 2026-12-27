import type { Headline, HeadlineInput, Listed } from './headline.ts';
import { dissentSentence, listNames } from './names.ts';
import type { VerdictKind } from './verdict-kinds.ts';

/** How a sentence reports each word. The order is the one they are named in. */
const SAYS = {
  reported: 'reported',
  confirmed: 'confirmed',
  refuted: 'refuted',
  retracted: 'retracted',
  not_replicated: 'not found',
  unlikely: 'unlikely',
  disputed: 'disputed',
  mixed: 'mixed results',
} as const;
type Word = keyof typeof SAYS;

const CONFIDENCE = {
  assessed_high: 'high',
  assessed_medium: 'medium',
  assessed_low: 'low',
} as const;

/** What a regulator did with an early approval. None of them says that a drug works or fails. */
const APPROVALS = [
  ['approval_withdrawn', 'E21', 'The approval was later withdrawn'],
  ['benefit_verified', 'E20', 'The required trials later confirmed a benefit'],
  ['approved_early', 'E19', 'The trials that must confirm a benefit are not finished'],
] as const;

/** What a reference work says about a question that is no longer open. */
const SETTLED = [
  ['discarded', 'E23', 'Discarded by science'],
  ['solved_unspecified', 'E22', 'Settled'],
] as const;

/** Whether a disease can be cured, and whether a medicine for it is approved. */
const OF_DISEASE: Readonly<
  Partial<Record<VerdictKind, Readonly<Record<string, readonly [Headline['rule'], string]>>>>
> = {
  cure: {
    solved_unspecified: ['E34', 'Wiped out, according to'],
    confirmed: ['E35', 'Can be cured, according to'],
    mixed: ['E36', 'Can be cured in some cases, according to'],
    stated_open: ['E37', 'No cure yet, according to'],
    candidate: ['E40', 'Most people get better, according to'],
    reported: ['E41', 'Can be treated, according to'],
  },
  medicine: {
    confirmed: ['E38', 'A medicine for it is approved, according to'],
    stated_open: ['E39', 'We found no approved medicine for it on the list of'],
  },
};

/** What a yes and a no are called where they rest on more than a list. */
const OF_KIND: Readonly<
  Partial<Record<VerdictKind, Readonly<Record<string, readonly [Headline['rule'], string]>>>>
> = {
  evidence: { confirmed: ['E26', 'Supported by the evidence, according to'] },
  advice: {
    confirmed: ['E28', 'Recommended by'],
    candidate: ['E42', 'Weakly recommended by'],
    disputed: ['E43', 'Weakly advised against by'],
    not_replicated: ['E29', 'Advised against by'],
  },
  answer: { not_replicated: ['E46', 'No, according to'] },
  regulator: { confirmed: ['E30', 'Approved by'], refuted: ['E31', 'Rejected by'] },
};

/** What the sources that say this rest on, or null when they differ or only keep lists. */
function kindBehind(listed: readonly Listed[], value: string): VerdictKind | null {
  const kinds = new Set(listed.filter((each) => each.value === value).map(({ kind }) => kind));
  const [kind] = kinds;
  return kinds.size === 1 ? (kind ?? null) : null;
}

function namesFor(listed: readonly Listed[], value: string): string[] {
  return [...new Set(listed.filter((each) => each.value === value).map(({ name }) => name))].sort();
}

const differsFrom =
  (one: Listed) =>
  ({ value }: Listed): boolean =>
    value !== one.value;

/** Longer words of a source would make the sentence hard to read. */
const LONGEST_QUOTE = 60;

/** A capital inside a sentence would look like a quote. A name such as DNA keeps its own. */
const uncapitalize = (text: string): string =>
  text.replace(/^[A-Z](?=[a-z ])/, (letter) => letter.toLowerCase());

/**
 * Two sources, each in its own words. Ours can mislead: a list of animals does not
 * refute one, it calls it a subspecies. Null when it takes more than two short quotes.
 */
function inOwnWords(listed: readonly Listed[], order: readonly string[]): string | null {
  if (listed.length !== 2 || listed.some(({ word }) => word.length > LONGEST_QUOTE)) return null;
  const quotes = listed
    .toSorted((a, b) => order.indexOf(a.value) - order.indexOf(b.value))
    .map(
      ({ name, word, described }) => `${name} says ${described ? uncapitalize(word) : `“${word}”`}`,
    );
  return `Sources disagree. ${quotes.join(', and ')}.`;
}

/** What the rest say beside a source that calls it unlikely, which nobody has ruled out. */
function othersOn(listed: readonly Listed[]): string {
  const some = namesFor(listed, 'candidate');
  const open = namesFor(listed, 'stated_open');
  return [
    some.length > 0 ? ` There is some evidence for it, according to ${listNames(some)}.` : '',
    open.length > 0 ? ` Too little evidence to say, according to ${listNames(open)}.` : '',
  ].join('');
}

/** Null when no reference work says that the question is settled. */
export function settledByLists(listed: readonly Listed[], rule: Headline['rule']): Headline | null {
  const names = namesFor(listed, 'solved_unspecified');
  if (names.length === 0) return null;
  return { rule, text: `Settled, according to ${listNames(names)}.`, best_claim: null };
}

/** Null when no list names it as an open question. */
export function openByLists(listed: readonly Listed[], rule: Headline['rule']): Headline | null {
  const names = namesFor(listed, 'stated_open');
  if (names.length === 0) return null;
  const kind = kindBehind(listed, 'stated_open');
  if (kind !== null && kind !== 'answer') {
    const text = `Too little evidence to say, according to ${listNames(names)}.`;
    return { rule: 'E32', text, best_claim: null };
  }
  const text = `Listed as open by ${listNames(names)}. We have not checked whether it still is.`;
  return { rule, text, best_claim: null };
}

/**
 * Applies the first matching rule for a page that rests on what lists say, and not on
 * a paper of our own. SPEC 4.11. Null when no list gives a verdict.
 */
export function listedHeadline({
  listed,
  dissent,
}: Pick<HeadlineInput, 'listed' | 'dissent'>): Headline | null {
  const by = (value: string) => namesFor(listed, value);
  const headline = (rule: Headline['rule'], text: string): Headline => ({
    rule,
    text: `${text}${dissentSentence(dissent)}`,
    best_claim: null,
  });

  const [first] = listed;
  const ofDisease = first?.kind ? OF_DISEASE[first.kind]?.[first.value] : undefined;
  if (first && ofDisease && kindBehind(listed, first.value) && !listed.some(differsFrom(first))) {
    const [rule, says] = ofDisease;
    const more = rule === 'E41' ? ' We found no clear statement about a cure.' : '';
    return headline(rule, `${says} ${listNames(by(first.value))}.${more}`);
  }

  for (const [value, rule, then] of APPROVALS) {
    if (by(value).length > 0) {
      return headline(rule, `Approved early. ${then}, according to ${listNames(by(value))}.`);
    }
  }

  const said = (Object.keys(SAYS) as Word[]).filter((word) => by(word).length > 0);
  const doubts = said.filter((word) => word !== 'confirmed' && word !== 'reported');
  // A report nobody could repeat is no disagreement between lists. A denied one is.
  const denied = doubts.includes('refuted') || doubts.includes('disputed');
  const isOpposed = said.includes('confirmed')
    ? doubts.length > 0
    : said.includes('reported') && denied;
  if (isOpposed) {
    const quoted = inOwnWords(listed, said);
    if (quoted) return { rule: 'E13', text: quoted, best_claim: null };
    const parts = said.map((word) => {
      const names = by(word);
      return `${listNames(names)} ${names.length === 1 ? 'says' : 'say'} ${SAYS[word]}`;
    });
    const last = parts.pop();
    // The sentence already names who differs, so a second one would repeat it.
    const text = `Sources disagree. ${parts.join(', ')}, and ${last}.`;
    return { rule: 'E13', text, best_claim: null };
  }
  for (const [value, rule, settled] of SETTLED) {
    if (by(value).length > 0) {
      return headline(rule, `${settled}, according to ${listNames(by(value))}.`);
    }
  }
  if (by('partly_settled').length > 0) {
    return headline('E33', `Settled in part, according to ${listNames(by('partly_settled'))}.`);
  }
  if (by('awarded').length > 0) {
    return headline('E24', `Recognized with the ${listNames(by('awarded'))}.`);
  }
  const [doubt] = doubts;
  const answer = said.includes('confirmed') ? 'confirmed' : doubt;
  const kind = answer ? kindBehind(listed, answer) : null;
  const ofKind = kind && answer ? OF_KIND[kind]?.[answer] : undefined;
  if (answer && ofKind) return headline(ofKind[0], `${ofKind[1]} ${listNames(by(answer))}.`);
  if (said.includes('confirmed')) {
    return headline('E8', `Listed as confirmed by ${listNames(by('confirmed'))}.`);
  }
  if (doubt) {
    const names = listNames(by(doubt));
    switch (doubt) {
      case 'refuted':
        return headline('E2', `Listed as refuted by ${names}.`);
      case 'retracted':
        return headline('E16', `Listed as retracted by ${names}.`);
      case 'not_replicated':
        return headline('E15', `Tested and not found, according to ${names}.`);
      case 'unlikely':
        return headline('E44', `Considered unlikely, according to ${names}.${othersOn(listed)}`);
      case 'disputed':
        return headline('E14', `Listed as disputed by ${names}.`);
      default:
        return headline('E14', `Listed with mixed results by ${names}.`);
    }
  }

  const ratings = Object.entries(CONFIDENCE).flatMap(([value, confidence]) => {
    const names = by(value);
    return names.length > 0 ? [`with ${confidence} confidence by ${listNames(names)}`] : [];
  });
  if (ratings.length > 0) return headline('E18', `Stated ${ratings.join(', and ')}.`);

  const candidateKind = kindBehind(listed, 'candidate');
  const weakYes = candidateKind ? OF_KIND[candidateKind]?.candidate : undefined;
  if (weakYes) return headline(weakYes[0], `${weakYes[1]} ${listNames(by('candidate'))}.`);
  if (candidateKind === 'evidence') {
    const text = `Some evidence supports it, according to ${listNames(by('candidate'))}. That is not enough to be sure.`;
    return { rule: 'E27', text, best_claim: null };
  }
  // Every list is waiting, so none of them is behind another.
  if (by('candidate').length > 0) {
    const text = `Listed as a candidate by ${listNames(by('candidate'))}. Not confirmed yet.`;
    return { rule: 'E12', text, best_claim: null };
  }
  // A review looked for an effect and could not say. That is not a no.
  if (by('inconclusive').length > 0) {
    return headline('E45', `No clear answer, according to ${listNames(by('inconclusive'))}.`);
  }
  // They only report it, and the paper itself may have more to say.
  if (said.length > 0) return null;
  return openByLists(listed, 'E25');
}
