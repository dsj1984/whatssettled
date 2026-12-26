import { defineManifest } from '@whatssettled/adapter-kit';

const HOME = 'https://www.om-db.wi.tum.de/psplib/';
/** By the number of jobs in each project. */
export const SETS = ['j30', 'j60', 'j90', 'j120'] as const;

export const manifest = defineManifest({
  id: 'psplib',
  name: 'PSPLIB',
  homeUrl: HOME,
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 3000,
  timeoutMs: 120_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { urls: SETS.map((set) => `${HOME}download_merged.php?set=${set}&mode=sm`) },
  license: {
    spdx: null,
    note: 'No license stated. Facts only: numbers of jobs, lengths of plans and bounds',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.om-db.wi.tum.de/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'PSPLIB, Technical University of Munich, om-db.wi.tum.de/psplib',
  stores: ['title', 'jobs', 'projects'],
});
