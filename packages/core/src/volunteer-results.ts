// Results that volunteers' agents found together, and that survived the checks in ADR 0018.
// The page of the problem shows them, and the portal shows each person their own. They never
// change a status. Nobody is named here without their own yes.

export interface VolunteerResult {
  /** The problem's ID, such as `P1`. */
  problem: string;
  title: string;
  /** The day it went public. */
  date: string;
  /** What is claimed, one line each. */
  claims: readonly string[];
  not_shown: string;
  /** The AI that found it. */
  found_by: string;
  /** Who tried to break it, and what was checked by a program. */
  checked_by: string;
  /** The person whose agent found it, as they chose to be named. */
  person: { name: string; url: string; account: string };
  files: readonly { name: string; path: string }[];
  /** `accepted` needs an outside source, such as the author of the problem. */
  state: 'claimed' | 'accepted' | 'withdrawn';
  /** Why it was withdrawn, or who accepted it. */
  reason?: { text: string; url?: string };
}

export const VOLUNTEER_RESULTS: readonly VolunteerResult[] = [
  {
    problem: 'P29456',
    title: 'The bound holds with 2.009 in place of 2',
    date: '2026-12-29',
    claims: [
      'With 2.009 in place of 2, the bound holds for every such list. The July 2026 paper proves it with about 2.12.',
      'With 2 itself, it holds for lists with at most 29 numbers above zero, and for one infinite family.',
    ],
    not_shown: 'The bound with 2 for every list. That is still open.',
    found_by: 'OpenAI Codex (GPT-6)',
    checked_by:
      'Gemini and Muse looked for a mistake and found none. Claude repeated the computer part with a program of its own. One person ran all of them.',
    person: { name: 'dsj1984', url: 'https://github.com/dsj1984', account: 'github:20933070' },
    files: [
      { name: 'Proof (PDF)', path: '/volunteers/P29456/proof.pdf' },
      { name: 'Checking program', path: '/volunteers/P29456/verify.py' },
    ],
    state: 'claimed',
  },
];

export const resultsOn = (problem: string) =>
  VOLUNTEER_RESULTS.filter((result) => result.problem === problem);

/** The results of one person, by the accounts they sign in with, such as `github:123`. */
export const resultsBy = (accounts: readonly string[]) =>
  VOLUNTEER_RESULTS.filter(({ person }) => accounts.includes(person.account));

export const RESULT_STATE: Record<VolunteerResult['state'], string> = {
  claimed: 'Not confirmed by a mathematician',
  accepted: 'Accepted',
  withdrawn: 'Withdrawn',
};
