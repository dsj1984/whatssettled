import {
  defineAdapter,
  htmlToText,
  listedFacts,
  parseCsv,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { shortHash, slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** What the FDA wrote to the company, in lower case and without "(in PDF)". */
const LETTERS = {
  'fda has no questions': 'accepted',
  'fda has no questions; some uses may require a color additive listing': 'accepted',
  // The first letter asked for more, and the second one had no questions.
  'notice does not provide a basis and fda has no questions': 'accepted',
  'notice does not provide a basis for a gras determination': 'refused',
  'at the notifier’s request, fda ceased to evaluate this notice': 'stopped',
  pending: 'pending',
} as const;
type Outcome = (typeof LETTERS)[keyof typeof LETTERS];

const WORDS: Readonly<Record<Outcome, string>> = {
  accepted: 'FDA has no questions',
  refused: 'Notice does not provide a basis for a GRAS determination',
  stopped: 'At the notifier’s request, FDA ceased to evaluate this notice',
  pending: 'Pending',
};

const noticeSchema = z.object({
  number: z.number().int().positive(),
  outcome: z.enum(['accepted', 'refused', 'stopped', 'pending']),
  closed: z.iso.date().nullable(),
});
type Notice = z.output<typeof noticeSchema>;
const fieldsSchema = z.object({
  substance: z.string().min(1),
  notices: z.array(noticeSchema).min(1),
});

/** A longer name lists everything in a mixture, or how it is made. */
const LONGEST_NAME = 120;
const LONGEST_SLUG = 60;

const COLUMNS = {
  number: 'GRAS Notice (GRN) No.',
  substance: 'Substance',
  closed: 'Date of closure',
  letter: "FDA's Letter",
} as const;

const SIGNS: Readonly<Record<string, string>> = {
  alpha: 'α',
  beta: 'β',
  delta: 'δ',
  epsilon: 'ε',
  gamma: 'γ',
  ge: '≥',
  GreaterEqual: '≥',
  le: '≤',
  mu: 'μ',
  omega: 'ω',
};

const textOf = (cell: string) =>
  htmlToText(cell.replace(/&([A-Za-z]{2,12});/g, (sign, name) => SIGNS[name] ?? sign)).replaceAll(
    "'",
    '’',
  );

/** "11/03/1998". */
function dateOf(cell: string): string | null {
  const [, month, day, year] = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(cell.trim()) ?? [];
  return year ? `${year}-${month}-${day}` : null;
}

function noticesIn(item: RawItem): (Notice & { substance: string })[] {
  const start = item.body.indexOf(COLUMNS.number);
  if (start < 0) throw new Error('The file has no head');
  return parseCsv(item.body.slice(start)).map((row) => {
    const cellOf = (column: keyof typeof COLUMNS) => {
      const cell = row[COLUMNS[column]];
      if (cell === undefined) throw new Error(`The column ${COLUMNS[column]} is gone`);
      return cell;
    };
    const word = textOf(cellOf('letter').replace(/AND\s*(?=<|FDA)/, 'and '))
      .replace(/ ?\(in pdf\)$/i, '')
      .toLowerCase();
    return {
      number: Number(/\d+/.exec(cellOf('number'))?.[0]),
      substance: substanceOf(cellOf('substance')),
      outcome: readStatus(LETTERS, word),
      closed: dateOf(cellOf('closed')),
    };
  });
}

/** Lower case, except for the Latin name of a living thing, which the file sets in italics. */
function substanceOf(cell: string): string {
  const name = textOf(cell).replace(/[.\s]+$/, '');
  const isLatin = /^\s*<i>/i.test(cell);
  return !isLatin &&
    /^[A-Z][a-z]/.test(name) &&
    !/^(?:Korean|Lemna|Phoenix|Sakura|Sansho)/.test(name)
    ? `${name.charAt(0).toLowerCase()}${name.slice(1)}`
    : name;
}

/** The same substance, whatever stands in brackets and however it is spaced. */
function keyOf(substance: string): string {
  const words = substance.replace(/\([^)]*\)/g, ' ');
  const slug = slugify(words) || slugify(substance);
  // A long name loses its end, which is often the only thing that differs.
  return slug.length < LONGEST_SLUG
    ? slug
    : `${slug.slice(0, 60)}-${shortHash(words.toLowerCase())}`;
}

const ORDER: readonly Outcome[] = ['accepted', 'pending', 'stopped', 'refused'];

const VERDICTS = {
  accepted: {
    value: 'solved_unspecified',
    answer:
      'No. It had no questions about a company’s conclusion that the intended use is safe. That is not an approval',
  },
  refused: {
    value: 'inconclusive',
    answer: 'The company did not show enough to say that the use is safe',
  },
  // Withdrawn, which says nothing either way, and nobody is looking at it now.
  stopped: {
    value: 'inconclusive',
    answer: 'No answer. The company asked the FDA to stop its review',
  },
  pending: { value: 'stated_open', answer: null },
} as const;

const TOLD: Readonly<Record<Outcome, string>> = {
  accepted: 'The FDA had no questions',
  refused: 'The FDA saw no basis for calling the use safe',
  stopped: 'The company asked the FDA to stop, so there is no answer',
  pending: 'Under review',
};

/** What the FDA answered to companies that call a new food ingredient safe. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const bySubstance = new Map<string, { substance: string; notices: Notice[] }>();
    for (const { substance, ...notice } of noticesIn(item)) {
      if (substance.length > LONGEST_NAME) continue;
      const key = keyOf(substance);
      const known = bySubstance.get(key);
      if (known) known.notices.push(notice);
      else bySubstance.set(key, { substance, notices: [notice] });
    }
    return [...bySubstance].map(([id, { substance, notices }]) => {
      const sorted = notices.toSorted((a, b) => a.number - b.number);
      return {
        native_id: id,
        url: `${manifest.homeUrl}&id=${sorted.at(-1)?.number}`,
        title: `Does the FDA question the safety of ${/^(?:combination|preparation|mixture) /.test(substance) ? 'a ' : ''}${substance} in food?`,
        fields: { substance, notices: sorted },
      };
    });
  },

  emit(record) {
    const { substance, notices } = fieldsSchema.parse(record.fields);
    const outcome = ORDER.find((each) => notices.some((notice) => notice.outcome === each));
    if (!outcome) throw new Error(`${substance} has no notice`);
    const { value, answer } = VERDICTS[outcome];
    const first = notices.find((notice) => notice.outcome === outcome);
    return listedFacts({
      key: `food-substance:${record.native_id}`,
      title: record.title ?? substance,
      names: [substance],
      label: 'The question',
      question: null,
      // Food science.
      subfield: '1106',
      tier: 'empirical',
      value,
      word: WORDS[outcome],
      url: record.url,
      article: record.url,
      on: value === 'stated_open' ? null : (first?.closed ?? null),
      saidBy: { id: 'us-fda', name: 'U.S. Food and Drug Administration', kind: 'organization' },
      facts: [
        ...(answer ? [{ name: 'The answer', value: answer }] : []),
        ...notices.slice(-10).map(({ number, outcome: each, closed }) => ({
          name: `Notice ${number}`,
          value: closed ? `${TOLD[each]} (${closed.slice(0, 4)})` : TOLD[each],
          url: `${manifest.homeUrl}&id=${number}`,
        })),
      ],
    });
  },

  shapeOf: (item) => noticesIn(item).slice(0, 20),
  guards: { minRecords: 800, maxChangePct: 20, maxGonePct: 5 },
});
