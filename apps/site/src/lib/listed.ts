import {
  type AbstractPiece,
  abstractOf,
  answersOf,
  factsOf,
  isPrediction,
  isQuoted,
  isStatedByUs,
  type Problem,
  type StatementAnswer,
  type StatementFact,
  type StatementTopic,
  type Tier,
  topicOf,
} from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { currentPositions, givesDates, positionWord, speakerName } from './disagreements.ts';
import { type Finding, noticeOf } from './finding.ts';
import { headlineText } from './settled-answer.ts';
import { headlineOf, partyOf } from './status.ts';
import { type StatusMark, statusOfRule } from './status-kinds.ts';
import { capitalize, formatDate } from './text.ts';

/** What one source says, in our word and in its own. */
export interface ListedLine {
  who: string;
  /** The list that passes it on, when that is not who says it. */
  through: string | null;
  url: string;
  mark: StatusMark;
  says: string;
  word: string;
  /** Whether the source says exactly this, so that it may stand in quotation marks. */
  isQuote: boolean;
  when: string;
}

/** How to read the words of a source, and the part of the About page about them. */
interface Reading {
  readonly text: string;
  readonly anchor: string;
  readonly link: string;
  /** The heading over what a source says itself, or over our summary of it. */
  readonly words: string;
  readonly isQuote: boolean;
}
const READING = {
  formal: {
    text: 'We pass on what each source says. “Solved” follows the rules of that source, and a claimed solution may turn out to be wrong. We have not read the proofs.',
    anchor: 'lists',
    link: 'How we read lists',
    words: 'In its words',
    isQuote: true,
  },
  empirical: {
    text: 'We pass on what each source says. A word such as “confirmed” follows the rules of that source, and two sources can use it differently.',
    anchor: 'lists',
    link: 'How we read lists',
    words: 'In its words',
    isQuote: true,
  },
  security: {
    text: 'We pass on what each source says. That no attack is listed, or that an agency approves it, does not show that it is safe. Sources can look at different versions, and take different time to read a new attack.',
    anchor: 'security',
    link: 'How we read these sources',
    words: 'In detail',
    isQuote: false,
  },
  interpretive: {
    text: 'We pass on the dates that each source gives, and none is marked as right. Two authors can mean different things by the same name, or go by different evidence. BC and AD dates that a source counts back from today are rounded.',
    anchor: 'periods',
    link: 'How we compare dates',
    words: 'Dates',
    isQuote: false,
  },
} as const satisfies Partial<Record<Tier, Reading>>;

/** For a question outside mathematics that a reference work calls settled. */
const SETTLED_READING: Reading = {
  text: 'We pass on what a reference work says. “Settled” means that it lists the question as answered, or the theory as given up. Science can still come back to it.',
  anchor: 'lists',
  link: 'How we read lists',
  words: 'In its words',
  isQuote: true,
};

/** For a question on which a source argues for an answer other than dates. */
const VIEW_READING: Reading = {
  text: 'We pass on what each source argues, and none is marked as right. Other scholars can read the same evidence differently.',
  anchor: 'lists',
  link: 'How we read lists',
  words: 'In its words',
  isQuote: true,
};

/** For a question outside mathematics that a list calls open. */
const OPEN_READING: Reading = {
  text: 'We pass on what a list says. “Open” means that the people who wrote it saw no settled answer at the time. We have not looked for one since.',
  anchor: 'lists',
  link: 'How we read lists',
  words: 'In its words',
  isQuote: true,
};

/** For a page about a whole topic. */
const TOPIC_READING: Reading = {
  text: 'This page is about a whole topic, because each entry on its own is too small for a page. The topic is settled when the source has no doubt about any entry in it.',
  anchor: 'topics',
  link: 'How we count topics',
  words: 'In numbers',
  isQuote: false,
};

/** For the page of a disease. */
const DISEASE_READING: Reading = {
  text: 'We pass on what health agencies and medical databases say, as of the day we read them. A treatment or an approved medicine can ease a disease without curing it. Ask a doctor about your own case.',
  anchor: 'diseases',
  link: 'How we answer these questions',
  words: 'In its words',
  isQuote: true,
};

/** A page that rests on what lists say, and neither on a proof nor on repeat studies. */
export interface Listed {
  /** The status group, by its slug. */
  status: string;
  headline: string;
  /** Without text when the source gives no license. Without a source when the words are ours. */
  says: {
    text: string | null;
    url: string | null;
    source: string | null;
    license: string | null;
  } | null;
  /** The whole abstract that `says` quotes from. */
  abstract: AbstractPiece[];
  /** A question of mathematics, whose wording holds formulas. */
  isQuestion: boolean;
  lines: ListedLine[];
  /** The questions that the page of a disease answers one by one. */
  answers: StatementAnswer[];
  facts: StatementFact[];
  /** The entries of a page about a whole topic. */
  topic: StatementTopic | null;
  papers: { title: string; by: string | null; url: string; notice: Finding['notice'] }[];
  reading: Reading;
}

