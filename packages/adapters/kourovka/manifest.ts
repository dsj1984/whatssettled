import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'kourovka',
  name: 'Kourovka Notebook',
  homeUrl: 'https://arxiv.org/abs/1401.0300',
  role: 'reference',
  kind: 'json-api',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  // The notebook is a PDF. UnsolvedMath has its entries as data, and Hugging Face can filter them.
  api: {
    baseUrl: 'https://datasets-server.huggingface.co',
    path: '/filter',
    query: {
      dataset: 'ulamai/UnsolvedMath',
      config: 'default',
      split: 'train',
      where: `"set_id"=10 AND "status"='solved' AND "background" LIKE '%Archive of Solved Problems%'`,
      orderby: '"id"',
    },
    paging: {
      style: 'offset',
      itemsKey: 'rows',
      totalKey: 'num_rows_total',
      limitParam: 'length',
      pageSize: 100,
    },
  },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The license of UnsolvedMath. The notebook has none, so only facts are stored: numbers, names, years and papers',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://huggingface.co/terms-of-service',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution:
    'The Kourovka Notebook, eds. E. I. Khukhro and V. D. Mazurov, as recorded in UnsolvedMath',
  stores: ['title', 'posed_by', 'posed_in', 'solution'],
});
