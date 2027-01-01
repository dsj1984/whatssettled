import type { JobKind } from '@whatssettled/core/jobs';
import type { Volunteer, VolunteerWork, WorkOutcome } from '@whatssettled/core/volunteers';

/** One line of the table: a person, and their work as far as the filters let it through. */
export interface UserRow {
  user: Volunteer;
  name: string;
  status: UserStatus;
  /** Each name once: an app that was connected again has the same one. */
  apps: string[];
  answers: number;
  confirmed: number;
  not_confirmed: number;
  waiting: number;
  tests_right: number;
  tests: number;
  results: number;
  last_at: number;
  joined_at: number;
}

export const USER_STATUS = { trusted: 'Trusted', new: 'New', paused: 'Paused' } as const;
export type UserStatus = keyof typeof USER_STATUS;

export const KINDS: Record<JobKind, string> = {
  claim: 'Proofs',
  year: 'Years',
  news: 'News',
  explain: 'Explanations',
  source: 'Sources',
  passage: 'Reviews',
};
const DONE: Record<JobKind, string> = {
  claim: 'Checked a proof',
  year: 'Looked for a year',
  news: 'Looked for news',
  explain: 'Drafted an explanation',
  source: 'Looked for a list',
  passage: 'Read a review',
};
export const AIS: Record<string, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
  meta: 'Meta',
  xai: 'xAI',
  other: 'Another AI',
};
const OUTCOMES: Record<WorkOutcome, string> = {
  waiting: 'Waiting',
  confirmed: 'Confirmed',
  not_confirmed: 'Not confirmed',
  no_vote: 'Could not tell',
  disputed: 'No agreement',
};
const TESTS = { right: 'Test: right', wrong: 'Test: wrong', none: 'Test: could not tell' };

export const doneOf = ({ kind, is_review }: VolunteerWork) =>
  is_review ? (kind === 'explain' ? 'Checked a draft' : 'Checked a find') : DONE[kind];
export const outcomeOf = ({ outcome, test }: VolunteerWork) =>
  test ? TESTS[test] : OUTCOMES[outcome];

/** The columns, and whether the largest value comes first. */
export const COLUMNS = [
  { by: 'name', name: 'User', isDown: false },
  { by: 'status', name: 'Status', isDown: false },
  { by: 'answers', name: 'Answers', isDown: true },
  { by: 'confirmed', name: 'Confirmed', isDown: true },
  { by: 'not_confirmed', name: 'Not confirmed', isDown: true },
  { by: 'waiting', name: 'Waiting', isDown: true },
  { by: 'tests_right', name: 'Tests right', isDown: true },
  { by: 'results', name: 'Results', isDown: true },
  { by: 'last_at', name: 'Last answer', isDown: true },
  { by: 'joined_at', name: 'Joined', isDown: true },
] as const satisfies readonly { by: keyof UserRow; name: string; isDown: boolean }[];
export type Column = (typeof COLUMNS)[number]['by'];

export interface UserFilter {
  text?: string | undefined;
  kind?: string | undefined;
  ai?: string | undefined;
  status?: string | undefined;
}

const PROVIDERS: Record<string, string> = {
  github: 'GitHub',
  google: 'Google',
  review: 'Test account',
};
export const nameOf = ({ name, accounts }: Volunteer) =>
  name ??
  accounts
    .map((account) => {
      const [provider = '', number = ''] = account.split(':');
      return `${PROVIDERS[provider] ?? provider} ${number}`;
    })
    .join(', ');

function rowOf(user: Volunteer, { kind, ai }: UserFilter): UserRow {
  const work = user.work.filter(
    (one) => (!kind || one.kind === kind) && (!ai || one.company === ai),
  );
  const sum = (test: (one: (typeof work)[number]) => boolean) =>
    work.filter(test).reduce((total, { n }) => total + n, 0);
  const real = (outcome: WorkOutcome) => sum((one) => !one.test && one.outcome === outcome);
  return {
    user,
    name: nameOf(user),
    status: user.paused ? 'paused' : user.trusted ? 'trusted' : 'new',
    apps: [...new Set(user.agents)],
    answers: sum(({ test }) => !test),
    confirmed: real('confirmed'),
    not_confirmed: real('not_confirmed'),
    waiting: real('waiting'),
    tests_right: sum(({ test }) => test === 'right'),
    tests: sum(({ test }) => Boolean(test)),
    results: user.results,
    last_at: Math.max(0, ...work.map(({ last_at }) => last_at)),
    joined_at: user.joined_at,
  };
}

/** Who fits. With a kind of job or an AI, only that work counts, and only who did some is there. */
export function usersFor(users: readonly Volunteer[], filter: UserFilter): UserRow[] {
  const text = filter.text?.toLowerCase();
  return users
    .map((user) => rowOf(user, filter))
    .filter(
      ({ user, name, status, last_at }) =>
        (!filter.status || status === filter.status) &&
        (!(filter.kind || filter.ai) || last_at > 0) &&
        (!text ||
          [name, ...user.accounts, ...user.agents].some((one) => one.toLowerCase().includes(text))),
    );
}

export function sortUsers(rows: readonly UserRow[], by: Column, isTurned: boolean): UserRow[] {
  const isDown = COLUMNS.find((column) => column.by === by)?.isDown !== isTurned;
  return rows.toSorted((a, b) => {
    const [one, other] = [a[by], b[by]];
    const order =
      typeof one === 'number' && typeof other === 'number'
        ? one - other
        : String(one).localeCompare(String(other), 'en', { numeric: true });
    return isDown ? -order : order;
  });
}
