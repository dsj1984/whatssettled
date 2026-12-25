import { decodeEntities, defineAdapter } from '@whatssettled/adapter-kit';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** The proof assistants the list follows, by its own keys. */
const ASSISTANTS = {
  hol_light: 'HOL Light',
  isabelle: 'Isabelle',
  lean: 'Lean',
  metamath: 'Metamath',
  mizar: 'Mizar',
  rocq: 'Rocq',
} as const;

const work = z.array(z.object({ status: z.enum(['formalized', 'statement']) })).optional();
const entrySchema = z.object({
  wikidata: z.string().regex(/^Q\d+$/),
  id_suffix: z.string().optional(),
  msc_classification: z.coerce.string().regex(/^\d{1,2}$/),
  wikipedia_links: z.array(z.string()).default([]),
  hol_light: work,
  isabelle: work,
  lean: work,
  metamath: work,
  mizar: work,
  rocq: work,
});

const fieldsSchema = z.object({
  /** The page in Wikipedia, such as "Hurwitz's theorem (complex analysis)". */
  article: z.string().nullable(),
  subject: z.string(),
  /** The proof assistants in which somebody has written out the proof. */
  formalized: z.array(z.string()),
});

/**
 * Physics, economics and engineering, and `00`, which the list uses for physics too.
 * A theorem there follows from a model of the world, and its page says so. One with a formal
 * proof is exact enough. Information theory, `94`, is mathematics.
 */
const RESTS_ON_A_MODEL = /^(?:00|7\d|8\d|9[0-3])$/;

const ABOUT_THE_MODEL =
  'It follows from the assumptions of a model. The proof does not show that the world always meets them.';

/**
 * Called theorems, and argued about: a principle, a rule of thumb, or a proof that covers only
 * part of what the name stands for. With a formal proof one gets a page all the same.
 */
const NOT_QUITE_PROVED: ReadonlySet<string> = new Set([
  'Q1050037', // Coase theorem
  'Q1376515', // No-hair theorem
  'Q17002391', // Arrow-Lind theorem
  'Q2733672', // Price's theorem
  'Q4713046', // Alchian–Allen theorem
  'Q5136698', // Cluster decomposition theorem
  'Q6760432', // Marginal value theorem
  'Q7644264', // Supersymmetry nonrenormalization theorems
  'Q899853', // H-theorem
]);

/** OpenAlex: Mathematical Physics. The list files most of physics under "general". */
const PHYSICS = '2610';
/** The one in `00` that is about something else, which is optimization. */
const NO_FREE_LUNCH = 'Q7045226';

function subfieldOf(id: string, subject: string): string {
  if (id === NO_FREE_LUNCH) return 'msc:90';
  return subject === '00' ? PHYSICS : `msc:${subject}`;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const [, head = ''] = /^---\r?\n(.*?)\r?\n---\s*$/s.exec(item.body.trim()) ?? [];
    const title = /^# (.+)$/m.exec(head)?.[1];
    if (title === undefined) throw new Error(`${item.name} has no title`);
    const entry = entrySchema.parse(parseYaml(head));
    const id = `${entry.wikidata}${entry.id_suffix ?? ''}`;
    const link = /^\[\[([^\]|#]+)(\|[^\]]*)?\]\]$/.exec(entry.wikipedia_links[0] ?? '')?.[1];
    return [
      {
        native_id: id,
        url: `https://1000-plus.github.io/all?length=-1#${id}`,
        title: decodeEntities(title).trim(),
        fields: {
          article: link ? decodeEntities(link).trim() : null,
          subject: entry.msc_classification.padStart(2, '0'),
          formalized: Object.entries(ASSISTANTS).flatMap(([key, name]) =>
            entry[key as keyof typeof ASSISTANTS]?.some(({ status }) => status === 'formalized')
              ? [name]
              : [],
          ),
        },
        locator: { commit: item.context.commit ?? null },
      },
    ];
  },

  emit(record) {
    const { article, subject, formalized } = fieldsSchema.parse(record.fields);
    const key = record.native_id;
    const isAboutAModel = RESTS_ON_A_MODEL.test(subject) && formalized.length === 0;
    if (isAboutAModel && NOT_QUITE_PROVED.has(key)) return {};
    const name = record.title ?? key;
    // Several theorems share a name, and the article says which one it is.
    const title = article?.startsWith(`${name} (`) ? article : name;
    // Some lead to an article about something wider, such as "Cubic equation".
    const isName = article !== null && /theorem|conjecture|lemma|formula/i.test(article);
    const names = new Set([name, ...(isName ? [article] : [])]);
    names.delete(title);
    const systems = new Intl.ListFormat('en', { type: 'conjunction' }).format(formalized);
    return {
      page: {
        key: `theorem:${key}`,
        title,
        names: [...names],
        label: 'The theorem',
        subfields: [subfieldOf(key, subject)],
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'The theorem',
          kind: 'natural',
          language: 'en',
          // The list has names and no wordings.
          body: null,
          identity_text: `theorem:${key}`,
          lean_name: null,
          context_json: isAboutAModel
            ? {
                facts: [{ name: 'What the proof covers', value: ABOUT_THE_MODEL }],
                our_words: true,
              }
            : {},
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'formal',
          value: 'proved',
          original_word: systems ? `theorem, formalized in ${systems}` : 'theorem',
          source_url: record.url,
          asserted_at: null,
        },
      ],
    };
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 1000, maxChangePct: 20, maxGonePct: 5 },
});
