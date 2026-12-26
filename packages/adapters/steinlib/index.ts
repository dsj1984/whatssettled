import { bestSolutionFacts, countOf, defineAdapter, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { SETS } from './sets.ts';

/** Its name, all points, the points to join, the length of the best network, and whether that is proved. */
const rowSchema = z.tuple([
  z.string().min(1),
  z.int().positive(),
  z.int().positive(),
  z.int().positive(),
  z.boolean(),
]);
const tableSchema = z.record(z.string(), z.array(rowSchema).min(1));

const networkSchema = z.object({
  name: z.string(),
  points: z.int(),
  to_join: z.int(),
  shortest: z.int(),
  is_solved: z.boolean(),
});
const fieldsSchema = z.object({ networks: z.array(networkSchema).min(1) });
type Network = z.output<typeof networkSchema>;

const tableOf = (item: RawItem) => tableSchema.parse(JSON.parse(item.body));
const numbers = (n: number) => n.toLocaleString('en-US');

const describe = ({ points, to_join, shortest, is_solved }: Network) =>
  `Length ${is_solved ? '' : 'at most '}${numbers(shortest)}. Joins ${numbers(to_join)} of ${numbers(points)} points`;

/**
 * Networks that have to join some of their points at the lowest cost. The other points may help
 * as junctions, and choosing them is what makes the problem hard.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse: (item) =>
    Object.entries(tableOf(item)).map(([set, rows]) => ({
      native_id: set.toLowerCase(),
      url: `${manifest.homeUrl}showset.php?${set}`,
      title: set,
      fields: {
        networks: rows.map(([name, points, to_join, shortest, is_solved]) => ({
          name,
          points,
          to_join,
          shortest,
          is_solved,
        })),
      },
    })),

  emit(record) {
    const { networks } = fieldsSchema.parse(record.fields);
    const set = record.title ?? record.native_id;
    const what = SETS[set];
    if (!what) throw new Error(`Nothing is known about the set "${set}"`);
    const solved = networks.filter(({ is_solved }) => is_solved);
    const open = networks.filter(({ is_solved }) => !is_solved);
    const list = (name: string, found: readonly Network[]) =>
      found.length === 0
        ? []
        : [
            {
              name: `${name}: ${found.length}`,
              entries: found.map((network) => ({ name: network.name, text: describe(network) })),
            },
          ];
    return bestSolutionFacts({
      key: `cheapest-network:${record.native_id}`,
      title: `What is the cheapest way to join the marked points in the ${what} “${set}”?`,
      names: [set, 'Steiner tree problem'],
      question:
        'Some points of a network are marked. Which links join all of them at the lowest total cost? The way may lead through other points. This is known as the Steiner tree problem.',
      subfield: 'msc:90',
      isSolved: open.length === 0,
      isOldList: true,
      word: `${solved.length} of ${networks.length} optimal`,
      url: record.url,
      answer: null,
      facts: [
        { name: 'In this set', value: countOf(networks.length, 'network') },
        { name: 'With a proof that nothing is cheaper', value: String(solved.length) },
      ],
      topic: {
        title: 'The networks',
        findable: true,
        lists: [
          ...list('Cheapest way not known there', open),
          ...list('Cheapest way known', solved),
        ],
      },
    });
  },

  shapeOf: (item) => Object.values(tableOf(item)).flat(),
  guards: { minRecords: 42, maxChangePct: 20, maxGonePct: 5 },
});
