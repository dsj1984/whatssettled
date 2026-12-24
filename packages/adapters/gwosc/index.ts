import {
  defineAdapter,
  eventPage,
  gwoscLists,
  parseGwosc,
  shapeOfGwosc,
  UnknownStatusWordError,
  valueOfOdds,
} from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Another group's list, and signals from before there was a detection. One of those was a drill. */
const NOT_OURS = ['GWTC', 'IAS-O3a', 'Initial_LIGO_Virgo'];

/** A new list comes with every observing run, so its name is read by its form. */
const KINDS: readonly (readonly [RegExp, 'confident' | 'marginal' | 'dropped' | 'paper'])[] = [
  [/^GWTC-[\d.]+(?:-confident)?$/, 'confident'],
  [/marginal$/, 'marginal'],
  [/^GWTC-[\d.]+-auxiliary$/, 'dropped'],
  [/^O\d.*_Discovery_Papers$|^O1_O2-Preliminary$/, 'paper'],
];

function kindOf(list: string) {
  const kind = KINDS.find(([form]) => form.test(list))?.[1];
  if (!kind) throw new UnknownStatusWordError(list);
  return kind;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  probe: async () => null,
  fetch: gwoscLists((list) => !NOT_OURS.includes(list)),
  parse: parseGwosc,

  emit: (record) =>
    eventPage(record, ({ list, probability }) => {
      switch (kindOf(list)) {
        case 'confident':
        case 'paper':
          return { value: valueOfOdds(probability) };
        case 'marginal':
          return { value: 'candidate', note: 'Listed as marginal' };
        case 'dropped':
          return {
            value: 'candidate',
            note: 'On an earlier list, and left out after a new analysis',
          };
      }
    }),

  shapeOf: shapeOfGwosc,
  guards: { minRecords: 480, maxChangePct: 20, maxGonePct: 2 },
});
