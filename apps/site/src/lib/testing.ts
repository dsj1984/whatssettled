import { SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { buildStates } from '../fixtures/states.ts';
import { indexDataset, must } from './dataset.ts';
import { buildProblemPage } from './problem-page.ts';

/** The test dataset, shared by the unit tests. */
export const states = indexDataset(buildStates(), { asOf: SAMPLE_AS_OF, sample: true });

export function pageOf(problemId: string) {
  return buildProblemPage(states, must(states.problems, problemId));
}
