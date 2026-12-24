import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'pqc-zoo',
  name: 'PQShield Signatures Zoo',
  homeUrl: 'https://pqshield.github.io/nist-sigs-zoo/',
  role: 'registry',
  kind: 'git',
  state: 'shadow',
  cadence: 'daily',
  minIntervalMs: 0,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['security'],
  git: {
    url: 'https://github.com/PQShield/nist-sigs-zoo.git',
    include: ['/data/schemes/*.yaml', '/data/kems/*.yaml'],
    context: [],
  },
  // Share-alike text would bind our own data, so only facts and links are taken.
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Names, flags, numbers and links only. The wording of its notes is never stored',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://github.com/PQShield/nist-sigs-zoo/blob/main/LICENSE.md',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'PQShield and Thom Wiggers, NIST PQC Signatures Zoo',
  stores: [
    'title',
    'ngcc',
    'primitive',
    'category',
    'version',
    'version_date',
    'sets',
    'broken_sets',
    'broken',
    'warning',
    'code_findings',
    'papers',
    'programmes',
  ],
});
