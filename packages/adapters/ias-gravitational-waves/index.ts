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

const LIST = 'IAS-O3a';

/**
 * A search of the detectors' public data by people outside the teams that run them. It
 * found events that the teams do not list, and gives some of theirs other odds.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  probe: async () => null,
  fetch: gwoscLists((list) => list === LIST),
  parse: parseGwosc,

  emit: (record) =>
    eventPage(record, ({ list, probability }) => {
      if (list !== LIST) throw new UnknownStatusWordError(list);
      return { value: valueOfOdds(probability) };
    }),

  shapeOf: shapeOfGwosc,
  guards: { minRecords: 42, maxChangePct: 20, maxGonePct: 2 },
});
