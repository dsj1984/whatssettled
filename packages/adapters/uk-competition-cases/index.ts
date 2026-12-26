import { defineAdapter, listedFacts, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** A list, or the one word that the search returns in place of a list. */
const words = z
  .union([z.string(), z.array(z.string())])
  .nullish()
  .transform((value) => [value ?? []].flat());

const caseSchema = z.object({
  title: z.string(),
  link: z.string().startsWith('/cma-cases/'),
  case_type: words,
  case_state: words,
  outcome_type: words,
  market_sector: words,
  opened_date: z.iso.date().nullish(),
  closed_date: z.iso.date().nullish(),
  description: z.string().default(''),
});
type Case = z.output<typeof caseSchema>;
const pageSchema = z.object({ results: z.array(caseSchema) });

/** What each outcome means, in our words, by the word of the authority. */
const OUTCOMES: Readonly<Record<string, string | null>> = {
  'mergers-phase-1-clearance': 'No. Cleared after a first look',
  'mergers-phase-1-clearance-with-undertakings-in-lieu':
    'Not after the companies promised changes. Cleared on those terms',
  'mergers-phase-2-clearance': 'No. Cleared after an in-depth look',
  'mergers-phase-2-clearance-with-remedies':
    'Yes, unless the companies made changes. Cleared on those terms',
  'mergers-phase-2-prohibition': 'Yes. The merger was blocked',
  'consumer-enforcement-undertakings': 'With promises to change',
  'consumer-enforcement-court-order': 'With an order of a court',
  'consumer-enforcement-changes-to-business-practices-agreed': 'With changes that were agreed',
  'consumer-enforcement-no-action': 'Without action',
  // Nobody decided on these, or a second case tells how they went on.
  'mergers-phase-1-found-not-to-qualify': null,
  'mergers-phase-1-referral': null,
  'markets-phase-1-referral': null,
  'mergers-phase-2-cancellation': null,
  'mergers-phase-1-exception-to-duty-to-refer': null,
  'mergers-phase-1-public-interest-interventions': null,
  'mergers---phase-1-abandonment': null,
};
/** The new kind of notice, which the list has no outcome for. */
const NOTICE = 'Final Infringement Notice';

const fieldsSchema = z.object({
  about: z.string(),
  /** The name that the authority gives the case. */
  case: z.string(),
  closed: z.string().nullable(),
  kind: z.enum(['merger', 'consumer']),
  opened: z.string().nullable(),
  /** The word of the authority, or null while the case is open. */
  outcome: z.string().nullable(),
  sector: z.string(),
});

/**
 * Whether the authority still looks into a merger. A case also stays open for a year or more after
 * the decision, until the companies have made the changes that they promised.
 */
function isUndecided({ description, opened_date }: Case, newest: string): boolean {
  const yearBefore = `${Number(newest.slice(0, 4)) - 1}${newest.slice(4)}`;
  return !description.includes(' investigated ') && (opened_date ?? '') > yearBefore;
}

/** Null for an open case, and undefined for one that has no decision to tell. */
function outcomeOf(entry: Case, newest: string): string | null | undefined {
  if (entry.case_state.includes('open'))
    return !entry.case_type.includes('mergers') || isUndecided(entry, newest) ? null : undefined;
  const word = entry.outcome_type[0];
  if (word !== undefined) return readStatus(OUTCOMES, word) === null ? undefined : word;
  return entry.description.includes(NOTICE) ? NOTICE : undefined;
}

const listed = new Intl.ListFormat('en', { type: 'conjunction' });

const withoutGaps = (text: string) => text.trim().split(/\s+/).join(' ');

/** "eBay / Depop merger inquiry" is about eBay and Depop. Null when the case does not name them. */
export function companiesIn(title: string): string | null {
  const names = withoutGaps(title)
    .replace(/ ?\((?:CC|OFT)\)$/, '')
    .replace(/ ?merger inquir(?:y|ies)$/i, '')
    // "A/S" and "S/A" are part of a name.
    .split(/ \/ ?|(?<!\b[ASKI])\/(?=[A-Z]\w)/)
    .map((name) => name.trim())
    .filter(Boolean);
  return names.length > 1 ? listed.format(names) : null;
}

const ABOUT_A_COMPANY = / ?: consumer protection (?:enforcement )?case$/i;

function titleOf(kind: 'merger' | 'consumer', { title, opened_date }: Case, isOpen: boolean) {
  if (kind === 'merger') {
    const companies = companiesIn(title);
    const year = opened_date ? ` in ${opened_date.slice(0, 4)}` : '';
    return companies && `Would a merger of ${companies} harm competition in the UK${year}?`;
  }
  const name = withoutGaps(title);
  const about = ABOUT_A_COMPANY.test(name)
    ? `about ${name.replace(ABOUT_A_COMPANY, '')}`
    : `“${name}”`;
  return isOpen
    ? `How will the UK consumer case ${about} end?`
    : `How did the UK consumer case ${about} end?`;
}

const KINDS = { mergers: 'merger', 'consumer-enforcement': 'consumer' } as const;

const readable = (slug: string) =>
  slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('-', ' ');

/** Whether mergers harm competition in the UK, and how its cases on fair selling end. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { results } = pageSchema.parse(JSON.parse(item.body));
    // The newest cases are on the last page, and so is every merger that is still open.
    const newest =
      results
        .map(({ opened_date }) => opened_date ?? '')
        .toSorted()
        .at(-1) ?? '';
    return results.flatMap((entry) => {
      const type = entry.case_type.find((each) => Object.hasOwn(KINDS, each));
      if (type === undefined) return [];
      const kind = KINDS[type as keyof typeof KINDS];
      const outcome = outcomeOf(entry, newest);
      const title = titleOf(kind, entry, outcome === null);
      if (outcome === undefined || !title) return [];
      return [
        {
          native_id: entry.link.replace('/cma-cases/', ''),
          url: `https://www.gov.uk${entry.link}`,
          title,
          fields: {
            about: entry.description.trim(),
            case: entry.title.trim(),
            closed: entry.closed_date ?? null,
            kind,
            opened: entry.opened_date ?? null,
            outcome,
            sector: readable(entry.market_sector[0] ?? 'other'),
          },
        },
      ];
    });
  },

  emit(record) {
    const {
      about,
      case: name,
      closed,
      kind,
      opened,
      outcome,
      sector,
    } = fieldsSchema.parse(record.fields);
    const answer = outcome === null || outcome === NOTICE ? outcome : readStatus(OUTCOMES, outcome);
    return listedFacts({
      key: `uk-competition-case:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      // Business and international management, or marketing.
      subfield: kind === 'merger' ? '1403' : '1406',
      tier: 'empirical',
      value: outcome === null ? 'stated_open' : 'solved_unspecified',
      word:
        outcome === null
          ? 'Open'
          : readable(outcome.replace(/^mergers-|^consumer-enforcement-/, '')),
      url: record.url,
      article: record.url,
      on: closed,
      saidBy: {
        id: 'uk-competition-and-markets-authority',
        name: 'Competition and Markets Authority',
        kind: 'organization',
      },
      facts: [
        { name: 'Subject', value: sector },
        { name: 'Case', value: name },
        // The oldest cases say only that another office closed them.
        ...(about && !about.startsWith('Office of Fair Trading (OFT) closed')
          ? [{ name: 'In its words', value: about }]
          : []),
        ...(answer
          ? [
              {
                name: 'The answer',
                value: answer === NOTICE ? 'With a final notice that the law was broken' : answer,
              },
            ]
          : []),
        ...(opened ? [{ name: 'Opened', value: opened }] : []),
        ...(closed ? [{ name: 'Closed', value: closed }] : []),
      ],
    });
  },

  shapeOf: (item) => pageSchema.parse(JSON.parse(item.body)).results,
  guards: { minRecords: 1200, maxChangePct: 10, maxGonePct: 5 },
});
