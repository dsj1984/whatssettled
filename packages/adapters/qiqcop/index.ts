import { defineAdapter, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const entrySchema = z.object({
  id: z.string().regex(/^op_[0-9a-f]{16}$/),
  title: z.string().min(1),
  status: z.string(),
  statement: z.string().min(1),
  fields: z.array(z.string()).min(1),
  url: z.url({ protocol: /^https$/ }),
  created: z.iso.date(),
  updated: z.iso.date(),
});
const fieldsSchema = entrySchema.omit({ id: true, title: true, url: true });
const indexSchema = z.object({ problems: z.array(z.unknown()) });

/** The Zoo does not say in its list which way a question was settled. */
const STATUS = { Unsolved: 'open', Solved: 'solved_unspecified' } as const;

/** Parts of the subject that belong to another class as well. */
const ALSO_IN: Readonly<Record<string, string>> = {
  'Quantum Algorithms': 'msc:68',
  'Quantum Complexity': 'msc:68',
  'Quantum Many-Body Theory': 'msc:82',
};

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return indexSchema.parse(JSON.parse(item.body)).problems.map((raw) => {
      const { id, title, url, ...fields } = entrySchema.parse(raw);
      return { native_id: id, url, title, fields };
    });
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const key = record.native_id;
    const others = fields.fields.flatMap((name) => ALSO_IN[name] ?? []);
    return {
      page: {
        key: `qiqcop:${key}`,
        title: record.title ?? key,
        label: 'The question',
        subfields: [...new Set(['msc:81P', ...others])],
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'The question',
          kind: 'natural',
          language: 'en',
          body: fields.statement,
          identity_text: fields.statement,
          lean_name: null,
          context_json: {
            facts: [
              { name: 'Listed since', value: fields.created },
              { name: 'Last edited there', value: fields.updated },
            ],
          },
          license_spdx: 'CC-BY-4.0',
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'formal',
          value: readStatus(STATUS, fields.status),
          original_word: fields.status,
          source_url: record.url,
          // The list dates the last edit of a page, and not its status.
          asserted_at: null,
        },
      ],
    };
  },

  shapeOf: (item) => indexSchema.parse(JSON.parse(item.body)).problems,
  guards: { minRecords: 200, maxChangePct: 20, maxGonePct: 5 },
});
