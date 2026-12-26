import { bestSolutionFacts, defineAdapter, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const solutionSchema = z.object({
  /** The settings that ten projects were made with. */
  parameter: z.int().positive(),
  instance: z.int().positive(),
  upper_bound: z.int().positive(),
  /** Missing where the shortest plan is known. */
  lower_bound: z.int().positive().nullish(),
  is_proven_optimal: z.boolean(),
});
const fileSchema = z.object({
  instance_set: z.string().regex(/^j\d+$/),
  solutions: z.array(solutionSchema).min(1),
});

const projectSchema = z.object({
  number: z.int().positive(),
  /** The length of the shortest plan found. */
  shortest: z.int().positive(),
  /** The length that no plan can go below, where the two do not meet. */
  bound: z.int().positive().nullable(),
  is_solved: z.boolean(),
});
const fieldsSchema = z.object({
  jobs: z.int().positive(),
  projects: z.array(projectSchema).min(1),
});
type Project = z.output<typeof projectSchema>;

const fileOf = (item: RawItem) => fileSchema.parse(JSON.parse(item.body));

function lengthOf({ is_solved, shortest, bound }: Project): string {
  if (is_solved) return `${shortest} units of time. No plan is shorter`;
  return bound === null
    ? `At most ${shortest} units of time`
    : `Between ${bound} and ${shortest} units of time`;
}

/**
 * Projects whose jobs wait for one another and share workers and machines. The library made them
 * ten at a time with the same settings, and each ten share a page here.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { instance_set: set, solutions } = fileOf(item);
    const jobs = Number(set.slice(1));
    return [...new Set(solutions.map(({ parameter }) => parameter))].map((setting) => ({
      native_id: `${set}-${setting}`,
      url: `${manifest.homeUrl}getdata_sm.php`,
      title: `${set}-${setting}`,
      fields: {
        jobs,
        projects: solutions
          .filter(({ parameter }) => parameter === setting)
          .map(({ instance, upper_bound, lower_bound, is_proven_optimal }) => ({
            number: instance,
            shortest: upper_bound,
            bound: is_proven_optimal ? null : (lower_bound ?? null),
            is_solved: is_proven_optimal,
          }))
          .sort((a, b) => a.number - b.number),
      },
    }));
  },

  emit(record) {
    const { jobs, projects } = fieldsSchema.parse(record.fields);
    const solved = projects.filter(({ is_solved }) => is_solved);
    const open = projects.filter(({ is_solved }) => !is_solved);
    const list = (name: string, found: readonly Project[]) =>
      found.length === 0
        ? []
        : [
            {
              name: `${name}: ${found.length}`,
              entries: found.map((project) => ({
                name: `Project ${project.number}`,
                text: lengthOf(project),
              })),
            },
          ];
    return bestSolutionFacts({
      key: `project-plan:${record.native_id}`,
      title: `What is the quickest plan for each of the ${jobs}-job projects in “${record.native_id}”?`,
      names: [record.native_id],
      question: `Each project has ${jobs} jobs. Some must wait until others are done, and all share a few kinds of workers or machines, of which there are never enough. When should each job start so that the project ends as soon as possible?`,
      subfield: 'msc:90',
      isSolved: open.length === 0,
      word: `${solved.length} of ${projects.length} proven optimal`,
      url: record.url,
      answer: null,
      facts: [
        { name: 'Projects in this set', value: String(projects.length) },
        { name: 'With a plan that nothing can beat', value: String(solved.length) },
      ],
      topic: {
        title: 'The projects',
        lists: [
          ...list('Quickest plan not known yet', open),
          ...list('Quickest plan known', solved),
        ],
      },
    });
  },

  shapeOf: (item) => fileOf(item).solutions,
  guards: { minRecords: 200, maxChangePct: 20, maxGonePct: 5 },
});
