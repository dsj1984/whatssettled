import { defineManifest } from '@whatssettled/adapter-kit';

/** The votes at which a question counts as well regarded. */
export const MIN_VOTES = 10;
/** The same for one with an answer that earned votes, which its asker did not accept. */
export const MIN_VOTES_ANSWERED = 25;

export const manifest = defineManifest({
  id: 'mathoverflow',
  name: 'MathOverflow',
  homeUrl: 'https://mathoverflow.net',
  role: 'reference',
  kind: 'json-api',
  // Of what it gives, only the questions that Left to Solve lists are kept.
  mode: 'lookup',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 2000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  // The site forbids robots. This is the interface that it offers to programs.
  api: {
    baseUrl: 'https://api.stackexchange.com',
    path: '/2.3',
    query: { site: 'mathoverflow', sort: 'votes', order: 'desc', pagesize: '100' },
    paging: { style: 'none' },
  },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Older questions are under version 2.5 or 3.0. Titles, names and links only, with credit, and never the text of a question',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://stackoverflow.com/legal/api-terms-of-use',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'MathOverflow, and the person who asked each question',
  stores: ['title', 'asker', 'asker_url', 'asked', 'votes', 'areas'],
});
