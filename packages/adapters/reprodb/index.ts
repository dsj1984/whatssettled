import {
  decodeEntities,
  defineAdapter,
  doiUrl,
  type FactsInput,
  type HttpClient,
  normalizeDoi,
  type ParsedRecord,
  type RawItem,
  readStatus,
  teamActor,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const AUTHORS_URL = 'https://reprodb.github.io/assets/data/paper_authors_map.json';

const paperSchema = z.object({
  conference: z.string().min(1),
  category: z.string(),
  year: z.int(),
  title: z.string().min(1),
  badges: z.array(z.string()),
  paper_url: z.string().nullable(),
});
type Paper = z.output<typeof paperSchema>;

const authorsSchema = z.object({
  conference: z.string(),
  artifact_year: z.int(),
  title: z.string(),
  authors: z.array(z.string()),
  doi_url: z.string().nullish(),
});
type Authors = z.output<typeof authorsSchema>;

const fieldsSchema = z.object({
  authors: z.array(z.string()),
  badges: z.array(z.string()),
  category: z.string(),
  conference: z.string(),
  /** The DOI of the paper. ReproDB's own `doi` field is that of the code. */
  doi: z.string().nullable(),
  link: z.string().nullable(),
  year: z.int(),
});

/**
 * What each badge says about the results. Only one says that somebody ran the work and got
 * them. The others are about the code, or leave open what was tried, so they say nothing.
 */
const BADGES = {
  reproduced: 'passed',
  reproducible: null,
  available: null,
  'artifacts available': null,
  functional: null,
  reusable: null,
  reviewed: null,
  'artifact evaluated': null,
  // Open research object; research object reviewed; and that with "reusable".
  oro: null,
  ror: null,
  'ror-r': null,
} as const;

/** The organizers of each kind of conference keep their results on a site of their own. */
const SITES = {
  security: 'https://secartifacts.github.io',
  systems: 'https://sysartifacts.github.io',
} as const;

const SUBJECTS = { security: 'own:security', systems: 'own:systems' } as const;

const CONFERENCES: Readonly<Record<string, string>> = {
  ATC: 'USENIX ATC',
  EUROSYS: 'EuroSys',
  SP: 'IEEE S&P',
  USENIXSEC: 'USENIX Security',
};

/** What some authors add to the title of the paper to name its code: "(NDSS 2026 Artifact)". */
const ABOUT_THE_CODE = /\s*(?:\([^()]*\bartifacts?\)|\[artifacts?\]|(?::|--) artifacts?)$/i;

function cleanTitle(title: string): string {
  return decodeEntities(title)
    .replace(/[\uFB00-\uFB06]/g, (ligature) => ligature.normalize('NFKC'))
    .replace(/\s+/g, ' ')
    .trim()
    .replace(ABOUT_THE_CODE, '');
}

/** "Badges: Available + Functional" becomes "available" and "functional". */
function badgeWords(badges: readonly string[]): string[] {
  const words = badges.flatMap((badge) =>
    badge
      .toLowerCase()
      .replace(/^badges:/, '')
      .split('+')
      .map((word) => word.trim()),
  );
  return [...new Set(words)].filter((word) => word !== '').sort();
}

const idOf = (conference: string, year: number, title: string) =>
  `${conference.toLowerCase()}-${year}-${slugify(cleanTitle(title))}`;

/** Some addresses in the list are cut off, such as "https://doi.org/3458817". */
function paperLink(address: string | null): string | null {
  const url = URL.parse(address ?? '');
  if (!url || !/^https?:$/.test(url.protocol)) return null;
  return url.hostname === 'doi.org' && !url.pathname.startsWith('/10.') ? null : url.href;
}

function doiOf(...addresses: readonly (string | null | undefined)[]): string | null {
  const found = addresses.find((address) => address?.startsWith('https://doi.org/10.'));
  return found ? normalizeDoi(decodeURIComponent(found)) : null;
}

/** DBLP tells people of one name apart by a number, as in "Ralf Jung 0002". */
const withoutNumber = (name: string) => name.replace(/\s+\d{4}$/, '');

const PARTICLES = new Set(
  'al bin da de del della den der di dos du el la le ten ter van von'.split(' '),
);

function familyName(name: string): string {
  const words = name.replace(/,?\s+(?:Jr\.?|Sr\.?|II|III|IV)$/, '').split(/\s+/);
  let from = words.length - 1;
  while (from > 1 && PARTICLES.has((words[from - 1] ?? '').toLowerCase())) from -= 1;
  return words.slice(from).join(' ');
}

function label(authors: readonly string[], venue: string, year: number): string {
  const [first, second] = authors.map(familyName);
  // The names come from another list, which is some months behind.
  if (first === undefined) return `Authors at ${venue}`;
  if (second === undefined) return `${first} (${year})`;
  return `${first} ${authors.length === 2 ? `and ${second}` : 'et al.'} (${year})`;
}

function parsePapers(item: RawItem): ParsedRecord[] {
  const authors = new Map(
    z
      .array(authorsSchema)
      .parse(JSON.parse(item.context.authors ?? '[]'))
      .map((row): [string, Authors] => [idOf(row.conference, row.artifact_year, row.title), row]),
  );
  const papers = new Map<string, Paper>();
  for (const paper of z.array(paperSchema).parse(JSON.parse(item.body))) {
    const id = idOf(paper.conference, paper.year, paper.title);
    const badges = badgeWords([...paper.badges, ...(papers.get(id)?.badges ?? [])]);
    papers.set(id, { ...paper, badges });
  }
  return [...papers].flatMap(([id, paper]) => {
    // Checked here for every paper, so that a new badge is noticed wherever it turns up first.
    const says = paper.badges.map((badge) => readStatus(BADGES, badge));
    if (!says.includes('passed')) return [];
    const listed = authors.get(id);
    const link = paperLink(paper.paper_url);
    const doi = doiOf(listed?.doi_url, link);
    return [
      {
        native_id: id,
        url: link?.replace(/^http:/, 'https:') ?? (doi ? doiUrl(doi) : resultsUrl(paper)),
        title: cleanTitle(paper.title),
        fields: {
          authors: (listed?.authors ?? []).map(withoutNumber),
          badges: paper.badges,
          category: paper.category,
          conference: paper.conference,
          doi,
          link,
          year: paper.year,
        },
      },
    ];
  });
}

function resultsUrl(paper: Pick<Paper, 'category' | 'conference' | 'year'>): string {
  const edition = `${paper.conference.toLowerCase()}${paper.year}`;
  // The one page with another name.
  const page = edition === 'osdi2024' ? 'result' : 'results';
  return `${readStatus(SITES, paper.category)}/${edition}/${page}`;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  async *fetch({ http }: { http: HttpClient }): AsyncIterable<RawItem> {
    const { url } = manifest.file as { url: string };
    const [papers, authors] = [await http.get(url), await http.get(AUTHORS_URL)];
    yield { name: 'artifacts.json', url, body: papers.body, context: { authors: authors.body } };
  },

  parse: parsePapers,

  emit(record): FactsInput {
    const { authors, badges, category, conference, doi, year } = fieldsSchema.parse(record.fields);
    const venue = `${CONFERENCES[conference] ?? conference} ${year}`;
    const title = record.title ?? '';
    const team = teamActor(record.native_id, label(authors, venue, year), record.url);
    const committee = teamActor(
      `${conference}-${year}-artifact-evaluation`,
      `${venue} artifact evaluation committee`,
      resultsUrl({ category, conference, year }),
    );
    const checkUrl = resultsUrl({ category, conference, year });
    const text = `The results reported in “${title}”, ${venue}.`;
    const value = badges.map((badge) => readStatus(BADGES, badge)).find((each) => each !== null);
    const key = 'results';
    return {
      page: {
        key: `artifact:${record.native_id}`,
        title,
        // Readers search for a paper by its authors and by its DOI.
        names: [label(authors, venue, year), ...(doi ? [doi] : [])],
        label: 'The results',
        subfields: [readStatus(SUBJECTS, category)],
      },
      statements: [
        {
          key: 'result',
          role: 'main',
          label: 'The results',
          kind: 'natural',
          language: 'en',
          body: text,
          identity_text: text,
          lean_name: null,
          context_json: { basis: 'title' },
          license_spdx: manifest.license.spdx,
        },
      ],
      actors: [team, committee],
      claims: [
        {
          key,
          kind: 'result',
          title,
          claimed_at: String(year),
          not_shown: null,
          source_url: record.url,
          actor_ids: [team.id],
        },
      ],
      evidence: [
        // Without an address of its own, a paper is linked to the page that lists its badge.
        ...(record.url === checkUrl
          ? []
          : [
              {
                key: 'paper',
                claim_key: key,
                kind: 'paper',
                url: record.url,
                version_ref: null,
                external_id: doi,
                details_json: {},
                stance: 'supports',
              } as const,
            ]),
        {
          key: 'badge',
          claim_key: key,
          kind: 'web_page',
          url: checkUrl,
          version_ref: null,
          external_id: record.native_id,
          details_json: {
            repeat: 'reproduced',
            by: committee.name,
            title: `Artifact evaluation, ${venue}`,
            year: String(year),
            result: value ?? null,
            words: badges.join(', '),
            shares_authors: false,
          },
          stance: 'supports',
        },
      ],
      assertions: [
        {
          claim_key: key,
          dimension: 'claimed',
          value: 'asserted',
          actor_id: team.id,
          method: 'reported',
          method_detail: null,
          evidence_key: null,
          source_url: record.url,
          asserted_at: String(year),
        },
        ...(value
          ? [
              {
                claim_key: key,
                dimension: 'reproduced',
                value,
                actor_id: committee.id,
                method: 'reported',
                method_detail: `Recorded by ReproDB as “${badges.join(', ')}”`,
                evidence_key: 'badge',
                source_url: checkUrl,
                asserted_at: String(year),
              } as const,
            ]
          : []),
      ],
      refs: doi ? [{ scheme: 'doi', value: doi, relation: 'same' }] : [],
    };
  },

  shapeOf: (item) => z.array(z.record(z.string(), z.unknown())).parse(JSON.parse(item.body)),
  guards: { minRecords: 1200, maxChangePct: 10, maxGonePct: 5 },
});
