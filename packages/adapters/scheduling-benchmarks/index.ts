import {
  bestSolutionFacts,
  countOf,
  defineAdapter,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const STATUSES = { closed: true, open: false } as const;

const boundSchema = z.object({ value: z.number(), date: z.iso.date() });
const instanceSchema = z.object({
  instance: z.string().min(1),
  size: z.string().regex(/^\d+ x \d+$/),
  family_long: z.string(),
  status: z.string(),
  lower_bound: z.number(),
  upper_bound: z.number(),
  history: z.object({ lb: z.array(boundSchema), ub: z.array(boundSchema) }),
});
type Instance = z.output<typeof instanceSchema>;

const fieldsSchema = z.object({
  status: z.string(),
  jobs: z.int().positive(),
  machines: z.int().positive(),
  /** Whether a step can run on one of several machines. */
  is_flexible: z.boolean(),
  /** Who published it, and when. */
  family: z.string(),
  /** The length of the shortest schedule found. */
  shortest: z.number(),
  /** The length that no schedule can go below. */
  bound: z.number(),
  /** The day, or the year alone, from which the list has a schedule and a proof that match. */
  solved_on: z.string().nullable(),
});

const instancesIn = (item: RawItem) => z.array(instanceSchema).parse(JSON.parse(item.body));
const isFlexible = (item: RawItem) => item.name.startsWith('flexible-');

/** The first of January stands for a year when nothing more is known. */
const dayOrYear = (date: string) => (date.endsWith('-01-01') ? date.slice(0, 4) : date);

function solvedOn({ status, lower_bound, history }: Instance): string | null {
  if (status !== 'closed') return null;
  const first = (bounds: Instance['history']['lb']) =>
    bounds
      .filter(({ value }) => value === lower_bound)
      .map(({ date }) => date)
      .sort()[0];
  const [proof, schedule] = [first(history.lb), first(history.ub)];
  if (!proof || !schedule) return null;
  return dayOrYear([proof, schedule].sort()[1] ?? proof);
}

/** Workshops with jobs to plan. Each job goes from machine to machine in a set order. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    instancesIn(item).map((instance) => {
      const is_flexible = isFlexible(item);
      const [jobs = 0, machines = 0] = instance.size.split(' x ').map(Number);
      return {
        native_id: `${is_flexible ? 'flexible/' : ''}${instance.instance}`,
        url: `https://scheduleopt.github.io/benchmarks/${is_flexible ? 'fjsplib' : 'jsplib'}`,
        title: instance.instance,
        fields: {
          status: instance.status,
          jobs,
          machines,
          is_flexible,
          family: instance.family_long,
          shortest: instance.upper_bound,
          bound: instance.lower_bound,
          solved_on: solvedOn(instance),
        },
      };
    }),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { status, is_flexible, family, shortest, bound, solved_on } = fields;
    const isSolved = readStatus(STATUSES, status);
    const size = `${countOf(fields.jobs, 'job')} on ${countOf(fields.machines, 'machine')}`;
    const name = record.title ?? record.native_id;
    const choice = is_flexible
      ? 'Some steps can run on any of several machines.'
      : 'Each step needs one given machine.';
    return bestSolutionFacts({
      key: `job-shop:${record.native_id}`,
      title: `What is the shortest schedule for ${size} in “${name}”?`,
      names: [name],
      question: `A workshop has to finish ${size}. Every job goes through its steps in a set order, and a machine does one step at a time. ${choice} How soon can everything be done?`,
      subfield: 'msc:90',
      isSolved,
      word: status,
      url: record.url,
      on: solved_on,
      answer: isSolved
        ? `${shortest.toLocaleString('en-US')} units of time. No schedule is shorter`
        : `A schedule of ${shortest.toLocaleString('en-US')} units of time`,
      facts: [
        ...(isSolved
          ? []
          : [
              {
                name: 'What no schedule can beat',
                value: `${bound.toLocaleString('en-US')} units of time`,
              },
            ]),
        { name: 'Published by', value: family },
        ...(solved_on ? [{ name: 'Settled there since', value: solved_on }] : []),
      ],
    });
  },

  shapeOf: (item) => instancesIn(item).map(({ history: _, ...instance }) => instance),
  guards: { minRecords: 750, maxChangePct: 20, maxGonePct: 5 },
});
