import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'sources.tsv',
  url: 'https://example.org/gll_psc_v41.fit',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/sources.tsv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('\tfsrq\t', '\tquark star\t') },
});

const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('leaves a source open that lies near no known object', () => {
  expect(factsOf('4FGL J0000.3-7355')).toMatchObject({
    page: {
      key: 'gamma-ray-source:4fgl-j0000.3-7355',
      title: 'What is the gamma-ray source 4FGL J0000.3-7355?',
      names: ['4FGL J0000.3-7355', 'FL16Y J0000.4-7354'],
      subfields: ['own:space-signals'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Place in the sky', value: '0.1° east, 73.9° south' },
            { name: 'Strength of the signal', value: '10 sigma' },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'unassociated' }],
  });
});

it('calls only a class in capitals settled, and not an object that is a riddle itself', () => {
  const verdict = (id: string) => factsOf(id).positions[0];
  expect(verdict('4FGL J0002.8+6217')).toMatchObject({
    value: 'solved_unspecified',
    original_word: 'identified, PSR',
  });
  expect(verdict('4FGL J0112.8+3208')).toMatchObject({
    value: 'candidate',
    original_word: 'associated, fsrq',
  });
  expect(verdict('4FGL J1507.9-6228e')).toMatchObject({ value: 'candidate' });
});

it('names a match that the list itself calls weak, and leaves the source open', () => {
  const { statements, positions } = factsOf('4FGL J0003.3+2511');
  expect(statements[0]?.context_json).toMatchObject({
    facts: expect.arrayContaining([{ name: 'Weaker match', value: 'CRATES J000318+245940' }]),
  });
  expect(positions).toMatchObject([{ value: 'stated_open' }]);
});

it('gives the old name to the brighter half of a source that turned out to be two', () => {
  const ids = records.map(({ native_id }) => native_id);
  expect(factsOf('4FGL J0949.2+1749').page?.names).toContain('FL16Y J0948.5+1753');
  expect(ids).toContain('FL16Y J0950.2+1743');
  // Two entries for the light of one object.
  expect(ids.filter((id) => id.includes('J0240.5'))).toEqual(['4FGL J0240.5+6113']);
});

const card = (key: string, value: string | number) =>
  `${key.padEnd(8)}= ${typeof value === 'string' ? `'${value}'` : value}`.padEnd(80);
const block = (text: string, filler: string) => text.padEnd(2880, filler);

/** A FITS file with one table of two rows, and an array before the cells that we read. */
function fitsFile(): string {
  const start = [card('SIMPLE', 'T'), card('BITPIX', 8), card('NAXIS', 0), 'END'.padEnd(80)];
  const forms: [string, string][] = [
    ['Flux_Band', '2E'],
    ['Source_Name', '18A'],
    ['RAJ2000', 'E'],
    ['DEJ2000', 'D'],
    ['Signif_Avg', 'E'],
    ['ASSOC_FGL', '18A'],
    ['CLASS1', '5A'],
    ['ASSOC1', '4A'],
    ['ASSOC2', '4A'],
    ['Flags', 'I'],
  ];
  const table = [
    card('XTENSION', 'BINTABLE'),
    card('BITPIX', 8),
    card('NAXIS', 2),
    card('NAXIS1', 8 + 18 + 4 + 8 + 4 + 18 + 5 + 4 + 4 + 2),
    card('NAXIS2', 2),
    card('PCOUNT', 0),
    card('GCOUNT', 1),
    card('TFIELDS', forms.length),
    ...forms.flatMap(([name, form], i) => [
      card(`TTYPE${i + 1}`, name),
      card(`TFORM${i + 1}`, form),
    ]),
    card('EXTNAME', 'LAT_Point_Source_Catalog'),
    'END'.padEnd(80),
  ];
  const row = (name: string, flags: number) => {
    const numbers = Buffer.alloc(16);
    numbers.writeFloatBE(1.5, 0);
    numbers.writeDoubleBE(-20.25, 4);
    numbers.writeFloatBE(7, 12);
    const last = Buffer.alloc(2);
    last.writeInt16BE(flags);
    const texts = `${''.padEnd(18, '\0')}${'PSR'.padEnd(5, '\0')}${'Vela'}${'    '}`;
    return `${'\xff'.repeat(8)}${name}${numbers.toString('latin1')}${texts}${last.toString('latin1')}`;
  };
  const rows = row('5FGL J0006.0-2015 ', 0) + row('5FGL J0006.0-2016e', 2052);
  return block(start.join(''), ' ') + block(table.join(''), ' ') + block(rows, '\0');
}

it('follows the link to the newest list, and reads its table', async () => {
  const asked: string[] = [];
  const page = '<a href="gll_psc_v9.fit"></a><a href="gll_psc_v41.fit"></a>';
  const get = async (url: string) => {
    asked.push(url);
    return { status: 200, etag: null, body: url.endsWith('.fit') ? fitsFile() : page };
  };
  const items = adapter.fetch?.({ http: { get } } as never);
  if (!items) throw new Error('The adapter fetches nothing');
  const bodies: string[] = [];
  for await (const { body } of items) bodies.push(body);
  expect(asked.at(-1)).toBe('https://fermi.gsfc.nasa.gov/ssc/data/access/lat/psc/gll_psc_v41.fit');
  expect(bodies[0]?.split('\n').slice(1)).toEqual([
    '5FGL J0006.0-2015\t1.5\t-20.25\t7\t\tPSR\tVela\t\t0',
    '5FGL J0006.0-2016e\t1.5\t-20.25\t7\t\tPSR\tVela\t\t2052',
  ]);
});
