/**
 * The tables write each problem in the short form of the trade, such as "P2 | chains; r_i | C_max".
 * These are the same signs in plain words.
 */

/** What should be as good as possible. */
export const GOALS: Readonly<Record<string, string>> = {
  Cmax: 'finish all jobs soonest',
  Lmax: 'keep the longest delay short',
  'sum Ci': 'get the lowest average finish time',
  'sum wiCi': 'get the lowest weighted finish time',
  'sum Ui': 'have the fewest late jobs',
  'sum wiUi': 'have the least weight of late jobs',
  'sum Ti': 'keep the total delay small',
  'sum wiTi': 'keep the weighted total delay small',
};

/** Where the work is done, by the letter and the number of machines. Without one it can be any. */
export const PLACES: Readonly<Record<string, (count: string | undefined) => string>> = {
  1: () => 'on one machine',
  P: (count) => `on ${numberOf(count)}identical machines`,
  Q: (count) => `on ${numberOf(count)}machines of different speeds`,
  R: (count) => `on ${numberOf(count)}machines that each suit different jobs`,
  F: (count) => `on a production line${among(count)}`,
  O: (count) => `in an open shop${among(count)}`,
  J: (count) => `in a job shop${among(count)}`,
};

const NUMBERS: Readonly<Record<string, string>> = {
  2: 'two ',
  3: 'three ',
  m: 'a fixed number of ',
};
const numberOf = (count: string | undefined) => (count ? (NUMBERS[count] ?? '') : '');
const among = (count: string | undefined) => (count ? ` of ${numberOf(count)}machines` : '');

/** What each kind of place means, where the title does not say enough. */
export const EXPLAINED: Readonly<Record<string, string>> = {
  P: 'Any machine can do any job.',
  Q: 'Any machine can do any job, and some are faster at all of them.',
  R: 'How long a job takes depends on the machine, in no fixed proportion.',
  F: 'Every job visits all machines in the same order.',
  O: 'Every job has a step on each machine, in any order.',
  J: 'Every job has its own order of machines.',
};

interface RuleWords {
  /** For the title. */
  readonly short: string;
  /** What it means. */
  readonly long: string;
}

export const RULES: Readonly<Record<string, RuleWords>> = {
  'pi=p': { short: 'equally long jobs', long: 'All jobs take equally long' },
  'pi=1': { short: 'jobs of one time unit', long: 'Every job takes one unit of time' },
  'pij=1': { short: 'steps of one time unit', long: 'Every step takes one unit of time' },
  prec: { short: 'jobs that wait for others', long: 'Some jobs cannot start before others end' },
  chains: { short: 'chains of jobs', long: 'Jobs follow one another in chains' },
  intree: { short: 'a converging tree of jobs', long: 'At most one job waits for each job' },
  outtree: { short: 'a branching tree of jobs', long: 'Each job waits for at most one other' },
  tree: {
    short: 'a tree of jobs',
    long: 'What waits for what forms a tree that converges or branches',
  },
  'sp-graph': {
    short: 'a series-parallel order',
    long: 'What waits for what is built up from chains and side branches',
  },
  ri: {
    short: 'jobs that arrive over time',
    long: 'Each job has a time before which it cannot start',
  },
  pmtn: { short: 'interruptions', long: 'A job can be interrupted and finished later' },
  'no-wait': { short: 'no pause between steps', long: 'No job may pause between its steps' },
  'n=2': { short: 'two jobs', long: 'There are two jobs' },
  'n=3': { short: 'three jobs', long: 'There are three jobs' },
  'n=k': { short: 'a fixed number of jobs', long: 'The number of jobs is fixed' },
};

export const GOALS_EXPLAINED: Readonly<Record<string, string>> = {
  Cmax: 'The last job should end as early as possible',
  Lmax: 'Each job has a due date, and the longest delay should be as short as possible',
  'sum Ci': 'The average time at which a job ends should be as early as possible',
  'sum wiCi': 'Jobs should end early on average, and some count more than others',
  'sum Ui': 'Each job has a due date, and as few as possible should miss it',
  'sum wiUi': 'Each job has a due date, and missing it counts more for some',
  'sum Ti': 'Each job has a due date, and all delays together should be as short as possible',
  'sum wiTi': 'Each job has a due date, and a delay counts more for some',
};

/** Where a result follows from a better known problem, the tables name that. */
export const FOLLOWS: Readonly<Record<string, string>> = {
  'Assignment-problem': 'The assignment problem',
  Networkflowproblem: 'The network flow problem',
  'Single-machine problem': 'The same question for one machine',
};
