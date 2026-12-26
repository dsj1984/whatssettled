import { defineManifest } from '@whatssettled/adapter-kit';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';
const LIST = 'List_of_minerals_recognized_by_the_International_Mineralogical_Association';

/** One page for each letter, or for two or three that few names start with. */
export const LETTERS = [...'ABCDEFGHIJKLMNO', 'P–Q', 'R', 'S', 'T', 'U–V', 'W–X', 'Y–Z'];
export const listOf = (letter: string) => `${ARTICLES}${LIST}_(${encodeURIComponent(letter)})`;

export const manifest = defineManifest({
  id: 'minerals',
  name: 'Wikipedia’s list of recognized minerals',
  homeUrl: ARTICLES + LIST,
  role: 'reference',
  kind: 'file',
  state: 'live',
  // About a hundred new minerals are approved in a year.
  cadence: 'monthly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 30_000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: { urls: LETTERS.map((letter) => `${listOf(letter)}?action=raw`) },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, numbers, years, groups and links. No text is copied',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Wikipedia contributors, their list of minerals recognized by the International Mineralogical Association',
  stores: ['title', 'letter', 'mark', 'approval', 'year', 'group', 'code', 'mindat'],
});
