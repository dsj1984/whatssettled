import { defineAdapter, settledFacts } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const pageSchema = z.object({
  rows: z.array(
    z.object({
      row: z.object({
        problem_number: z.string().regex(/^KOU-\d+\.\d+$/),
        status: z.literal('solved'),
        proposed_by: z.string().nullable(),
        proposed_year: z.int().nullable(),
        background: z.string(),
      }),
      truncated_cells: z.array(z.string()).default([]),
    }),
  ),
});

const fieldsSchema = z.object({
  posed_by: z.string().nullable(),
  /** The year of the issue it first stood in. */
  posed_in: z.int().nullable(),
  /** Who solved it, where and when, for the first paper that the notebook cites. */
  solution: z.string().nullable(),
});

const ACCENTS: Readonly<Record<string, string>> = {
  '"': '\u0308',
  "'": '\u0301',
  '`': '\u0300',
  '^': '\u0302',
  '~': '\u0303',
  c: '\u0327',
  u: '\u0306',
  v: '\u030C',
};

/** The notebook is written in TeX, and some of it is left in names. */
function plain(tex: string): string {
  return tex
    .replace(/\\(["'`^~]|[cuv](?=[\s{\\]))\s*\{?\\?([a-z])\}*/gi, (_, accent, letter) =>
      `${letter}${ACCENTS[accent]}`.normalize('NFC'),
    )
    .replace(/--+/g, '–')
    .replace(/\\[ ,]/g, ' ')
    .replace(/[\\{}*~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Yes (V. S. Guba, *Math. USSR--Izv.*, **29** (1987), 233--277)" without volume and pages. */
function solutionIn(background: string): string | null {
  const resolution = background.split('Published resolution:')[1]?.replace(/\s+/g, ' ') ?? '';
  const [before = '', journal = '', after = ''] = resolution.split('*', 3);
  const by = before.slice(before.lastIndexOf('(') + 1).replace(/, (?:in: )?$/, '');
  // Text that leads up to a citation does not start with initials, as names do here.
  if (!/^\p{Lu}\p{L}?\. ?\S/u.test(by) || by.includes('$') || journal === '') return null;
  const [year] = /\b(?:19|20)\d\d\b/.exec(resolution.slice(before.length + journal.length)) ?? [];
  return after === '' || !year ? null : `${plain(by)}, ${plain(journal)}, ${year}`;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return pageSchema.parse(JSON.parse(item.body)).rows.map(({ row }) => {
      const number = row.problem_number.slice('KOU-'.length);
      return {
        native_id: number,
        url: manifest.homeUrl,
        title: `Kourovka Notebook Problem ${number}`,
        fields: {
          posed_by: row.proposed_by && plain(row.proposed_by),
          posed_in: row.proposed_year,
          solution: solutionIn(row.background),
        },
      };
    });
  },

  emit(record) {
    const { posed_by, posed_in, solution } = fieldsSchema.parse(record.fields);
    return settledFacts({
      key: `kourovka:${record.native_id}`,
      title: record.title ?? record.native_id,
      label: 'The problem',
      question: null,
      subfield: 'msc:20',
      tier: 'formal',
      value: 'solved_unspecified',
      word: solution ? `solved: ${solution}` : 'solved',
      url: manifest.homeUrl,
      article: manifest.homeUrl,
      facts: [
        ...(posed_by ? [{ name: 'Posed by', value: posed_by }] : []),
        ...(posed_in ? [{ name: 'In the notebook since', value: String(posed_in) }] : []),
      ],
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 550, maxChangePct: 20, maxGonePct: 5 },
});
