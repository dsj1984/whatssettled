import { defineManifest } from '@whatssettled/adapter-kit';

const HOME = 'https://www.math.uwaterloo.ca/tsp/';
export const PAGES = {
  countries: `${HOME}world/summary.html`,
  chips: `${HOME}vlsi/summary.html`,
  stars: `${HOME}star/about.html`,
  drawings: `${HOME}data/art/index.html`,
} as const;
export type PageName = keyof typeof PAGES;

export const manifest = defineManifest({
  id: 'salesman-tours',
  name: 'Traveling Salesman Problem at Waterloo',
  homeUrl: HOME,
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { urls: Object.values(PAGES) },
  license: {
    spdx: null,
    note: 'No license stated. Facts only: names, numbers of stops and lengths',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.math.uwaterloo.ca/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'William Cook, University of Waterloo, math.uwaterloo.ca/tsp',
  stores: ['title', 'kind', 'stops', 'status', 'shortest', 'bound', 'found_by', 'solved_in'],
});
