import {
  defineAdapter,
  type HttpClient,
  htmlToText,
  listedFacts,
  nameActor,
  type ParsedRecord,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { claimUrl, manifest, REGISTER_URL } from './manifest.ts';
import { askWhether, effectOf, foodOf, tidy } from './wording.ts';

const STATUSES = {
  HCCS_AUTHORISED: { value: 'confirmed', word: 'Authorised' },
  HCCS_NON_AUTHORISED: { value: 'refuted', word: 'Non-authorised' },
} as const;

/** A tree of names and values, as the portal sends each entry. */
interface Node {
  readonly value: unknown;
  readonly valueIdentifier: string | null;
  readonly childrenValues: readonly Node[];
}
const nodeSchema: z.ZodType<Node> = z.lazy(() =>
  z.object({
    value: z.unknown(),
    valueIdentifier: z.string().nullable(),
    childrenValues: z.array(nodeSchema),
  }),
);

/** One entry of the register, without what this adapter has no use for, such as doses. */
const claimSchema = z.strictObject({
  code: z.string().regex(/^POL-HC-\d+$/),
  status: z.string(),
  food: z.string(),
  /** What the food is said to do, as the scientists of the EU put it. Empty for some claims. */
  effect: z.string(),
  claim: z.string(),
  reasons: z.array(z.string()),
  opinion: z.string(),
  opinion_url: z.string(),
});
type Claim = z.output<typeof claimSchema>;

const fieldsSchema = claimSchema.omit({ code: true, reasons: true });

/** The codes of the refusals that say that the evidence does not show the effect. */
const NOT_SHOWN: ReadonlySet<string> = new Set([
  'HC_RR_24',
  'HC_RR_29',
  'HC_RR_32',
  'HC_RR_130',
  'HC_RR_132',
  'HC_RR_167',
  'HC_RR _20200',
  'HC_RR _20201',
  'HC_RR _20202',
  'HC_RR _20203',
  'HC_RR _23140',
]);
/** Halves of a sentence, which stand beside one of the codes above. */
const OPENINGS: ReadonlySet<string> = new Set(['HC_RR_22', 'HC_RR_26', 'HC_RR_28', 'HC_RR_168']);

function valuesIn(node: Node, found = new Map<string, string[]>()): Map<string, string[]> {
  for (const child of node.childrenValues) {
    const { value, valueIdentifier: name } = child;
    if (name && value !== null && value !== '')
      found.set(name, [...(found.get(name) ?? []), String(value)]);
    valuesIn(child, found);
  }
  return found;
}

async function* fetchClaims(http: HttpClient): AsyncIterable<RawItem> {
  const { body } = await http.get(REGISTER_URL);
  const claims = z
    .array(nodeSchema)
    .parse(JSON.parse(body))
    .map((entry): Claim => {
      const values = valuesIn(entry);
      const text = (name: string) => tidy(htmlToText(values.get(name)?.[0] ?? ''));
      return claimSchema.parse({
        code: text('policyItemCode'),
        status: text('hcClaimStatus'),
        food: text('hcNutSubFoodCat'),
        effect: text('hcHealthRelationship'),
        claim: text('hcClaim'),
        reasons: values.get('hcReasonsForNonAuth') ?? [],
        opinion: text('hcEfsaQuestionNbr'),
        opinion_url: text('hcEfsaQuestionUrl'),
      });
    });
  yield {
    name: 'claims.json',
    url: REGISTER_URL,
    body: JSON.stringify(claims.toSorted((a, b) => numberOf(a) - numberOf(b))),
    context: {},
  };
}

const numberOf = ({ code }: Pick<Claim, 'code'>) => Number(code.split('-').at(-1));
const claimsOf = (item: RawItem) => z.array(claimSchema).parse(JSON.parse(item.body));

/** Refusals for another reason, such as a claim about losing weight fast, say nothing about truth. */
function isAnswer({ status, reasons }: Claim): boolean {
  if (status !== 'HCCS_NON_AUTHORISED') return Object.hasOwn(STATUSES, status);
  return (
    reasons.some((code) => NOT_SHOWN.has(code)) &&
    reasons.every((code) => NOT_SHOWN.has(code) || OPENINGS.has(code))
  );
}

const LONGEST_CLAIM = 150;
/** Medicine has no page about amounts. */
const AMOUNT = /\d\s?(?:mg|g|ml)\b/;

/** Some claims leave the food out, and say only that "it" helps. */
const namesFood = ({ food, claim }: Claim) => {
  const [first] = food.match(/\p{L}{3,}/u) ?? [];
  return first !== undefined && claim.toLowerCase().includes(first.toLowerCase());
};

/** Null for an entry that cannot be asked in one short question. */
function titleOf(entry: Claim): string | null {
  const food = foodOf(entry.food);
  const effect = effectOf(entry.effect);
  if (food && effect) return askWhether(food, effect);
  // Claims about children and about the risk of a disease have no effect in a field of its own.
  const { claim } = entry;
  if (entry.effect !== '' || claim.length > LONGEST_CLAIM || !namesFood(entry)) return null;
  if (AMOUNT.test(claim) || claim.includes('?')) return null;
  return `Is this claim about food true: “${claim.replace(/\.$/, '')}”?`;
}

/**
 * One record for each question. Several companies asked for the same claim, and the EU can refuse
 * it for one use and allow it for another. An effect that is allowed was shown, so that decides.
 */
function parseClaims(item: RawItem): ParsedRecord[] {
  const questions = new Map<string, { title: string; claims: Claim[] }>();
  for (const claim of claimsOf(item)) {
    const title = isAnswer(claim) ? titleOf(claim) : null;
    if (title === null) continue;
    const key = title.toLowerCase().replace(/\([^)]*\)|[^\p{L}\p{N}]/gu, '');
    const question = questions.get(key) ?? { title, claims: [] };
    question.claims.push(claim);
    questions.set(key, question);
  }
  return [...questions.values()].flatMap(({ title, claims }) => {
    // The first entry names the page for good, whichever of them decides.
    const [first] = claims;
    const decides = claims.find(({ status }) => status === 'HCCS_AUTHORISED') ?? first;
    if (!first || !decides) return [];
    const { code, reasons: _, ...fields } = decides;
    return [{ native_id: first.code, url: claimUrl(code), title, fields }];
  });
}

