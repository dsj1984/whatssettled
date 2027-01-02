import type { JobKind } from '@whatssettled/core/jobs';
import type {
  Answer,
  ClaimAnswer,
  Company,
  NewsAnswer,
  ReviewAnswer,
  YearAnswer,
} from './answers.ts';
import { decideDraft, decideFind } from './drafts.ts';

// When the answers to a job agree. Computed from all of them each time, so an answer never
// depends on what was decided before it.

/** `missing`: we read the page and the words are not there, which happens with honest answers too. */
export type QuoteState = 'found' | 'not_checked' | 'missing' | 'none';
export type Outcome = 'waiting' | 'confirmed' | 'not_confirmed' | 'no_vote' | 'disputed';

export interface Given {
  id: string;
  user: string;
  /** Did well on jobs whose answer we know. The answers of others wait, and decide nothing. */
  trusted: boolean;
  company: string;
  /** Whether this person's agent of one company may check that of another. */
  checks_own?: boolean;
  /** An account that the owner vouches for. No explanation passes without one. */
  vouched?: boolean;
  /** The find that a second look is about. */
  about: string | null;
  quote: QuoteState;
  answer: Answer;
}

/** Only facts: a verdict, a year, an address, and words that a program found there. */
export type Result =
  /** `people`: 1 when both agents belong to one person, see `ownPair`. */
  | { verdict: 'full' | 'part' | 'no'; people: number }
  | {
      year: number | null;
      year_published: number | null;
      source_url: string | null;
      is_quote_found: boolean;
    }
  | { found: false }
  /** The answer that holds an explanation, by its ID. */
  | { draft: string }
  /** The answer that holds a list of questions, or null when there is none. */
  | { list: string | null }
  /** The answer that holds a question from a review, or null when it has none for us. */
  | { asked: string | null }
  | { found: true; date: string; source_url: string; is_quote_found: boolean };

export interface Decision {
  state: 'open' | 'confirmed' | 'disputed';
  result: Result | null;
  /** The find that needs a second look next. */
  about: string | null;
  outcomes: Map<string, Outcome>;
}

/** After this many without two that agree, the job is a real disagreement and stops. */
export const MOST_ANSWERS = 5;

type Apart = (a: Given, b: Given) => boolean;
/**
 * The companies whose AIs may confirm each other for one person that we allow it. Two runs of one
 * AI tend to make the same mistake. Gemini and Muse were too mild when they checked others.
 */
export const OWN_PAIR: readonly string[] = ['openai', 'anthropic'] satisfies Company[];
const ownPair: Apart = (a, b) =>
  a.user === b.user &&
  a.checks_own === true &&
  a.company !== b.company &&
  OWN_PAIR.includes(a.company) &&
  OWN_PAIR.includes(b.company);
const independent: Apart = (a, b) => a.trusted && b.trusted && (a.user !== b.user || ownPair(a, b));
/** Two quotes that nobody can find do not hold each other up. */
const withOneQuote: Apart = (a, b) =>
  independent(a, b) && !(a.quote === 'missing' && b.quote === 'missing');
const twoCompanies: Apart = (a, b) => independent(a, b) && a.company !== b.company;

/** The first vote that two givers who are far enough apart both cast. */
function agreed(given: readonly Given[], voteOf: (one: Given) => string | null, apart: Apart) {
  for (const [at, one] of given.entries()) {
    const vote = voteOf(one);
    if (vote === null) continue;
    if (given.slice(0, at).some((other) => voteOf(other) === vote && apart(one, other))) return one;
  }
  return null;
}

function byVotes(
  given: readonly Given[],
  voteOf: (one: Given) => string | null,
  apart: Apart,
  resultOf: (alike: readonly Given[]) => Result,
): Decision {
  const winner = agreed(given, voteOf, apart);
  const isOver = !winner && given.filter(({ trusted }) => trusted).length >= MOST_ANSWERS;
  const outcomes = new Map<string, Outcome>();
  for (const one of given) {
    const vote = voteOf(one);
    outcomes.set(
      one.id,
      vote === null
        ? 'no_vote'
        : winner
          ? vote === voteOf(winner)
            ? 'confirmed'
            : 'not_confirmed'
          : isOver
            ? 'disputed'
            : 'waiting',
    );
  }
  return {
    state: winner ? 'confirmed' : isOver ? 'disputed' : 'open',
    result:
      winner && resultOf(given.filter((one) => one.trusted && voteOf(one) === voteOf(winner))),
    about: null,
    outcomes,
  };
}

const claimVote = ({ answer }: Given) => {
  const { verdict } = answer as ClaimAnswer;
  return verdict === 'unsure' ? null : verdict;
};

const yearVote = ({ answer }: Given) => {
  const { result, year_announced } = answer as YearAnswer;
  return result === 'not_found' ? null : result === 'year' ? String(year_announced) : result;
};

/** A program found the words on the page, and the year is among them. */
const provesYear = ({ quote, answer }: Given) => {
  const { quote: words, year_announced } = answer as YearAnswer;
  return quote === 'found' && Boolean(words?.includes(String(Math.abs(year_announced ?? 0))));
};

