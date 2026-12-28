import {
  defineAdapter,
  type ExternalRef,
  readStatus,
  refFromUrl,
  type StoredRecord,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { parseLeanFile } from './lean.ts';
import { manifest } from './manifest.ts';

const REPOSITORY = 'https://github.com/google-deepmind/formal-conjectures';

/** Statements that are checks or groundwork, not problems. */
const NOT_PROBLEMS = new Set(['test', 'API', 'textbook']);

const fieldsSchema = z.object({
  category: z.string(),
  collection: z.string(),
  file: z.string(),
  independent: z.literal(true).optional(),
  lean_name: z.string(),
  negated: z.boolean(),
  proofs: z.array(
    z.object({
      kind: z.string(),
      url: z.string(),
      assumes: z.array(z.string()),
      conditional: z.boolean(),
    }),
  ),
  question: z.enum(['yes_no', 'value']).nullable(),
  references: z.array(z.string()),
  statement: z.string(),
  subjects: z.array(z.string()),
  variables: z.array(z.string()),
  /** The docstring, where its license lets us show it. */
  words: z.string().min(1).optional(),
});
type Fields = z.infer<typeof fieldsSchema>;

function mathlibCommit(lakeManifest: string | undefined): string | null {
  if (!lakeManifest) return null;
  const { packages } = z
    .object({ packages: z.array(z.object({ name: z.string(), rev: z.string().optional() })) })
    .parse(JSON.parse(lakeManifest));
  return packages.find((each) => each.name === 'mathlib')?.rev ?? null;
}

/**
 * The repository has no tag for a question the usual axioms cannot settle. It
 * calls it solved and says so in the docstring, which we may not always store, so this
 * is read while parsing. Only a sentence about the tagged question itself
 * counts: a remark on a variant, or a theorem about independence, does not.
 */
function saysIndependent(doc: string): boolean {
  return /\b(?:this|the) (?:question|problem|conjecture|answer) is \**independent of ZFC\b/i.test(
    doc.replace(/\s+/g, ' '),
  );
}

/**
 * "Solved" does not say which way, and the repository has a rule for that: when
 * the answer is no, the statement is rewritten with `¬` in front. For a tagged
 * yes-or-no question the rule decides. For a claim it does not, because "there
 * is no such number" may be the conjecture itself; only a negated `∀` is taken
 * as a refuted conjecture. Everything else stays unspecified.
 */
function solvedPosition(
  fields: Fields,
): 'proved' | 'disproved' | 'independent' | 'solved_unspecified' {
  if (fields.independent) return 'independent';
  if (fields.question === 'yes_no') return fields.negated ? 'disproved' : 'proved';
  const refuted = fields.negated && /:\s*\(*\s*¬\s*\(*\s*∀/u.test(fields.statement);
  return fields.question === null && refuted ? 'disproved' : 'solved_unspecified';
}

/** Lists whose files the repository puts under CC BY 4.0 itself, whatever else they link to. */
const OWN_LISTS = new Set([
  'ErdosProblems',
  'GreensOpenProblems',
  'OpenQuantumProblems',
  'OptimizationConstants',
  'WrittenOnTheWallII',
]);
/** Its README names these as kept under another license. The notebook has none that we know of. */
const OTHER_LICENSE = new Set(['Arxiv', 'Kourovka', 'Mathoverflow', 'OEIS', 'Wikipedia']);
const OTHER_LICENSE_LINK =
  /^https?:\/\/(?:[\w-]+\.)*(?:arxiv|mathoverflow|oeis|stackexchange|wikipedia)\.(?:org|net|com)\b/i;

/** A file outside the lists can have its text from a page that it links to. */
function mayShowWords(collection: string, references: readonly string[]): boolean {
  if (OWN_LISTS.has(collection)) return true;
  return !OTHER_LICENSE.has(collection) && !references.some((url) => OTHER_LICENSE_LINK.test(url));
}

function roleOf(name: string): 'main' | 'part' | 'variant' {
  if (name.includes('.variants.')) return 'variant';
  return name.includes('.parts.') ? 'part' : 'main';
}

function refsOf(record: StoredRecord, fields: Fields): ExternalRef[] {
  const refs: ExternalRef[] = [
    { scheme: 'lean-decl', value: record.native_id, relation: 'same' },
    // A proof that assumes something unproved does not prove this statement.
    ...fields.proofs.map((proof) =>
      refFromUrl(proof.url, proof.conditional ? 'cites' : 'formal_proof'),
    ),
    ...fields.references.map((url) => refFromUrl(url, 'cites')),
  ];
  const erdos = /\/ErdosProblems\/(\d+)\.lean$/.exec(fields.file)?.[1];
  if (erdos) refs.push({ scheme: 'erdos', value: erdos, relation: 'same' });
  const oeis = /\/OEIS\/(\d+)\.lean$/.exec(fields.file)?.[1];
  if (oeis) refs.push({ scheme: 'oeis', value: `A${oeis.padStart(6, '0')}`, relation: 'cites' });
  // The file is about the problem it is named after, so the plain link adds nothing.
  const seen = new Set<string>();
  return refs.filter((ref) => {
    if (erdos && ref.relation === 'cites' && ref.scheme === 'erdos' && ref.value === erdos) {
      return false;
    }
    const key = JSON.stringify(ref);
    return !seen.has(key) && seen.add(key);
  });
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '4',

  parse(item) {
    const file = parseLeanFile(item.body);
    const collection = item.name.split('/')[1] ?? '';
    const showsWords = mayShowWords(collection, file.references);
    const url = `${REPOSITORY}/blob/main/${item.name.split('/').map(encodeURIComponent).join('/')}`;
    return file.declarations
      .filter(({ category, keyword }) => {
        return !NOT_PROBLEMS.has(category) && (keyword === 'theorem' || keyword === 'lemma');
      })
      .map((declaration) => ({
        // Lean's quotes around parts such as «2511.02892» are left out, as other
        // registries that copy these names do.
        native_id: declaration.name.replace(/[«»]/g, ''),
        url,
        title: file.title,
        fields: {
          category: declaration.category,
          collection,
          file: item.name,
          // Left out when it does not apply, so other records keep their version.
          ...(declaration.question === 'yes_no' &&
            declaration.category === 'research solved' &&
            saysIndependent(declaration.doc) && { independent: true }),
          lean_name: declaration.name,
          negated: declaration.negated,
          proofs: declaration.proofs.map((proof) => ({ ...proof, assumes: [...proof.assumes] })),
          question: declaration.question,
          references: [...file.references],
          statement: declaration.statement,
          subjects: [...declaration.subjects],
          variables: [...declaration.variables],
          ...(showsWords && declaration.doc ? { words: declaration.doc } : {}),
        },
        locator: {
          commit: item.context.commit ?? null,
          line: declaration.line,
          lean_toolchain: item.context['lean-toolchain']?.trim() ?? null,
          mathlib_commit: mathlibCommit(item.context['lake-manifest.json']),
        },
      }));
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const value = readStatus(
      { 'research open': 'open', 'research solved': solvedPosition(fields) } as const,
      fields.category,
    );
    return {
      statements: [
        {
          key: record.native_id,
          role: roleOf(record.native_id),
          label: record.native_id.split('.').at(-1) ?? record.native_id,
          kind: 'formal',
          language: 'lean4',
          body: fields.statement,
          identity_text: [...fields.variables, fields.statement].join('\n'),
          lean_name: fields.lean_name,
          context_json: {
            ...record.locator,
            file: fields.file,
            negated: fields.negated,
            variables: fields.variables,
            ...(fields.words
              ? { in_words: { text: fields.words, license_spdx: 'CC-BY-4.0' } }
              : {}),
          },
          license_spdx: 'Apache-2.0',
        },
      ],
      positions: [
        {
          statement_key: record.native_id,
          tier: 'formal',
          value,
          original_word: fields.category,
          source_url: record.url,
          // The repository does not say when a category was set.
          asserted_at: null,
        },
      ],
      refs: refsOf(record, fields),
    };
  },

  // Lean has no fields to compare, so the vocabulary of attributes stands in.
  shapeOf: (item) =>
    parseLeanFile(item.body)
      .declarations.filter((declaration) => declaration.category.startsWith('research'))
      .map((declaration) =>
        Object.fromEntries(declaration.attributes.map((attribute) => [attribute, true])),
      ),

  guards: { minRecords: 5500, maxChangePct: 5, maxGonePct: 3 },
});
