import { defineManifest } from '@whatssettled/adapter-kit';

export const TRACK = 'https://api.genome.ucsc.edu/getData/track?genome=hg38&track=vistaEnhancersBb';

export const manifest = defineManifest({
  id: 'vista-enhancers',
  name: 'VISTA Enhancer Browser',
  homeUrl: 'https://enhancer.lbl.gov/vista/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  // The project keeps its table on a site that is closed to robots. The UCSC Genome Browser
  // has a copy, with an address made for programs.
  file: { url: TRACK },
  license: {
    spdx: null,
    note: 'UCSC gives out the table for public and commercial use, and asks for no license. Facts only: names, places and results. No pictures or sequences are read',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://genome.ucsc.edu/license/',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'VISTA Enhancer Browser, Lawrence Berkeley National Laboratory, read through the UCSC Genome Browser',
  stores: ['title', 'chromosome', 'end', 'seen', 'start'],
});