function decideYear(given: readonly Given[]): Decision {
  return byVotes(given, yearVote, withOneQuote, (alike) => {
    const winner = alike.find(provesYear) ?? (alike.at(-1) as Given);
    const { result, year_announced, year_published, source_url } = winner.answer as YearAnswer;
    const isYear = result === 'year';
    // The other year only if another agent gives it too.
    const isShared = given.some(
      (other) =>
        independent(other, winner) &&
        (other.answer as YearAnswer).year_published === year_published,
    );
    return {
      year: isYear ? (year_announced ?? null) : null,
      year_published: isYear && isShared ? (year_published ?? null) : null,
      source_url: source_url ?? null,
      is_quote_found: isYear && provesYear(winner),
    };
  });
}

const samePage = (address: string) => {
  const { hostname, pathname } = new URL(address);
  // One paper has an address for its summary, its text and each version.
  const paper = /^\/(?:abs|pdf|html)\/(.+?)(?:v\d+)?(?:\.pdf)?\/?$/.exec(pathname);
  if (paper && /^(?:www\.)?arxiv\.org$/.test(hostname)) return `arxiv.org/${paper[1]}`;
  return `${hostname.replace(/^www\./, '')}${pathname.replace(/\/$/, '')}`;
};

/** A find holds once a second agent says so, or names the same page. "Nothing" needs two. */
function decideNews(given: readonly Given[]): Decision {
  const finds = given.filter(({ answer, about }) => !about && (answer as NewsAnswer).found);
  const nothings = given.filter(({ answer, about }) => !about && !(answer as NewsAnswer).found);
  const looks = given.filter(({ about }) => about);
  const says = (one: Given) => (one.answer as ReviewAnswer).holds;
  const page = (one: Given) => samePage((one.answer as NewsAnswer).source_url as string);

  const outcomes = new Map<string, Outcome>(given.map(({ id }) => [id, 'waiting']));
  let confirmed: Given | null = null;
  let waiting: Given | null = null;
  for (const find of finds) {
    const about = looks.filter((look) => look.about === find.id);
    const unsure = about.filter((look) => says(look) === 'unsure');
    for (const look of unsure) outcomes.set(look.id, 'no_vote');
    const isRefused = about.some((look) => look.trusted && says(look) === 'no');
    const isBacked =
      (find.trusted && about.some((look) => look.trusted && says(look) === 'yes')) ||
      finds.some((other) => independent(other, find) && page(other) === page(find));
    if (isBacked && !confirmed) confirmed = find;
    else if (isRefused) outcomes.set(find.id, 'not_confirmed');
    else if (unsure.length >= 3) outcomes.set(find.id, 'disputed');
    else waiting ??= find;
    if (isRefused || isBacked) {
      for (const look of about) {
        if (says(look) !== 'unsure') {
          outcomes.set(
            look.id,
            isBacked === (says(look) === 'yes') ? 'confirmed' : 'not_confirmed',
          );
        }
      }
    }
  }
  if (confirmed) {
    const { id, answer, quote } = confirmed;
    const { date, source_url } = answer as NewsAnswer;
    for (const other of finds) {
      if (other.id === id || page(other) === page(confirmed)) outcomes.set(other.id, 'confirmed');
      else if (outcomes.get(other.id) === 'waiting') outcomes.set(other.id, 'disputed');
    }
    for (const nothing of nothings) outcomes.set(nothing.id, 'not_confirmed');
    const result = {
      found: true,
      date: date as string,
      source_url: source_url as string,
      is_quote_found: quote === 'found',
    } as const;
    return { state: 'confirmed', result, about: null, outcomes };
  }
  if (!waiting && agreed(nothings, () => 'nothing', independent)) {
    for (const nothing of nothings) outcomes.set(nothing.id, 'confirmed');
    return { state: 'confirmed', result: { found: false }, about: null, outcomes };
  }
  // A find is always looked at, so looks do not count towards the end.
  if (!waiting && [...finds, ...nothings].filter(({ trusted }) => trusted).length >= MOST_ANSWERS) {
    for (const [id, outcome] of outcomes) if (outcome === 'waiting') outcomes.set(id, 'disputed');
    return { state: 'disputed', result: null, about: null, outcomes };
  }
  return { state: 'open', result: null, about: waiting?.id ?? null, outcomes };
}

export function decide(kind: JobKind, given: readonly Given[]): Decision {
  if (kind === 'explain') return decideDraft(given);
  if (kind === 'source') return decideFind(given, (list) => ({ list }));
  if (kind === 'passage') return decideFind(given, (asked) => ({ asked }));
  if (kind === 'news') return decideNews(given);
  if (kind === 'year') return decideYear(given);
  return byVotes(given, claimVote, twoCompanies, (alike) => ({
    verdict: ((alike[0] as Given).answer as ClaimAnswer).verdict as 'full' | 'part' | 'no',
    people: new Set(alike.map(({ user }) => user)).size,
  }));
}