const MARKS: Readonly<Record<string, StatusMark>> = {
  confirmed: 'listed',
  assessed_high: 'listed',
  assessed_medium: 'listed',
  assessed_low: 'listed',
  benefit_verified: 'listed',
  approval_withdrawn: 'problem',
  refuted: 'problem',
  retracted: 'problem',
  not_replicated: 'problem',
  unlikely: 'none',
  inconclusive: 'none',
  disputed: 'problem',
  mixed: 'problem',
  proved: 'listed',
  disproved: 'listed',
  solved_unspecified: 'listed',
  discarded: 'listed',
  awarded: 'other',
  broken: 'problem',
  partly_broken: 'problem',
  attack_reported: 'problem',
  quantum_broken: 'problem',
  not_approved: 'problem',
  being_retired: 'problem',
  approved: 'listed',
  approved_with_limits: 'listed',
  partly_settled: 'none',
  argued: 'listed',
  stated_open: 'none',
};

function tierOf(index: SiteIndex, problem: Problem): Tier | null {
  const [field] = index.fieldsByProblem.get(problem.id) ?? [];
  return field ? must(index.fields, field.field_id).tier : null;
}

/** The rule that puts what a source says on the page that the source asked for. */
const OWN_PAGE = 'A9';

export function isListed(index: SiteIndex, problem: Problem): boolean {
  const tier = tierOf(index, problem);
  if (!tier) return false;
  const statements = index.statementsByProblem.get(problem.id) ?? [];
  if (tier === 'formal') {
    return statements.every(
      ({ id }) =>
        !index.claimLinksByStatement.has(id) &&
        (index.positionsByStatement.get(id) ?? []).some((row) => row.match_rule === OWN_PAGE),
    );
  }
  // A computed result with a claim shows who checked it, which says more than a list does.
  const hasOwnPage = statements.some(({ id }) => index.claimLinksByStatement.has(id));
  if (tier === 'computational' && hasOwnPage) return false;
  return statements.some(({ id }) => index.positionsByStatement.has(id));
}

/** Null for a page of another kind. */
export function buildListed(index: SiteIndex, problem: Problem): Listed | null {
  const [statement] = index.statementsByProblem.get(problem.id) ?? [];
  if (!statement || !isListed(index, problem)) return null;
  const tier = tierOf(index, problem);
  const { headline_rule } = headlineOf(index, statement);
  const wording = (index.versionsByStatement.get(statement.id) ?? []).at(-1);
  const record = index.recordVersions.get(wording?.source_record_version_id ?? '');
  const source = index.sources.get(record?.source_record_id.split(':')[0] ?? '');
  const { url, our_words } = wording?.context_json ?? {};
  const isQuestion = tier === 'formal';
  const status = statusOfRule(headline_rule).slug;
  const topic = wording ? topicOf(wording.context_json) : null;
  const answers = wording ? answersOf(wording.context_json) : [];
  const positions = currentPositions(index, statement.id);
  const isStated = isStatedByUs(source?.id ?? '');
  const isOurs = our_words || isStated;
  const body = wording && wording.body !== problem.title ? wording.body : null;
  // A sentence that says yes would read like the answer under a question, so the title stands alone.
  const isRepeat = isStated && problem.title.endsWith('?');
  const text = isRepeat
    ? null
    : body && isPrediction(source?.id ?? '')
      ? `The prediction: ${body}`
      : body;
  // A paper stands behind it, and the title is our question about its sentence.
  const isAskedByTitle = problem.title.endsWith('?') && positions.some((each) => each.said_by);
  const usual: Reading = topic
    ? TOPIC_READING
    : answers.length > 0
      ? DISEASE_READING
      : status === 'settled' && !isQuestion
        ? SETTLED_READING
        : status === 'open' && !isQuestion
          ? OPEN_READING
          : tier === 'interpretive' && !positions.every(givesDates)
            ? VIEW_READING
            : tier && tier in READING
              ? READING[tier as keyof typeof READING]
              : READING.empirical;
  const quoted = positions.filter(({ source_id }) => isQuoted(source_id)).length;
  const reading =
    usual.isQuote && quoted < positions.length
      ? { ...usual, words: 'In detail', isQuote: quoted > 0 }
      : usual;
  return {
    reading,
    status,
    headline: headlineText(index, statement),
    says:
      text !== null || (isQuestion && !isAskedByTitle)
        ? {
            text,
            url: typeof url === 'string' && /^https?:\/\//.test(url) ? url : null,
            source: isOurs ? null : (source?.name ?? null),
            license: isQuestion ? (wording?.license_spdx ?? null) : null,
          }
        : null,
    abstract: wording ? abstractOf(wording.context_json) : [],
    isQuestion,
    lines: positions.map((position) => ({
      who: speakerName(index, position),
      through: position.said_by ? must(index.sources, position.source_id).name : null,
      url: position.source_url,
      mark: MARKS[position.value] ?? 'none',
      says: capitalize(positionWord(position)),
      word: position.original_word,
      isQuote: usual.isQuote && isQuoted(position.source_id),
      when: position.asserted_at
        ? formatDate(position.asserted_at)
        : `Seen on ${formatDate(position.observed_at)}`,
    })),
    answers,
    facts: wording ? factsOf(wording.context_json) : [],
    topic,
    papers: (index.claimLinksByStatement.get(statement.id) ?? []).map(({ claim_id }) => {
      const claim = must(index.claims, claim_id);
      return {
        title: claim.title,
        by: partyOf(index, claim_id)?.names ?? null,
        url: claim.source_url,
        notice: noticeOf(index, claim_id),
      };
    }),
  };
}
