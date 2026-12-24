import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'nca5',
  name: 'Fifth US National Climate Assessment',
  // The government took its own site down in 2025. This is the copy by the former
  // Climate.gov team, with the text unchanged.
  homeUrl: 'https://nca5.climate.us/',
  role: 'reference',
  kind: 'file',
  state: 'shadow',
  // A finished report. It is read again only to notice a correction, or that it moved.
  cadence: 'monthly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 45,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://nca5.climate.us/' },
  license: {
    spdx: 'CC0-1.0',
    note: 'The report gives its content away in Appendix 1. Figures are not read',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://nca5.climate.us/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Fifth National Climate Assessment, US Global Change Research Program, 2023',
  stores: ['title', 'chapter', 'message', 'text', 'ratings'],
});
