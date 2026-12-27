import {
  defineAdapter,
  doiUrl,
  type FactsInput,
  normalizeDoi,
  type ParsedRecord,
  parseCsv,
  type RawItem,
  readStatus,
  stripTags,
  teamActor,
  zenodoFile,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { authorsOf } from './authors.ts';
import { manifest } from './manifest.ts';

const repeatSchema = z.object({
  /** FORRT's own number, which it never changes or gives to another record. */
  id: z.string().regex(/^[A-Z]+-\d+$/),
  type: z.string(),
  authors: z.string(),
  title: z.string(),
  year: z.string().nullable(),
  url: z.string(),
  /** What stands for the study when two repeats could share an address. */
  key: z.string(),
  /** Of the paper that reports it, when the link above leads elsewhere. */
  doi: z.string().optional(),
  /** Null when the names were not available to compare. */
  shares_authors: z.boolean().nullable(),
  outcome: z.string().nullable(),
  computation: z.string().nullable(),
  robustness: z.string().nullable(),
  project: z.string(),
});
type Repeat = z.output<typeof repeatSchema>;

const fieldsSchema = z.object({
  authors: z.string(),
  year: z.string().nullable(),
  doi: z.string().nullable(),
  openalex: z.string().nullable(),
  link: z.string(),
  repeats: z.array(repeatSchema).min(1),
});
type Fields = z.output<typeof fieldsSchema>;

const TYPES = { replication: 'replicated', reproduction: 'reproduced' } as const;

/** New data. Null is on record, and says neither that it was found again nor that it was not. */
const OUTCOMES = {
  successful: 'passed',
  mixed: 'partial',
  failed: 'failed',
  'statistically successful but flawed': null,
  uninformative: null,
  'descriptive only': null,
} as const;

/** The same data. Null means that nobody could tell. */
const COMPUTATION = {
  'computationally reproducible': 'passed',
  'computational issues': 'partial',
  'technical failure': null,
  'not checked': null,
} as const;

/** The same data analyzed in other sensible ways. */
const ROBUSTNESS = { robust: 'passed', 'robustness challenges': 'partial', 'not checked': null };

/**
 * Which part a study found, in our words, where a reader could take it for another part. By the
 * number of the study in the library. The words of the papers themselves belong to their authors.
 */
const FOUND: Readonly<Record<string, string>> = {
  'FLORA-002252':
    'It found the effect on how powerful people felt, and none on hormones or on taking risks.',
};

function known(value: string | undefined): string | null {
  const text = value?.trim() ?? '';
  return text === '' || text === 'NA' ? null : text;
}

/** Journals put "RETRACTED:" in front. That is a status, which has a place of its own. */
function cleanTitle(title: string): string {
  return stripTags(title)
    .replace(/^\s*(?:retracted(?: article| by the authors)?)\s*[:.]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** SCORE names its reports like files: "Harper_covid_qKdb - Berry - Reproduction (…) - 1974". */
function repeatTitle(title: string): string {
  const parts = title.split(' - ');
  const kind = parts.at(-2);
  return parts.length >= 4 && parts[0]?.includes('_') && kind
    ? `${cleanTitle(kind)}, SCORE project`
    : cleanTitle(title);
}

function yearOf(value: string | undefined): string | null {
  return /^\d{4}$/.test(known(value) ?? '') ? (known(value) as string) : null;
}

function webUrl(value: string | undefined): string | null {
  const url = URL.parse(known(value) ?? '');
  return url && /^https?:$/.test(url.protocol) ? url.href : null;
}

type Row = Record<string, string>;

function repeatOf(row: Row): Repeat {
  const doi = known(row.doi_r);
  const own = webUrl(row.url_r);
  const overlap = known(row.author_overlap_pct);
  const id = row.id ?? '';
  return {
    id,
    type: row.type ?? '',
    authors: authorsOf(known(row.bibtex_ref_r), row.apa_ref_r ?? ''),
    title: repeatTitle(row.title_r ?? ''),
    year: yearOf(row.year_r),
    // One report can hold a hundred repeats. The page of this one says more.
    url: own ?? (doi ? doiUrl(normalizeDoi(doi)) : manifest.homeUrl),
    key: doi && !own ? normalizeDoi(doi) : id,
    ...(doi && own ? { doi: normalizeDoi(doi) } : {}),
    shares_authors: overlap === null ? null : Number(overlap) > 0,
    outcome: known(row.outcome),
    computation: known(row.outcome_computation),
    robustness: known(row.outcome_robustness),
    project: row.source ?? '',
  };
}

/** One entry for each original paper, with every repeat of it. */
function parsePapers(item: RawItem): ParsedRecord[] {
  const papers = new Map<string, Row[]>();
  for (const row of parseCsv(item.body)) {
    const doi = known(row.doi_o);
    const id = doi ? normalizeDoi(doi) : (known(row.oa_work_id_o) ?? row.id ?? '');
    papers.set(id, [...(papers.get(id) ?? []), row]);
  }
  return [...papers].map(([id, rows]) => {
    const row = rows[0] as Row;
    const doi = known(row.doi_o);
    const openalex = known(row.oa_work_id_o);
    const link = doi
      ? doiUrl(normalizeDoi(doi))
      : (webUrl(row.url_o) ?? (openalex ? `https://openalex.org/${openalex}` : manifest.homeUrl));
    const fields: Fields = {
      authors: authorsOf(known(row.bibtex_ref_o), row.apa_ref_o ?? ''),
      year: yearOf(row.year_o),
      doi: doi && normalizeDoi(doi),
      openalex,
      link,
      repeats: rows.map(repeatOf).sort((a, b) => (a.id < b.id ? -1 : 1)),
    };
    return {
      native_id: id,
      url: link.replace(/^http:/, 'https:'),
      title: cleanTitle(row.title_o ?? ''),
      fields,
      locator: { version: item.context.commit ?? null },
    };
  });
}

/** Both questions about the same data make one answer, and any trouble shows in it. */
function rerunValue(computation: string | null, robustness: string | null) {
  const values = [
    computation === null ? null : readStatus(COMPUTATION, computation),
    robustness === null ? null : readStatus(ROBUSTNESS, robustness),
  ];
  return values.includes('partial') ? 'partial' : values.includes('passed') ? 'passed' : null;
}

function wordsOf({ outcome, computation, robustness }: Repeat): string {
  const checked = [outcome, computation, robustness && `robustness: ${robustness}`];
  return checked.filter((word) => word && !word.endsWith('not checked')).join('; ');
}

/** What one study found, from every row about it. */
interface Result {
  readonly said: Omit<NonNullable<FactsInput['assertions']>[number], 'value' | 'method_detail'>;
  readonly values: Set<string>;
  readonly words: string[];
}

const inQuotes = (title: string) => `“${title.replaceAll('“', '‘').replaceAll('”', '’')}”`;

const withYear = (authors: string, year: string | null) =>
  year ? `${authors} (${year})` : authors;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '3',
  ...zenodoFile('24461022', 'flora.csv'),
  parse: parsePapers,

  emit(record): FactsInput {
    const { authors, year, doi, openalex, link, repeats } = fieldsSchema.parse(record.fields);
    const key = 'paper';
    const label = withYear(authors, year);
    const title = record.title || label;
    const finding = `The finding reported in ${inQuotes(title)}, ${label}.`;
    const team = teamActor(record.native_id, label, link);
    const actors = new Map([[team.id, team]]);
    const evidence: NonNullable<FactsInput['evidence']> = [
      {
        key: 'paper',
        claim_key: key,
        kind: 'paper',
        url: link,
        version_ref: null,
        external_id: doi,
        details_json: {},
        stance: 'supports',
      },
    ];
    const assertions: NonNullable<FactsInput['assertions']> = [
      {
        claim_key: key,
        dimension: 'claimed',
        value: 'asserted',
        actor_id: team.id,
        method: 'reported',
        method_detail: null,
        evidence_key: null,
        source_url: link,
        asserted_at: year,
      },
    ];
    // One report can hold several tries at the same paper. Together they are one study.
    const results = new Map<string, Result>();
    for (const repeat of repeats) {
      const dimension = readStatus(TYPES, repeat.type);
      const value =
        dimension === 'replicated'
          ? readStatus(OUTCOMES, repeat.outcome ?? '')
          : rerunValue(repeat.computation, repeat.robustness);
      const actor = teamActor(repeat.key, withYear(repeat.authors, repeat.year), repeat.url);
      actors.set(actor.id, actor);
      evidence.push({
        key: repeat.id,
        claim_key: key,
        kind: 'paper',
        url: repeat.url,
        version_ref: null,
        external_id: repeat.id,
        details_json: {
          repeat: dimension,
          by: actor.name,
          title: repeat.title,
          year: repeat.year,
          result: value,
          words: wordsOf(repeat),
          shares_authors: repeat.shares_authors,
          ...(repeat.doi ? { doi: repeat.doi } : {}),
          ...(FOUND[repeat.id] ? { got: FOUND[repeat.id] } : {}),
        },
        stance: value === 'failed' ? 'attacks' : 'supports',
      });
      if (value === null) continue;
      const said = {
        claim_key: key,
        dimension,
        actor_id: actor.id,
        method: 'reported',
        evidence_key: repeat.id,
        source_url: repeat.url,
        asserted_at: repeat.year,
      } as const;
      const study = `${dimension} ${actor.id}`;
      const result: Result = results.get(study) ?? { said, values: new Set(), words: [] };
      result.values.add(value);
      result.words.push(`${repeat.id} “${wordsOf(repeat)}”`);
      results.set(study, result);
    }
    for (const { said, values, words } of results.values()) {
      const [value = 'partial'] = values;
      assertions.push({
        ...said,
        value: values.size === 1 ? value : 'partial',
        method_detail: `Recorded by FORRT as ${words.join(', ')}`,
      });
    }
    return {
      statements: [
        {
          key: 'finding',
          role: 'main',
          label: 'The finding',
          kind: 'natural',
          language: 'en',
          body: finding,
          identity_text: finding,
          lean_name: null,
          context_json: { basis: 'title' },
          license_spdx: manifest.license.spdx,
        },
      ],
      actors: [...actors.values()],
      claims: [
        {
          key,
          kind: 'result',
          title,
          claimed_at: year,
          not_shown: null,
          source_url: link,
          actor_ids: [team.id],
        },
      ],
      evidence,
      assertions,
      refs: [
        ...(doi ? [{ scheme: 'doi', value: doi, relation: 'same' } as const] : []),
        ...(openalex ? [{ scheme: 'openalex', value: openalex, relation: 'same' } as const] : []),
      ],
    };
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 2000, maxChangePct: 10, maxGonePct: 5 },
});
