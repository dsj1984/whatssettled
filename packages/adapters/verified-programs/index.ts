import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const sharedShape = {
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** What the proof shows, or what it would show, in our words. */
  shown: z.string().min(1),
};

/** An entry of the Archive of Formal Proofs about a well-known method. */
const entrySchema = z.strictObject({
  ...sharedShape,
  name: z.string().min(1),
  topic: z.string(),
  /** The name of its page in the archive. */
  item: z.string(),
  on: z.iso.date(),
});

/** A property of the seL4 kernel, on one kind of processor. */
const kernelSchema = z.strictObject({
  ...sharedShape,
  title: z.string().endsWith('?'),
  status: z.enum(['proved', 'open']),
  word: z.string(),
  /** What the proof leaves out. */
  note: z.string().optional(),
});

const fieldsSchema = z.object({
  shown: z.string(),
  topic: z.string(),
  item: z.string().nullable(),
  on: z.iso.date().nullable(),
  status: z.enum(['proved', 'open']),
  word: z.string(),
  note: z.string().nullable(),
});
type Fields = z.output<typeof fieldsSchema>;

const KERNEL_PAGE = 'https://docs.sel4.systems/projects/sel4/verified-configurations.html';

function programsIn(item: RawItem): { id: string; title: string; fields: Fields }[] {
  return z
    .array(z.union([entrySchema, kernelSchema]))
    .parse(JSON.parse(item.body))
    .map((program) =>
      'item' in program
        ? {
            id: program.id,
            title: `Is there a checked proof for ${program.name}?`,
            fields: {
              shown: program.shown,
              topic: program.topic,
              item: program.item,
              on: program.on,
              status: 'proved',
              word: 'formally proved',
              note: null,
            },
          }
        : {
            id: program.id,
            title: program.title,
            fields: {
              shown: program.shown,
              topic: 'The seL4 operating system',
              item: null,
              on: null,
              status: program.status,
              word: program.word,
              note: program.note ?? null,
            },
          },
    );
}

/** Programs and methods that were proved correct, with each step of the proof checked by computer. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse: (item) =>
    programsIn(item).map(({ id, title, fields }) => ({
      native_id: id,
      url: fields.item ? `https://www.isa-afp.org/entries/${fields.item}.html` : KERNEL_PAGE,
      title,
      fields,
    })),

  emit(record) {
    const { shown, topic, on, status, word, note } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `verified-program:${record.native_id}`,
      title: record.title ?? '',
      label: status === 'proved' ? 'What is proved' : 'What a proof would show',
      question: shown,
      subfield: 'own:software-verification',
      tier: 'formal',
      value: status,
      word,
      url: record.url,
      article: record.url,
      on,
      facts: [
        { name: 'About', value: topic },
        ...(status === 'proved'
          ? [{ name: 'Checked by', value: 'The proof assistant Isabelle' }]
          : []),
        ...(note ? [{ name: 'What it leaves out', value: note }] : []),
      ],
    });
  },

  shapeOf: programsIn,
  guards: { minRecords: 90, maxChangePct: 20, maxGonePct: 5 },
});
