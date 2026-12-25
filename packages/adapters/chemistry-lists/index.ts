import {
  defineAdapter,
  htmlToText,
  listedFacts,
  type RawItem,
  wikiArticle,
  wikiSection,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { ARTICLES, ELEMENTS, MOLECULES, manifest } from './manifest.ts';

/**
 * Rows of the list that are no false discovery: names for an element nobody had found yet, ideas
 * about all matter, early names of real elements, and second names of another row.
 */
const NOT_CLAIMED: ReadonlySet<string> = new Set([
  'anglohelvetium',
  'berzelium',
  'eka-caesium',
  'eka-rhenium',
  'monium',
  'muriaticum',
  'murium',
  'neutronium',
  'newtonium',
  'protyle',
  'ptene',
  'unbibium',
]);

/** Seen again around the star CW Leonis in 2014, which the list has yet to take in. */
const CONFIRMED_SINCE: ReadonlySet<string> = new Set(['PH3']);

const fieldsSchema = z.object({
  list: z.enum([ELEMENTS, MOLECULES]),
  year: z.string().nullable(),
  claimed_by: z.string().nullable(),
  /** The element that is really there, or that has its place now, such as "Iron". */
  really: z.string().nullable(),
  formula: z.string().nullable(),
});

/** The cells of every row that has some, in all tables of a piece of a page. */
const rowsOf = (html: string) =>
  [...html.replace(/ data-mw=(?:"[^"]*"|'[^']*')/g, '').matchAll(/<tr\b.*?<\/tr>/gs)].map(([row]) =>
    // The numbers of the notes are not part of a name.
    [...row.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)].map(([, cell = '']) =>
      cell.replace(/<sup\b[^>]*class="[^"]*reference.*?<\/sup>/gs, ''),
    ),
  );

const linkIn = (cell: string) => wikiArticle(cell.replace(/^(?:\s|<\/?(?:i|b|span)\b[^>]*>)+/, ''));

function elementsIn(item: RawItem) {
  return rowsOf(item.body).flatMap(([name = '', , , really = '', date = '', by = '']) => {
    const title = htmlToText(name);
    const id = slugify(title);
    if (!title || NOT_CLAIMED.has(id)) return [];
    return [
      {
        native_id: `element-${id}`,
        url: linkIn(name) ?? item.url,
        title,
        fields: {
          list: ELEMENTS,
          year: /\b1\d{3}\b|\b20\d{2}\b/.exec(htmlToText(date))?.[0] ?? null,
          claimed_by: htmlToText(by) || null,
          // Some rows name the claim again, in brackets.
          really: htmlToText(really).replace(/^\(.*\)$/, '') || null,
          formula: null,
        },
      },
    ];
  });
}

function moleculesIn(item: RawItem) {
  const heading = /<h2 id="(Unconfirmed[^"]*)"/.exec(item.body)?.[1];
  if (!heading) throw new Error('The list has no section for unconfirmed molecules');
  return rowsOf(wikiSection(item.body, heading)).flatMap(([, formula = '', name = '']) => {
    // The charge of an ion can stand above a number, in the middle of the formula.
    const charge = /<sup\b[^>]*>\s*\+\s*<\/sup>/;
    const atoms = htmlToText(formula.replace(charge, '')).replaceAll(' ', '');
    if (!atoms || CONFIRMED_SINCE.has(atoms)) return [];
    const written = charge.test(formula) ? `${atoms}⁺` : atoms;
    const named = htmlToText(name);
    const title = /\p{L}/u.test(named) ? named : written;
    return [
      {
        native_id: `molecule-${slugify(title)}`,
        url: linkIn(name) ?? item.url,
        title,
        fields: { list: MOLECULES, year: null, claimed_by: null, really: null, formula: written },
      },
    ];
  });
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const list = decodeURIComponent(item.url.slice(ARTICLES.length));
    if (list === ELEMENTS) return elementsIn(item);
    if (list === MOLECULES) return moleculesIn(item);
    throw new Error(`${item.name} is not one of the lists`);
  },

  emit(record) {
    const { list, year, claimed_by, really, formula } = fieldsSchema.parse(record.fields);
    const name = record.title ?? '';
    const shared = {
      key: `chemistry:${record.native_id}`,
      names: [name],
      tier: 'empirical',
      url: ARTICLES + list,
      article: record.url,
    } as const;
    if (list === MOLECULES) {
      const named = /^\p{Lu}\p{Ll}/u.test(name) ? name[0]?.toLowerCase() + name.slice(1) : name;
      const spelled = named.endsWith(' cation') ? `a ${named}` : named;
      return listedFacts({
        ...shared,
        title: `Is there ${spelled} between the stars?`,
        label: 'The question',
        question: `Do the signs that point to ${spelled} in gas between or around the stars come from this molecule?`,
        subfield: '1607',
        value: 'stated_open',
        word: 'Unconfirmed',
        facts: formula && formula !== name ? [{ name: 'Formula', value: formula }] : [],
      });
    }
    const facts = [
      { name: 'The actual element', value: really },
      { name: 'Claimed in', value: year },
      { name: 'Claimed by', value: claimed_by },
    ];
    return listedFacts({
      ...shared,
      title: `Is ${name.toLowerCase()} a chemical element?`,
      label: 'The claim',
      question: `Did ${year ? `the discovery of ${name.toLowerCase()} claimed in ${year}` : `the claimed discovery of ${name.toLowerCase()}`} find a new chemical element?`,
      subfield: '1604',
      value: 'discarded',
      word: 'misidentified',
      facts: facts.flatMap(({ name: fact, value }) => (value ? [{ name: fact, value }] : [])),
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 40, maxChangePct: 20, maxGonePct: 20 },
});
