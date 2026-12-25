import { defineAdapter, firstTable, htmlToText, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const COUNTS = 'https://wiki.bbchallenge.org/wiki/Holdouts_lists';

const fieldsSchema = z.object({
  states: z.int(),
  symbols: z.int(),
  /** Machines of which nobody knows whether they ever stop. */
  holdouts: z.int(),
});

const sizeOf = (text: string, unit: 'state' | 'symbol') => {
  const size = new RegExp(`^(\\d+)-${unit}$`).exec(text)?.[1];
  if (!size) throw new Error(`"${text}" is no number of ${unit}s`);
  return Number(size);
};

/** One field for each number of states and symbols that the table has a count for. */
function countsIn(item: RawItem) {
  if (!item.body.includes('Reported holdout counts'))
    throw new Error('The table of counts is gone');
  const [head = [], ...rows] = firstTable(item.body).map((row) => row.map(htmlToText));
  return rows.flatMap(([symbols = '', ...cells]) =>
    cells.flatMap((cell, column) => {
      if (cell === '') return [];
      // "35 (formal: 37)" gives a second count, of the machines without a computer-checked proof.
      const count = /^(\d{1,3}(?:,\d{3})*)(?: \(.*\))?$/.exec(cell)?.[1];
      if (!count) throw new Error(`"${cell}" is no count`);
      return [
        {
          states: sizeOf(head[column + 1] ?? '', 'state'),
          symbols: sizeOf(symbols, 'symbol'),
          holdouts: Number(count.replaceAll(',', '')),
        },
      ];
    }),
  );
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    countsIn(item).map((fields) => {
      const { states, symbols } = fields;
      const name = symbols === 2 ? `BB(${states})` : `BB(${states},${symbols})`;
      return {
        native_id: `${states}-${symbols}`,
        url: `https://wiki.bbchallenge.org/wiki/${name}`,
        title: name,
        fields,
      };
    }),

  emit(record) {
    const { states, symbols, holdouts } = fieldsSchema.parse(record.fields);
    const key = `busy-beaver:${record.native_id}`;
    const size = `${states} states and ${symbols} symbols`;
    return {
      page: {
        key,
        title: `Busy beaver number for ${size}`,
        names: [record.title ?? ''],
        label: 'The question',
        subfields: ['msc:68', 'msc:03'],
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'The question',
          kind: 'natural',
          language: 'en',
          body: `Among all Turing machines with ${size} that stop when started on an empty tape, what is the largest number of steps one takes?`,
          identity_text: key,
          lean_name: null,
          context_json: { our_words: true },
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'formal',
          value: holdouts === 0 ? 'solved_unspecified' : 'open',
          original_word:
            holdouts === 1 ? '1 holdout' : `${holdouts.toLocaleString('en-US')} holdouts`,
          source_url: COUNTS,
          asserted_at: null,
        },
      ],
    };
  },

  shapeOf: countsIn,
  guards: { minRecords: 12, maxChangePct: 20, maxGonePct: 10 },
});
