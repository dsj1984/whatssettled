import {
  type ClaimInput,
  defineAdapter,
  type EvidenceInput,
  type FactsInput,
  nameActor,
  type ParsedRecord,
  type StoredRecord,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { parseContents, parseHistory, parseScope, parseStatements, workOf } from './contents.ts';
import { manifest } from './manifest.ts';

const BLOB = 'https://github.com/openai/math/blob/main';
const OPENAI = nameActor('OpenAI', 'organization', 'https://openai.com');

const challengeFile = z.object({
  solution_module: z.string().min(1),
  theorem_names: z.array(z.string()).min(1),
  permitted_axioms: z.array(z.string()),
});

const familyFields = z.object({
  kind: z.literal('family'),
  challenges: z.array(
    z.object({
      name: z.string(),
      results: z.array(z.string()),
      solution: z.string(),
      theorems: z.array(z.string()),
      statements: z.array(z.object({ name: z.string(), statement: z.string() })).default([]),
      axioms: z.array(z.string()),
    }),
  ),
  limits: z.array(z.string()),
  manuscripts: z.array(
    z.object({
      title: z.string(),
      folder: z.string(),
      file: z.string(),
      dated: z.string().nullable(),
      abstract: z.string().default(''),
    }),
  ),
  released: z.string().nullable(),
});
const withdrawnFields = z.object({ kind: z.literal('withdrawn'), withdrawn_on: z.string() });
const fieldsSchema = z.discriminatedUnion('kind', [familyFields, withdrawnFields]);
type FamilyFields = z.infer<typeof familyFields>;

const link = (path: string) => `${BLOB}/${path.split('/').map(encodeURIComponent).join('/')}`;

function readChallenge(context: Readonly<Record<string, string>>, name: string) {
  const text = context[`lean/ComparatorChallenges/${name}.json`];
  if (text === undefined) throw new Error(`There is no comparator challenge ${name}.json`);
  const { solution_module, theorem_names, permitted_axioms } = challengeFile.parse(
    JSON.parse(text),
  );
  return {
    solution: `lean/${solution_module.replaceAll('.', '/')}.lean`,
    theorems: theorem_names,
    statements: parseStatements(
      context[`lean/ComparatorChallenges/${name}.lean`] ?? '',
      theorem_names,
    ),
    axioms: permitted_axioms,
  };
}

type Claim = Omit<ClaimInput, 'actor_role' | 'same_as' | 'about' | 'theorems'> &
  Pick<Partial<ClaimInput>, 'theorems'>;
type Paper = FamilyFields['manuscripts'][number];

function paperEvidence(paper: Paper, claim_key: string, commit: string | null): EvidenceInput {
  return {
    key: `paper:${paper.folder}`,
    claim_key,
    kind: 'paper',
    url: link(`preprints/${paper.folder}/${paper.file}`),
    version_ref: commit,
    external_id: null,
    details_json: { title: paper.title },
    stance: 'supports',
  };
}

/**
 * A claim for each result with a formal statement, and one for each manuscript.
 * A single claim for the family would say that its formal proofs cover all of it,
 * and they often do not.
 */
function emitFamily(record: StoredRecord, fields: FamilyFields): FactsInput {
  const commit = typeof record.locator.commit === 'string' ? record.locator.commit : null;
  const dates = fields.manuscripts.flatMap((paper) => paper.dated ?? []);
  const claimed_at = fields.released ?? dates.sort()[0] ?? null;
  const scopeUrl = link(`lean/docs/${record.native_id}.md`);
  const [onlyPaper, another] = fields.manuscripts;

  const claims: Claim[] = [];
  const evidence: EvidenceInput[] = [];
  const assertions: NonNullable<FactsInput['assertions']> = [];
  const assert = (claim: Claim, dimension: 'claimed' | 'formalized', value: string) =>
    assertions.push({
      claim_key: claim.key,
      dimension,
      value,
      actor_id: OPENAI.id,
      method: 'reported',
      method_detail: null,
      evidence_key: null,
      source_url: claim.source_url,
      asserted_at: claim.claimed_at,
    });

  for (const challenge of fields.challenges) {
    const claim: Claim = {
      key: `lean:${challenge.name}`,
      kind: 'result',
      title: challenge.results.join('; '),
      claimed_at,
      not_shown: fields.limits.join(' ') || null,
      source_url: scopeUrl,
      actor_ids: [OPENAI.id],
      theorems: challenge.statements,
    };
    claims.push(claim);
    evidence.push({
      key: 'proof',
      claim_key: claim.key,
      kind: 'lean_proof',
      url: link(challenge.solution),
      version_ref: commit,
      external_id: null,
      details_json: {
        permitted_axioms: challenge.axioms,
        statement_url: link(`lean/ComparatorChallenges/${challenge.name}.lean`),
        theorem_names: challenge.theorems,
      },
      stance: 'supports',
    });
    // With several manuscripts, the repository does not say which one a proof goes with.
    if (onlyPaper && !another) evidence.push(paperEvidence(onlyPaper, claim.key, commit));
    assert(claim, 'claimed', 'asserted');
    assert(claim, 'formalized', 'full_proof');
  }
  for (const paper of fields.manuscripts) {
    const item = paperEvidence(paper, `paper:${paper.folder}`, commit);
    const claim: Claim = {
      key: item.claim_key,
      kind: 'result',
      title: paper.title,
      claimed_at: fields.released ?? paper.dated,
      not_shown: null,
      source_url: item.url,
      actor_ids: [OPENAI.id],
    };
    claims.push(claim);
    evidence.push(item);
    assert(claim, 'claimed', 'asserted');
  }
  const papers = fields.manuscripts.flatMap((paper) => {
    const dated = paper.dated ?? fields.released;
    if (dated === null) return [];
    return [
      {
        key: workOf(paper.folder),
        title: paper.title,
        abstract: paper.abstract,
        part_of: record.title,
        url: link(`preprints/${paper.folder}/${paper.file}`),
        authors: [OPENAI.name],
        dated,
      },
    ];
  });
  return { actors: [OPENAI], claims, evidence, assertions, papers };
}

function emitWithdrawn(record: StoredRecord, withdrawn_on: string): FactsInput {
  const key = 'paper';
  return {
    actors: [OPENAI],
    claims: [
      {
        key,
        kind: 'result',
        title: record.title ?? record.native_id,
        claimed_at: null,
        not_shown: null,
        source_url: record.url,
        actor_ids: [OPENAI.id],
      },
    ],
    assertions: [
      {
        claim_key: key,
        dimension: 'claimed',
        value: 'withdrawn',
        actor_id: OPENAI.id,
        method: 'reported',
        method_detail: null,
        evidence_key: null,
        source_url: record.url,
        asserted_at: withdrawn_on,
      },
    ],
  };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '3',

  parse(item) {
    const { context } = item;
    const history = parseHistory(context['history.md'] ?? '');
    const locator = { commit: context.commit ?? null };
    const families = parseContents(item.body).map((family): ParsedRecord => {
      const scope = parseScope(context[`lean/docs/${family.number}.md`] ?? '');
      const announced = [`family-${family.number}`, ...family.manuscripts.map((m) => m.folder)]
        .flatMap((key) => history.announced.get(key) ?? [])
        .sort();
      return {
        native_id: family.number,
        url: `${BLOB}/CONTENTS.md`,
        title: family.title,
        fields: {
          kind: 'family',
          challenges: [...scope.results].map(([name, results]) => ({
            name,
            results: [...results],
            ...readChallenge(context, name),
          })),
          limits: [...scope.limits],
          manuscripts: family.manuscripts.map((manuscript) => ({ ...manuscript })),
          released: announced[0] ?? null,
        },
        locator,
      };
    });
    // Withdrawn manuscripts leave the contents, and only their titles are listed.
    const withdrawn = history.withdrawn.map(
      ({ title, on }): ParsedRecord => ({
        native_id: `withdrawn:${title}`,
        url: `${BLOB}/history.md`,
        title,
        fields: { kind: 'withdrawn', withdrawn_on: on },
        locator,
      }),
    );
    return [...families, ...withdrawn];
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    return fields.kind === 'family'
      ? emitFamily(record, fields)
      : emitWithdrawn(record, fields.withdrawn_on);
  },

  shapeOf: ({ context }) =>
    Object.entries(context)
      .filter(([name]) => name.endsWith('.json'))
      .map(([, text]) => JSON.parse(text)),

  guards: { minRecords: 370, maxChangePct: 5, maxGonePct: 2 },
});
