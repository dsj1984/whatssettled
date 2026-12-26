import type { Headline, HeadlineInput } from './headline.ts';
import { compareText } from './json.ts';
import { openByLists } from './listed-headline.ts';
import { listNames } from './names.ts';

/** A longer list of names is cut to a number, so that the headline stays one line. */
const MAX_NAMES = 3;

const GUIDANCE = [
  ['approved', 'Approved by'],
  ['approved_with_limits', 'Approved for some uses by'],
  ['being_retired', 'Being phased out by'],
  ['not_approved', 'Not approved by'],
] as const;

/** Worst first. Each ends with the names of those who say it. */
const ATTACKS = [
  ['broken', 'K1', 'Listed as broken by'],
  ['partly_broken', 'K2', 'Listed as broken in some versions by'],
  ['attack_reported', 'K3', 'A serious weakness is reported by'],
] as const;

function nameAgencies(by: readonly string[]): string {
  if (by.length > MAX_NAMES) return `${by.length} agencies`;
  return listNames(by);
}

/**
 * Applies the first matching rule of the security table in SPEC 4.11. It never says
 * that something is safe: nobody can show that, and a list only knows of the attacks
 * that somebody has found.
 */
export function securityHeadline(input: HeadlineInput): Headline {
  const saying = (...values: readonly string[]) =>
    [
      ...new Set(
        input.listed.filter(({ value }) => values.includes(value)).map(({ name }) => name),
      ),
    ].sort(compareText);

  const guidance = GUIDANCE.flatMap(([value, words]) => {
    const by = saying(value);
    return by.length > 0 ? [`${words} ${nameAgencies(by)}.`] : [];
  });
  const headline = (rule: Headline['rule'], ...sentences: readonly string[]): Headline => ({
    rule,
    text: sentences.join(' '),
    best_claim: null,
  });

  for (const [value, rule, words] of ATTACKS) {
    const by = saying(value);
    if (by.length === 0) continue;
    const milder = saying('no_attack_listed', 'flaws_reported').filter(
      (name) => !by.includes(name),
    );
    const verb = milder.length === 1 ? 'does' : 'do';
    const dissent = milder.length > 0 ? [`${nameAgencies(milder)} ${verb} not list one.`] : [];
    return headline(rule, `${words} ${nameAgencies(by)}.`, ...dissent, ...guidance);
  }
  if (saying('quantum_broken').length > 0) {
    return headline('K4', 'A large quantum computer would break it.', ...guidance);
  }
  if (guidance.length > 1) return headline('K5', 'Agencies differ.', ...guidance);
  if (guidance.length === 1) return headline('K6', ...guidance);
  const flawed = saying('flaws_reported');
  if (flawed.length > 0) {
    return headline(
      'K7',
      'No confirmed serious attack on the design is listed.',
      `Smaller or unconfirmed flaws are reported by ${nameAgencies(flawed)}.`,
    );
  }
  const open = openByLists(input.listed, 'K9');
  if (open) return open;
  return headline('K8', 'No attack is listed. That does not show that it is safe.');
}
