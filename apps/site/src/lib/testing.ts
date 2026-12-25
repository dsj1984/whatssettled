import { SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { buildStates } from '../fixtures/states.ts';
import { indexDataset, must, type SiteIndex } from './dataset.ts';
import { buildProblemPage } from './problem-page.ts';

/** The test dataset, shared by the unit tests. */
export const states = indexDataset(buildStates(), { asOf: SAMPLE_AS_OF, sample: true });

export function pageOf(problemId: string, index: SiteIndex = states) {
  return buildProblemPage(index, must(index.problems, problemId));
}
