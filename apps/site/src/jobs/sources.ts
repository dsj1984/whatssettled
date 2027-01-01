import { isSameTitle, type Job, type ListLeads, plainWords, samePage } from '@whatssettled/core';
import { AREAS } from '../lib/areas.ts';
import { subjectCoverage } from '../lib/coverage.ts';
import { must, type SiteIndex } from '../lib/dataset.ts';
import { problemsBySource } from '../lib/source-health.ts';

// Jobs that look for more sources. Where to look follows from what we hold: the subjects with the
// fewest questions first, then what our own sources lead to. What an agent finds is only a
// proposal: it comes out at my.whatssettled.com/finds.json, and no page shows it.

type SourceJob = Extract<Job, { kind: 'source' }>;
type Page = SourceJob['known'][number];

const MOST_KNOWN = 12;
/** A source with fewer entries on a subject says little about it. */
const LEAST_ENTRIES = 5;
/** Our own copies of papers have no links to follow. */
const IS_PAPER = /^10\.\d{4,9}\//;

/** Lists that are seldom found by their subject, each asked for by area or region. */
const COLLECTIONS: readonly {
  id: string;
  holds: SourceJob['holds'];
  subject: string;
  in: 'areas' | 'regions';
}[] = [
  {
    id: 'conferences',
    holds: 'open',
    subject:
      'Problem sessions and problem collections of recurring conferences, workshops or learned societies',
    in: 'areas',
  },
  {
    id: 'public-bodies',
    holds: 'open',
    subject:
      'Research questions or knowledge gaps that a government or public body published, in any language',
    in: 'regions',
  },
  {
    id: 'prizes',
    holds: 'any',
    subject:
      'Prizes for reaching one goal that can be checked, with whether each was won and where that was announced',
    in: 'areas',
  },
  {
    id: 'outcomes',
    holds: 'settled',
    subject:
      'Registries that say of each claim, prediction or test how it came out, such as confirmed or refuted',
    in: 'areas',
  },
];
const REGIONS: readonly string[] = [
  'Canada',
  'Australia and New Zealand',
  'Germany, Austria and Switzerland',
  'France and Belgium',
  'The Netherlands and the Nordic countries',
  'Spain, Portugal and Italy',
  'Central and Eastern Europe',
  'The European Union and its agencies',
  'Japan and South Korea',
  'India and South Asia',
  'China, Taiwan and Singapore',
  'Latin America',
  'Africa',
  'The United Nations and other world bodies',
];

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Sources that hold something on each whole field or part of one, those with the most first. */
function knownByField(index: SiteIndex): Map<string, Page[]> {
  const counts = new Map<string, Map<string, number>>();
  for (const [source, problems] of problemsBySource(index)) {
    for (const problem of problems) {
      for (const { field_id } of index.fieldsByProblem.get(problem) ?? []) {
        const inField = counts.get(field_id) ?? new Map<string, number>();
        counts.set(field_id, inField.set(source, (inField.get(source) ?? 0) + 1));
      }
    }
  }
  return new Map(
    [...counts].map(([field, sources]) => [
      field,
      [...sources]
        .filter(([, n]) => n >= LEAST_ENTRIES)
        .sort(([, a], [, b]) => b - a)
        .slice(0, MOST_KNOWN)
        .map(([id]) => pageOf(index, id)),
    ]),
  );
}

function pageOf(index: SiteIndex, source: string): Page {
  const { name, home_url } = must(index.sources, source);
  return { name, url: home_url };
}

const shared: Pick<SourceJob, 'kind' | 'problem' | 'question' | 'known' | 'page'> = {
  kind: 'source',
  problem: null,
  question: null,
  known: [],
  page: null,
};

/** One for each subject, where we have the fewest open or settled questions first. */
function searchJobs(index: SiteIndex, month: string): SourceJob[] {
  const known = knownByField(index);
  return subjectCoverage(index)
    .toSorted((a, b) => Math.min(a.open, a.settled) - Math.min(b.open, b.settled))
    .map(({ field, open, settled }) => {
      const { name, parent_id } = must(index.fields, field);
      const parent = parent_id ? must(index.fields, parent_id).name : null;
      const subject = parent ? `${name} (${parent})` : name;
      const holds = open < settled ? 'open' : 'settled';
      return {
        ...shared,
        // A new one each month, because there can be another list.
        id: `source-${field.replaceAll('/', '.')}-${holds}-${month}`,
        title: `${holds === 'open' ? 'Open' : 'Settled'} questions in ${subject}`,
        fields: [field.split('/')[0] ?? field],
        way: 'search' as const,
        holds,
        subject,
        known: known.get(field) ?? [],
      };
    });
}

