import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';
import { LISTS } from './lists.ts';

const body = readFileSync(path.join(import.meta.dirname, 'fixtures/lists.json'), 'utf8');
const itemOf = (pages: unknown) => ({
  name: 'lists.json',
  url: adapter.manifest.homeUrl,
  body: typeof pages === 'string' ? pages : JSON.stringify({ lists: pages, products: [] }),
  context: {},
});

// The state of an approval is the list it is on, so there is no word that could be new.
describeAdapterContract(adapter, { fixtures: [itemOf(body)], unknownStatus: null });

const records = readItem(adapter, itemOf(body));
const byId = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`No record ${id}`);
  return { ...record, facts: emitFacts(adapter, record) };
};

const HEAD =
  '<tr><th>Drug Name</th><th>Accelerated Approval Indication</th><th>Accelerated Approval Date</th><th>Date</th></tr>';
const table = (...rows: string[][]) =>
  `<table>${HEAD}${rows.map((cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</table>`;
const read = (pages: Record<string, string>) => readItem(adapter, itemOf(pages));

describe('fda-early-approvals', () => {
  it('asks for each list, one request at a time', async () => {
    const asked: string[] = [];
    const get = async (url: string) => {
      asked.push(url);
      const isList = !url.startsWith('https://api.fda.gov/');
      const page = asked.length === 1 ? table(["New's (new)", 'For a cancer', '1/2/2024', '']) : '';
      return { status: 200, body: isList ? page : '{"results":[]}', etag: null };
    };
    const items = [];
    for await (const item of adapter.fetch({
      http: { get },
      repoRoot: '',
      known: () => [],
      asked: () => [],
    })) {
      items.push(item);
    }
    expect(items).toHaveLength(1);
    const lists = Object.values(LISTS).map(({ url }) => url);
    expect(asked.slice(0, lists.length)).toEqual(lists);
    expect(asked.slice(lists.length)).toEqual([
      'https://api.fda.gov/drug/drugsfda.json?search=products.brand_name%3A%28%22NEWS%22%29&limit=1000',
    ]);
  });

  it('says what became of an approval, in the words of the FDA', () => {
    const { title, url, facts } = byId('zepzelca-2020-06-15');
    expect(title).toBe(
      'Zepzelca (lurbinectedin), approved early in 2020: “Treatment of adult patients with metastatic small cell lung cancer (SCLC) with…”',
    );
    expect(url).toBe(LISTS['cancer-withdrawn']?.url);
    expect(facts.positions).toMatchObject([
      { value: 'approval_withdrawn', original_word: 'Withdrawn', asserted_at: '2026-09-30' },
    ]);
    expect(facts.statements[0]?.context_json.facts).toEqual([
      { name: 'Early approval', value: '2020-06-15' },
      { name: 'Withdrawn', value: '2026-09-30' },
      { name: 'Reason', value: 'The list does not give one' },
      {
        name: 'Brand still sold in the US',
        value: 'Not marked as discontinued on the FDA’s list of products, which can be out of date',
      },
    ]);
    expect(byId('leqembi-2023-01-06').facts.positions[0]?.value).toBe('benefit_verified');
    expect(byId('folotyn-2009-09-24').facts).toMatchObject({
      positions: [{ value: 'approved_early', asserted_at: '2009-09-24' }],
      page: { subfields: ['2730'] },
    });
  });

  it('makes one record of the rows for several trials, with the last planned end', () => {
    const { fields } = byId('amondys-45-2021-02-25');
    expect(fields).toMatchObject({ trials_due: '2026-04-30', decided_on: null });
  });

  it('keeps apart two uses that were approved on one day', () => {
    const ids = records.map((each) => each.native_id).filter((id) => id.startsWith('bizengri'));
    expect(ids).toHaveLength(2);
    expect(ids[0]).toMatch(/^bizengri-2024-12-04-[0-9a-f]{16}$/);
  });

  it('leaves out footnote marks', () => {
    expect(byId('ocaliva-2016-05-27').fields.drug).toBe('Ocaliva (Obeticholic Acid)');
    expect(byId('betaseron-1993-07-23').fields.decided_on).toBe('2003-03-14');
  });

  it('keeps its ID when the FDA moves an approval and edits the text', () => {
    const before = read({ 'cancer-ongoing': table(['New (new)', 'For a cancer', '1/2/2024', '']) });
    const after = read({
      'cancer-ongoing': table(['New (new)', 'For a cancer', '1/2/2024', '1/1/2030']),
      'cancer-verified': table(['NEW (new)', 'For a cancer', '1/2/2024', '3/4/2026']),
    });
    const edited = read({
      'cancer-verified': table(['New (new)', 'For a rare cancer', '1/2/2024', '3/4/2026']),
    });
    expect([before, after, edited].map((each) => each.map((row) => row.native_id))).toEqual(
      Array(3).fill(['new-2024-01-02']),
    );
    expect(after[0]?.fields).toMatchObject({
      list: 'Verified Clinical Benefit',
      decided_on: '2026-03-04',
      trials_due: null,
    });
  });

  it('says at the top when a brand is no longer sold', () => {
    const lists = {
      'cancer-ongoing': table(
        ['Gone (gone)', 'For a cancer', '1/2/2024', ''],
        ['Half (half)', 'For a cancer', '1/2/2024', ''],
        ['Other (other)', 'For a cancer', '1/2/2024', ''],
      ),
    };
    const products = [
      { brand_name: 'GONE', marketing_status: 'Discontinued' },
      { brand_name: 'HALF', marketing_status: 'Discontinued' },
      { brand_name: 'HALF', marketing_status: 'Prescription' },
    ];
    const [gone, half, other] = readItem(adapter, itemOf(JSON.stringify({ lists, products })));
    expect([gone, half, other].map((each) => each?.fields.sold)).toEqual([false, true, null]);
    if (!gone || !half) throw new Error('No records');
    const bodyOf = (record: typeof gone) => emitFacts(adapter, record).statements[0]?.body;
    expect(bodyOf(gone)).toBe(
      'The FDA approved Gone (gone) early for this use: “For a cancer”. The FDA now lists the brand as discontinued.',
    );
    expect(bodyOf(half)).not.toContain('discontinued');
  });

  it('stops when a table has other columns', () => {
    const other = table(['x', 'x', '1/2/2024', 'x']).replace('Drug Name', 'Current Status');
    expect(() => adapter.parse(itemOf({ 'cancer-ongoing': other }))).toThrow('other columns');
    const merged = table(['<b>x</b>', 'x', '1/2/2024', 'x']).replace('<td>', '<td rowspan="2">');
    expect(() => adapter.parse(itemOf({ 'cancer-ongoing': merged }))).toThrow('merged cells');
  });
});
