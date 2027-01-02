import {
  defineAdapter,
  type HttpClient,
  htmlToText,
  listedFacts,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const SITE = 'https://www.supremecourt.gov';
/** The first term whose list of opinions says in a sentence what the Court held. */
const FIRST_TERM = 2018;

const pageSchema = z.object({ term: z.number().int(), html: z.string() });
const bodySchema = z.object({ opinions: z.array(pageSchema), arguments: pageSchema });

const fieldsSchema = z.object({
  docket: z.string(),
  /** "Learning Resources, Inc. v. Trump". */
  case: z.string().min(1),
  argued: z.iso.date().nullable(),
  decided: z.iso.date().nullable(),
  /** What the Court held, in the words of its list. Null while the case waits. */
  holding: z.string().nullable(),
});
type Case = z.output<typeof fieldsSchema> & { url: string };

/** An ordinary case, such as 24-1287, or a dispute between states, such as 141, Orig. */
const DOCKET = /^(?:\d\d-\d+|\d+,? Orig\.?)$/i;

/** In these the Court did not say who is right. */
const NO_ANSWER = /^(?:Certiorari dismissed|Judgment affirmed by an equally divided Court)/;

/** "9/25/26". */
function dateOf(text: string): string | null {
  const [, month = '', day = '', year] = /^(\d{1,2})\/(\d{1,2})\/(\d\d)$/.exec(text.trim()) ?? [];
  return year ? `20${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : null;
}

const rowsOf = (html: string) =>
  html
    .split('<tr>')
    .slice(1)
    .map((row) => (row.split('</tr>')[0] ?? '').split('<td').slice(1))
    .filter((cells) => cells.length > 0)
    .map((cells) => cells.map((cell) => cell.slice(cell.indexOf('>') + 1)));

/** The value of an attribute, which the page sets in either kind of quotation mark. */
function attribute(html: string, name: string): string {
  const [, quote = '', rest = ''] = new RegExp(`\\b${name}=(["'])([^]*)`).exec(html) ?? [];
  return rest.split(`${quote}${name === 'title' ? '>' : ''}`)[0] ?? '';
}

function decidedIn(html: string): Case[] {
  return rowsOf(html).flatMap((cells) => {
    const [, date = '', docket = '', name = ''] = cells;
    if (cells.length < 4 || !name.includes('/opinions/')) return [];
    const holding = htmlToText(attribute(name, 'title'));
    const number = htmlToText(docket);
    if (!DOCKET.test(number) || holding === '' || NO_ANSWER.test(holding)) return [];
    return [
      {
        docket: number,
        // A list of later corrections can follow the link.
        case: htmlToText((name.split('</a>')[0] ?? '').split('">').at(-1) ?? ''),
        argued: null,
        decided: dateOf(htmlToText(date)),
        holding,
        url: `${SITE}${attribute(name, 'href')}`,
      },
    ];
  });
}

/** Every docket number with an opinion, also where that opinion gives no answer. */
const endedIn = (html: string) => rowsOf(html).map(([, , docket = '']) => htmlToText(docket));

function arguedIn(html: string): Case[] {
  return rowsOf(html).flatMap(([cell = '', date = '']) => {
    if (!cell.includes('argument_transcripts/')) return [];
    const [number = '', name = ''] = cell.split('</a>').map(htmlToText);
    const docket = number.replace(/\s*\(.*$/, '');
    if (!DOCKET.test(docket)) return [];
    const path = attribute(cell, 'href').replace(/^\.\.\//, '/oral_arguments/');
    return [
      {
        docket,
        case: name,
        argued: dateOf(htmlToText(date)),
        decided: null,
        holding: null,
        url: `${SITE}${path}`,
      },
    ];
  });
}

function casesIn(item: RawItem): Case[] {
  const body = bodySchema.parse(JSON.parse(item.body));
  const argued = new Map(arguedIn(body.arguments.html).map((each) => [each.docket, each]));
  const decided = body.opinions.flatMap(({ html }) => decidedIn(html));
  const ended = new Set(body.opinions.flatMap(({ html }) => endedIn(html)));
  const byDocket = new Map<string, Case>();
  // The newest opinion comes first. A case can come back to the Court years later.
  for (const each of decided) {
    if (byDocket.has(each.docket)) continue;
    byDocket.set(each.docket, { ...each, argued: argued.get(each.docket)?.argued ?? null });
  }
  for (const each of argued.values()) if (!ended.has(each.docket)) byDocket.set(each.docket, each);
  return [...byDocket.values()];
}

/** A term runs from October, and has the number of the year in which it began. */
function termAt(now: Date): number {
  return now.getUTCMonth() >= 9 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

async function* fetchTerms(http: HttpClient): AsyncIterable<RawItem> {
  const newest = termAt(new Date());
  const opinions = [];
  for (let term = newest; term >= FIRST_TERM; term -= 1) {
    const { body } = await http.get(`${SITE}/opinions/slipopinion/${term % 100}`);
    opinions.push({ term, html: body });
  }
  const { body: html } = await http.get(`${SITE}/oral_arguments/argument_transcript/${newest}`);
  const body = JSON.stringify({ opinions, arguments: { term: newest, html } });
  yield { name: 'terms.json', url: manifest.homeUrl, body, context: {} };
}

/** What the US Supreme Court held in each case, and the cases that it has heard and not decided. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  // A case moves from one page to another, so they are read together.
  probe: async () => null,
  fetch: ({ http }) => fetchTerms(http),

  parse: (item) =>
    casesIn(item).map(({ url, ...fields }) => ({
      native_id: slugify(fields.docket),
      url,
      title: fields.holding
        ? `How did the US Supreme Court rule in ${fields.case}?`
        : `How will the US Supreme Court rule in ${fields.case}?`,
      fields,
    })),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { argued, decided, docket, holding } = fields;
    return listedFacts({
      key: `us-supreme-court:${record.native_id}`,
      title: record.title ?? fields.case,
      names: [fields.case],
      label: 'The question',
      question: null,
      // Law.
      subfield: '3308',
      tier: 'empirical',
      value: holding ? 'solved_unspecified' : 'stated_open',
      word: holding ? 'decided' : 'heard, and not yet decided',
      url: record.url,
      article: record.url,
      on: decided ?? argued,
      saidBy: {
        id: 'us-supreme-court',
        name: 'Supreme Court of the United States',
        kind: 'organization',
      },
      facts: [
        ...(holding ? [{ name: 'What the Court held', value: holding }] : []),
        ...(argued ? [{ name: 'Heard', value: argued }] : []),
        ...(decided ? [{ name: 'Decided', value: decided }] : []),
        { name: 'Docket number', value: docket },
      ],
    });
  },

  shapeOf: (item) => casesIn(item).slice(0, 20),
  guards: { minRecords: 400, maxChangePct: 20, maxGonePct: 5 },
});
