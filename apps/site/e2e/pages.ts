/** One address for each page type. Add a line with each new type. */
export const PAGES = {
  home: '/',
  problem: '/p/P7-birch-and-swinnerton-dyer-conjecture',
  conflicting: '/p/P900-example-two-checked-claims-with-opposite-results',
  // Its title has a letter that needs the extra font files.
  accepted: '/p/P901-example-accepted-by-a-journal-with-a-name-like-erdos',
  withdrawn: '/p/P902-example-a-claim-that-was-withdrawn',
  noClaims: '/p/P903-example-no-claims-a-source-that-stopped-answering-and-b-odd-b-characters',
  manyParts: '/p/P920-example-many-parts-and-two-sources-against-one',
  unnamed: '/p/P921-example-a-checked-proof-with-no-named-author',
  submitted: '/p/P922-example-a-proof-registered-by-a-submitter',
  papers: '/p/P930-example-new-papers-and-no-claim-on-record',
  finding: '/p/P941-example-a-finding-with-repeats-that-differ',
  retracted: '/p/P940-example-a-finding-taken-back-by-its-publisher',
  result: '/p/P962-example-a-result-that-came-out-lower',
  medical: '/p/P949-example-a-finding-about-health',
  topic: '/p/P1400-example-which-species-of-an-example-family-are-settled',
  disease: '/p/P1413-example-a-disease-without-a-cure',
  listed: '/p/P1200-example-a-planet-that-two-lists-see-differently',
  scheme: '/p/P1102-example-a-scheme-with-a-weakness',
  period: '/p/P1108-example-a-period-dated-in-two-ways',
  question: '/p/P1240-example-a-question-with-formulas',
  findings: '/browse/field/psychology',
  browse: '/browse',
  prize: '/browse/with/a-prize',
  goodForAi: '/browse/with/good-for-ai',
  combined: '/browse?field=mathematics/number-theory&status=open',
  field: '/browse/field/mathematics/number-theory/2',
  status: '/browse/status/disputed',
  family: '/browse/group/disputed',
  disagreements: '/disagreements',
  reason: '/disagreements/reason/different-versions',
  settled: '/settled',
  rings: '/browse/field/physics',
  waits: '/waits',
  changes: '/changes',
  changesIn: '/changes/life',
  ours: '/changes/ours',
  search: '/search?q=conjecture',
  howItWorks: '/how-it-works',
  corrections: '/how-it-works/corrections',
  sources: '/sources',
  api: '/api',
  about: '/about',
  donate: '/donate',
  notFound: '/not-a-page',
} as const;

/** The most a first visit may download, compressed, fonts included. SPEC 5.8. */
export const PAGE_BUDGET = 100_000;
export const SCRIPT_BUDGET = 10_000;
/** Lists search and filter in the browser. */
export const LIST_SCRIPT_BUDGET = 11_000;