/** What food does for health, by the list of what a label in the EU may say. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  // The portal gives no date of the last change.
  probe: async () => null,
  fetch: ({ http }) => fetchClaims(http),
  parse: parseClaims,

  emit(record) {
    const { status, food, claim, opinion, opinion_url } = fieldsSchema.parse(record.fields);
    const { value, word } = readStatus(STATUSES, status);
    return listedFacts({
      key: `eu-health-claim:${record.native_id}`,
      title: record.title ?? claim,
      label: 'The question',
      question: null,
      // Nutrition and dietetics.
      subfield: '2916',
      tier: 'empirical',
      value,
      word,
      url: record.url,
      article: record.url,
      saidBy: nameActor('the European Union', 'organization'),
      facts: [
        { name: 'Food, as the register names it', value: food },
        { name: 'Claim that was asked for', value: claim },
        {
          name: 'What the decision means',
          value:
            value === 'confirmed'
              ? 'A label may say this, under conditions. The effect was shown'
              : 'A label may not say this. The evidence did not show the effect',
        },
        ...(URL.canParse(opinion_url)
          ? [
              {
                name: 'Opinion of the European Food Safety Authority',
                value: opinion,
                url: opinion_url.replace(/^http:/, 'https:'),
              },
            ]
          : []),
      ],
    });
  },

  shapeOf: (item) => claimsOf(item),
  guards: { minRecords: 900, maxChangePct: 10, maxGonePct: 5 },
});
