import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'uk-wrecks',
  name: 'UK Hydrographic Office wrecks',
  homeUrl: 'https://emodnet.ec.europa.eu/en/extensive-wreck-data-set-now-available-emodnet',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/uk-wrecks/answers', extensions: ['.json'] },
  license: {
    spdx: 'OGL-UK-3.0',
    note: 'Open Government Licence. Changed: names are in normal case, dates are written out, and the questions and answers are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'UK Hydrographic Office, through EMODnet. Contains public sector information licensed under the Open Government Licence v3.0',
  stores: [
    'title',
    'agency',
    'agency_id',
    'decided',
    'details',
    'entry',
    'list',
    'quote',
    'subfield',
    'topic',
    'verdict',
    'word',
  ],
});
