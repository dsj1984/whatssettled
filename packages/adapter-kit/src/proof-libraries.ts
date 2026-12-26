import { z } from 'zod';
import { defineAdapter } from './define.ts';
import type { SourceManifest } from './manifest.ts';
import type { Adapter } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/**
 * What the readers of proof libraries share. Such a library holds proofs that a computer has
 * checked down to the axioms. Most of its theorems are small steps, so each source keeps a list
 * of those with a name that mathematicians know, and where the library proves them.
 */

const theoremSchema = z.strictObject({
  /** `theorem:` for one that `thousand-theorems` lists too, and `named-theorem:` for the rest. */
  page: z.string().regex(/^(?:theorem:Q\d+[A-Z]?|named-theorem:[a-z0-9-]+)$/),
  name: z.string().min(1),
  /** Its class in the MSC. */
  subject: z.string().regex(/^\d{2}$/),
  /** What it says, in our words. Missing where another source has the page. */
  statement: z.string().endsWith('.').optional(),
  /** What the library calls it. */
  item: z.string().min(1),
  /** The file it is in, for a library whose links need it. */
  file: z.string().optional(),
});
const fieldsSchema = theoremSchema.omit({ name: true });

type Place = Pick<z.infer<typeof theoremSchema>, 'item' | 'file'>;

export interface ProofLibrary extends Pick<Adapter, 'guards' | 'parserVersion'> {
  readonly manifest: SourceManifest;
  /** The proof assistant that checks its proofs. */
  readonly system: string;
  readonly linkTo: (place: Place) => string;
}

/** An adapter for the well-known theorems of a proof library, copied into this repository. */
export function defineProofLibrary({ system, linkTo, ...source }: ProofLibrary) {
  return defineAdapter({
    ...source,

    parse: (item) =>
      z
        .array(theoremSchema)
        .parse(JSON.parse(item.body))
        .map(({ name, ...fields }) => ({
          native_id: fields.page.replace(/^.*:/, ''),
          url: linkTo(fields),
          title: name,
          fields,
        })),

    emit(record) {
      const { page, subject, statement, item } = fieldsSchema.parse(record.fields);
      const isOurs = page.startsWith('named-theorem:');
      return listedFacts({
        key: isOurs ? page : `${source.manifest.id}:${record.native_id}`,
        page,
        title: record.title ?? record.native_id,
        label: 'The theorem',
        question: statement ?? null,
        subfield: `msc:${subject}`,
        tier: 'formal',
        value: 'proved',
        word: `proved in ${system}, as ${item}`,
        url: record.url,
        article: record.url.replace(/#.*$/, ''),
      });
    },

    shapeOf: (item) => z.array(z.unknown()).parse(JSON.parse(item.body)),
  });
}
