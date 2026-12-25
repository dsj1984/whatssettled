import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'smithsonian-volcanoes',
  name: 'Smithsonian Global Volcanism Program',
  homeUrl: 'https://volcano.si.edu/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: {
    url: 'https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows?service=WFS&version=2.0.0&request=GetFeature&typeName=GVP-VOTW:Smithsonian_VOTW_Holocene_Volcanoes&outputFormat=application/json&propertyName=Volcano_Number,Volcano_Name,Country,Primary_Volcano_Type,Evidence_Category,Last_Eruption_Year',
  },
  license: {
    spdx: 'CC0-1.0',
    note: 'CC0 except where it says otherwise. Its descriptions and photos are not read',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://volcano.si.edu/gvp_termsofuse.cfm',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Volcanoes of the World, Global Volcanism Program, Smithsonian Institution',
  stores: ['title', 'evidence', 'country', 'type', 'last_eruption'],
});
