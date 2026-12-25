import { type Problem, type Statement, verdictOf } from '@whatssettled/core';
import type { Row } from '../explore/view.ts';
import type { SiteIndex } from './dataset.ts';
import { DISAGREEMENT_TYPES, type DisagreementType } from './disagreements.ts';
import { questionOf } from './problem-page.ts';
import { answerOf, answerWord } from './settled-answer.ts';
import { headlineOf, leadStatements } from './status.ts';
import { STATUS_GROUPS, type StatusGroup } from './status-groups.ts';
import { statusOfRule } from './status-kinds.ts';
import { inlineToText } from './text.ts';

/** Somebody has raised a problem, so no other part may hide it. */
const ALARMS = ['conflicting', 'disputed'];
/** These have a comma of their own, or say too little beside "in part". */
const IN_PART: Readonly<Record<string, string>> = {
  'not-checked': 'Claimed in part',
  'not-public': 'Claimed in part',
};

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

interface Part {
  group: StatusGroup;
  answer: ReturnType<typeof answerOf>;
}

/** "1 part disproved, 2 open", with the open ones last. */
function tally(parts: readonly Part[]): string {
  const words = new Map<string, number>();
  const inOrder = parts.toSorted(
    (a, b) => STATUS_GROUPS.indexOf(a.group) - STATUS_GROUPS.indexOf(b.group),
  );
  for (const { group, answer } of inOrder) {
    const word =
      group.slug === 'settled' && answer ? answerWord(answer, null) : group.short.toLowerCase();
    words.set(word, (words.get(word) ?? 0) + 1);
  }
  return [...words].map(([word, n], i) => `${i === 0 ? count(n, 'part') : n} ${word}`).join(', ');
}

/** The certain-sounding statuses come first in STATUS_GROUPS, so the last says the least. */
function leastCertain(parts: readonly Part[]): StatusGroup | undefined {
  const groups = parts.map((part) => part.group);
  return (
    groups.find(({ slug }) => ALARMS.includes(slug)) ??
    STATUS_GROUPS.findLast((group) => groups.includes(group))
  );
}

/** What was claimed about it, when every part has the same kind of claim. */
function claimNote(index: SiteIndex, statements: readonly Statement[]): string | null {
  const effects = new Set(
    statements.map((s) => {
      const best = headlineOf(index, s).best_claim_id;
      return (index.claimLinksByStatement.get(s.id) ?? []).find((l) => l.claim_id === best)?.effect;
    }),
  );
  const [effect] = effects;
  if (effects.size !== 1) return null;
  if (effect === 'proves') return 'A proof is claimed';
  return effect === 'disproves' ? 'A disproof is claimed' : null;
}

/**
 * The one status that a list shows for a problem. No record says which part of a problem is
 * its best known one, so while any part is open the whole is only settled "in part".
 */
export function rowState(index: SiteIndex, problem: Problem): Row['state'] {
  const statements = leadStatements(index, problem.id);
  const parts = statements.map((s) => ({
    group: statusOfRule(headlineOf(index, s).headline_rule),
    answer: answerOf(index, s),
  }));
  const [first] = parts;
  if (!first) return { icon: 'open', text: 'Open', note: null };

  if (parts.some(({ group }) => group !== first.group)) {
    const closed = parts.filter(({ group }) => group.slug !== 'open');
    const lead = leastCertain(closed) ?? first.group;
    const isPart = closed.length < parts.length;
    return {
      icon: lead.slug,
      text: isPart ? (IN_PART[lead.slug] ?? `${lead.short} in part`) : lead.short,
      note: tally(parts),
    };
  }

  const { slug, short } = first.group;
  if (slug !== 'settled') return { icon: slug, text: short, note: claimNote(index, statements) };
  const answers = new Set(parts.map(({ answer }) => answer));
  if (answers.size > 1) return { icon: slug, text: short, note: 'The answer differs by part' };
  // With several parts, a "yes" would not say to which of them.
  const question = parts.length === 1 ? questionOf(index, problem.id) : null;
  const word = first.answer && answerWord(first.answer, question && inlineToText(question));
  return { icon: slug, text: word ? `${short}: ${word}` : short, note: null };
}

const REASONS: Readonly<Record<DisagreementType['id'], string>> = {
  position_conflict: 'Sources disagree',
  review_pending: 'Not accepted everywhere yet',
  evidence_ahead: 'Not reflected everywhere yet',
  variant_mismatch: 'Versions differ',
  claim_disputed: 'Proof is disputed',
  prize_lag: 'Prize undecided',
  internal_conflict: 'Listed twice, differently',
  stale_copy: 'A copy is out of date',
};

/** Why the sources of a problem differ, in a few words. Null when they do not. */
export function disagreementNote(index: SiteIndex, problem: Problem): string | null {
  const rows = (index.statementsByProblem.get(problem.id) ?? []).flatMap(
    (s) => index.openDiscrepanciesByStatement.get(s.id) ?? [],
  );
  const type = DISAGREEMENT_TYPES.find(({ id }) => rows.some((row) => row.type === id));
  if (!type) return null;
  if (type.id !== 'evidence_ahead') return REASONS[type.id];
  const behind = new Set(
    rows.flatMap((row) => {
      const left = row.type === type.id && row.left_position;
      const position = left ? index.positions.get(left) : undefined;
      const verdict = position && verdictOf(position.value);
      return position && (verdict === 'open' || verdict === 'claimed') ? [position.source_id] : [];
    }),
  );
  if (behind.size === 0) return REASONS[type.id];
  return `${count(behind.size, 'list')} still ${behind.size === 1 ? 'says' : 'say'} open`;
}