function collectionJobs(month: string): SourceJob[] {
  return COLLECTIONS.flatMap(({ id, holds, subject, in: split }) => {
    const places: readonly { name: string; fields: readonly string[] }[] =
      split === 'areas' ? AREAS : REGIONS.map((name) => ({ name, fields: [] }));
    return places.map(({ name, fields }) => ({
      ...shared,
      id: `source-${id}-${slug(name)}-${month}`,
      title: `${subject}: ${name}`,
      fields: [...fields],
      way: 'search' as const,
      holds,
      subject: `${subject}: ${name}`,
    }));
  });
}

/** What a website of ours links to, once a year. */
function linkJobs(index: SiteIndex, year: string): SourceJob[] {
  const known = problemsBySource(index);
  const websites = new Map<string, string>();
  for (const { id, home_url, state } of index.sources.values()) {
    const page = samePage(home_url);
    if (state !== 'live' || !known.has(id) || IS_PAPER.test(page) || websites.has(page)) continue;
    websites.set(page, id);
  }
  return [...websites.values()].map((id) => {
    const page = pageOf(index, id);
    const problems = [...(known.get(id) ?? [])];
    const fields = problems.flatMap((problem) => index.fieldsByProblem.get(problem) ?? []);
    return {
      ...shared,
      id: `source-links-${id}-${year}`,
      title: `Lists that ${page.name} leads to`,
      fields: [...new Set(fields.map(({ field_id }) => field_id.split('/')[0] ?? field_id))],
      way: 'links' as const,
      holds: 'any' as const,
      subject: `What ${page.name} links to or cites`,
      page,
    };
  });
}

const leadJobs = ({ leads }: ListLeads): SourceJob[] =>
  leads.map(({ id, title, url, fields }) => ({
    ...shared,
    id: `source-${id.toLowerCase()}`,
    title,
    fields,
    way: 'judge' as const,
    holds: 'any' as const,
    subject: title,
    page: { name: title, url },
  }));

/** One of each list in turn, so that no way of looking waits for another to end. */
function inTurn<T>(lists: readonly (readonly T[])[]): T[] {
  const longest = Math.max(0, ...lists.map(({ length }) => length));
  return Array.from({ length: longest }, (_, n) =>
    lists.flatMap((list) => list.slice(n, n + 1)),
  ).flat();
}

export function sourceJobs(index: SiteIndex, leads: ListLeads): SourceJob[] {
  const month = index.asOf.slice(0, 7);
  const jobs = inTurn([
    searchJobs(index, month),
    leadJobs(leads),
    collectionJobs(month),
    linkJobs(index, month.slice(0, 4)),
  ]);
  // An area or a paper can name a field that no problem is in yet.
  return jobs.map((job) => ({ ...job, fields: job.fields.filter((id) => index.fields.has(id)) }));
}

/** Websites with so many lists that knowing one page says nothing about the next. */
const WIDE = new Set([
  'ari.org.uk',
  'csb.gov',
  'europepmc.org',
  'frontiersin.org',
  'gilkalai.wordpress.com',
  'ieg.worldbankgroup.org',
  'mathoverflow.net',
  'nhtsa.gov',
  'ntsb.gov',
  'science.osti.gov',
  'terrytao.wordpress.com',
  'wmo.int',
]);

/**
 * Names of our sources, of the papers that they copy questions from, and of all that the source
 * audit links to, as `plainWords` writes them.
 */
export function knownTitles(index: SiteIndex, audit: string, papers: readonly string[]): string[] {
  const names = [...index.sources.values()].map(({ name }) => name);
  const assessed = [...audit.matchAll(/\[([^\]]+)\]\(https?:/g)].map(([, text = '']) => text);
  // Too short a title matches not even itself.
  return [...new Set([...names, ...papers, ...assessed].map(plainWords))]
    .filter((title) => isSameTitle(title, title))
    .sort();
}

/**
 * Every page and paper that we read, and every one that the source audit has a word on. One that we
 * know by its front page stands for the whole website.
 */
export function knownLists(index: SiteIndex, audit: string): string[] {
  const papers = index.data.positions
    .map(({ source_url }) => samePage(source_url))
    .filter((page) => IS_PAPER.test(page) || page.startsWith('pmc.ncbi.nlm.nih.gov/'));
  const homes = [...index.sources.values()].map(({ home_url }) => samePage(home_url));
  const assessed = [...audit.matchAll(/https?:\/\/[^\s)<>"'`]+/g)].flatMap(([url]) =>
    URL.canParse(url) ? samePage(url) : [],
  );
  const fronts = [...homes, ...assessed].filter((page) => !page.includes('/') && !WIDE.has(page));
  const websites = fronts.map((host) => `${host}/*`);
  return [...new Set([...homes, ...papers, ...assessed, ...websites])].sort();
}
