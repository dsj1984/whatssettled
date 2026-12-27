/**
 * Sources that give a mark, a number, a proof or a place on a list, and no words of their own
 * that fit a line. What a page prints for them is our description, so it never stands in
 * quotation marks. A source that is not here is quoted word for word. See SPEC 4.11.
 */
const DESCRIBED: ReadonlySet<string> = new Set([
  // Counts and measured values.
  'band-gaps',
  'busy-beaver',
  'designed-binders',
  'england-waters',
  'exact-numbers',
  'fusion-gain',
  'grambank',
  'gwosc',
  'ias-gravitational-waves',
  'knotinfo',
  'marine-families',
  'network-verification',
  'ngcc-dev',
  'psplib',
  'recall-investigations',
  'safer-chemicals',
  'solar-cells',
  'steinlib',
  'termination-competition',
  'weatherbench',
  // Proofs, by the name of the proof.
  'hol-light',
  'isabelle-afp',
  'math-comp',
  'mathlib',
  'metamath',
  'thousand-theorems',
  // A place on a list, or a mark beside an entry.
  'alab',
  'anonymous-masters',
  'arc-melting',
  'bible-places',
  'bird-lists',
  'culture-lists',
  'deciphered-scripts',
  'discarded-theories',
  'doubtful-texts',
  'famous-lists',
  'fda-dilirank',
  'historical-mysteries',
  'history-lists',
  'history-myths',
  'itis',
  'kourovka',
  'livertox',
  'long-bets',
  'looted-art',
  'lost-films',
  'mammal-diversity',
  'marine-names',
  'museum-paintings',
  'nasa-exoplanets',
  'open-questions',
  'orphanet',
  'phantom-islands',
  'proposed-language-families',
  'rediscovered-species',
  'rtaloop',
  'salesman-tours',
  'science-history',
  'solved-conjectures',
  'solved-games',
  'solved-physics',
  'spoliation-panel',
  'tlca',
  'uk-wrecks',
  'verified-programs',
]);

/** Whether the words on record are those of the source, and may stand in quotation marks. */
export const isQuoted = (source: string): boolean => !DESCRIBED.has(source);

/** In quotation marks only when the source says exactly this. */
export const wordsOf = (source: string, words: string): string =>
  isQuoted(source) ? `“${words}”` : words;

/** Sources of which our sentence is a prediction, such as that a compound can be made. */
const PREDICTIONS: ReadonlySet<string> = new Set([
  'alab',
  'alab-review',
  'arc-melting',
  'high-entropy-borides',
  'high-entropy-carbides',
  'high-entropy-ceramics',
  'high-entropy-oxides',
  'predicted-superconductors',
  'synthesizability',
]);

/**
 * Sources that give a table, from which an adapter makes a sentence. The sentence is ours, like
 * one with `our_words`, and the page does not credit the source with it.
 */
const STATED_BY_US: ReadonlySet<string> = new Set([
  'bird-lists',
  'civic',
  'clingen-variants',
  'cod',
  'ema-decisions',
  'fda-early-approvals',
  'flora',
  'gencc',
  'hugging-face',
  'ipcc-embers',
  'itis',
  'llm-stats',
  'mammal-diversity',
  'marine-names',
  'marine-species',
  'replication-reports',
  'reprodb',
]);

/** Whether our sentence is a prediction that a laboratory put to the test. */
export const isPrediction = (source: string): boolean => PREDICTIONS.has(source);

export const isStatedByUs = (source: string): boolean =>
  STATED_BY_US.has(source) || isPrediction(source);
