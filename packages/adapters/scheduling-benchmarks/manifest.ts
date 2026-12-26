import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'scheduling-benchmarks',
  name: 'JSPLib and FJSPLib',
  homeUrl: 'https://scheduleopt.github.io/benchmarks/',
  role: 'registry',
  kind: 'git',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  git: {
    url: 'https://github.com/ScheduleOpt/benchmarks.git',
    include: ['/jobshop/solutions/bks.json', '/flexible-jobshop/solutions/bks.json'],
  },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, sizes, bounds and their dates. No text is copied',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://github.com/ScheduleOpt/benchmarks/blob/main/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'JSPLib and FJSPLib, scheduleopt.github.io/benchmarks',
  stores: [
    'title',
    'status',
    'jobs',
    'machines',
    'is_flexible',
    'family',
    'shortest',
    'bound',
    'solved_on',
  ],
});
