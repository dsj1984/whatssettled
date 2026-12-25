import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'uspstf',
  name: 'US Preventive Services Task Force',
  homeUrl: 'https://uspstf.ahrq.gov/uspstf/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  // uspreventiveservicestaskforce.org, the address people know, leads here.
  // The crawl delay that robots.txt asks for.
  minIntervalMs: 5000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: {
    url: 'https://uspstf.ahrq.gov/uspstf/topic_search_results?topic_status=P',
  },
  license: {
    spdx: null,
    note: 'May be reproduced unchanged with credit. We keep the topic, the group, the grade and the date',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://uspstf.ahrq.gov/uspstf/recommendation-topics/copyright-notice',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'U.S. Preventive Services Task Force, published recommendations',
  stores: ['title', 'topic', 'group', 'grade', 'date', 'subfield'],
});
