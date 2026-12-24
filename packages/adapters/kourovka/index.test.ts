import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'page-00000.json',
  url: 'https://datasets-server.huggingface.co/filter',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/solved.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const solutionOf = (id: string) =>
  records.find(({ native_id }) => native_id === id)?.fields.solution;

/** The first record with another answer in the notebook. */
function withAnswer(answer: string) {
  const page = JSON.parse(item.body);
  page.rows = page.rows.slice(0, 1);
  page.rows[0].row.background = `Published resolution:\n${answer}`;
  return adapter.parse({ ...item, body: JSON.stringify(page) })[0]?.fields.solution;
}

// The query asks for solved problems only, and the reader stops at any other word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('says who asked, who solved it and where, and no more', () => {
  const [record] = records;
  expect(record && emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'kourovka:1.1',
      title: 'Kourovka Notebook Problem 1.1',
      subfields: ['msc:20'],
    },
    statements: [
      {
        body: null,
        context_json: {
          facts: [
            { name: 'Posed by', value: 'Yu. A. Bogan' },
            { name: 'In the notebook since', value: '1965' },
          ],
        },
      },
    ],
    positions: [
      {
        value: 'solved_unspecified',
        original_word: 'solved: V. S. Guba, Math. USSR–Izv., 1987',
      },
    ],
  });
});

it('reads a citation only where one is given', () => {
  expect(solutionOf('1.2')).toBeNull();
  expect(solutionOf('1.38')).toBeNull();
  expect(withAnswer("Yes (P. Pudl\\'ak, *Algebra Universalis*, **10** (1980), 74--95).")).toBe(
    'P. Pudlák, Algebra Universalis, 1980',
  );
  expect(withAnswer('No. S. I. Adian (*Math. USSR--Izv.*, **5** (1971)) has a group.')).toBeNull();
});

it('stops when the answer holds a problem that is not solved', () => {
  const body = item.body.replace('"status": "solved"', '"status": "open"');
  expect(() => adapter.parse({ ...item, body })).toThrow();
});
