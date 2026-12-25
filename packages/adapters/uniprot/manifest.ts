import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'uniprot',
  name: 'UniProt',
  homeUrl: 'https://www.uniprot.org',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: {
    url: 'https://rest.uniprot.org/uniprotkb/search?query=(organism_id:9606)+AND+(reviewed:true)&fields=accession,protein_name,gene_primary,protein_existence,cc_caution,protein_families,xref_proteomes,length&format=tsv&size=500',
  },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'What proteins do is not read, because much of it is about illness',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://www.uniprot.org/help/license',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'The UniProt Consortium',
  stores: ['title', 'gene', 'existence', 'caution', 'family', 'chromosome', 'length'],
});
