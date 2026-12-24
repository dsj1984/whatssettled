import { defineAdapter, type HttpClient, parseXlsx, type RawItem } from '@whatssettled/adapter-kit';
import { sha256Hex, slugify } from '@whatssettled/core';
import { z } from 'zod';
import { FILE_URL, manifest } from './manifest.ts';

const recordSchema = z.object({
  /** Percent of the light that becomes electricity. */
  efficiency: z.number().positive().max(100),
  /** The month of the measurement, or the year when the month is missing. */
  day: z.string().regex(/^\d{4}(-\d{2})?$/),
  by: z.string().nullable(),
  lab: z.string().nullable(),
});
type CellRecord = z.output<typeof recordSchema>;

const fieldsSchema = recordSchema.extend({
  area: z.string().nullable(),
  suns: z.number().nullable(),
  earlier: z.array(recordSchema),
});

const EARLIER_SHOWN = 3;
const RENEWABLE_ENERGY = '2105';
/** Entries that the chart leaves out are of no type. */
const NOT_ON_CHART = '(not on chart)';

/** Plain names for the types in the file. A new type gets a name from the file's own words. */
const NAMES: Readonly<Record<string, string>> = {
  'Crystalline Si Cells: Multicrystalline': 'multicrystalline silicon solar cells',
  'Crystalline Si Cells: Silicon heterostructures (HIT)': 'silicon heterojunction solar cells',
  'Crystalline Si Cells: Single crystal (concentrator)':
    'single-crystal silicon solar cells under concentrated light',
  'Crystalline Si Cells: Single crystal (non-concentrator)': 'single-crystal silicon solar cells',
  'Crystalline Si Cells: Thin-film crystal': 'thin-film crystalline silicon solar cells',
  'Emerging PV: CZTSSe cells': 'copper zinc tin sulfide (CZTSSe) solar cells',
  'Emerging PV: Dye-sensitized cells': 'dye-sensitized solar cells',
  'Emerging PV: Organic cells': 'organic solar cells',
  'Emerging PV: Organic tandem cells': 'organic tandem solar cells',
  'Emerging PV: Perovskite cells': 'perovskite solar cells',
  'Emerging PV: Perovskite tandem cells': 'all-perovskite tandem solar cells',
  'Emerging PV: Quantum dot cells': 'quantum dot solar cells',
  'Hybrid Tandems: CIGS/Si': 'CIGS and silicon tandem solar cells',
  'Hybrid Tandems: III-V/CIS': 'III-V and CIS tandem solar cells',
  'Hybrid Tandems: III-V/Si': 'III-V and silicon tandem solar cells',
  'Hybrid Tandems: Perovskite/CIGS': 'perovskite and CIGS tandem solar cells',
  'Hybrid Tandems: Perovskite/Organic': 'perovskite and organic tandem solar cells',
  'Hybrid Tandems: Perovskite/Si': 'perovskite and silicon tandem solar cells',
  'III-V Multijunction Cells: Concentrator':
    'III-V multijunction solar cells under concentrated light',
  'III-V Multijunction Cells: Three-junction or more (non-concentrator)':
    'III-V solar cells with three or more junctions',
  'III-V Multijunction Cells: Two-junction (non-concentrator)':
    'III-V solar cells with two junctions',
  'Single-Junction GaAs: Concentrator': 'gallium arsenide solar cells under concentrated light',
  'Single-Junction GaAs: Single crystal': 'single-crystal gallium arsenide solar cells',
  'Single-Junction GaAs: Thin-film crystal': 'thin-film gallium arsenide solar cells',
  'Thin-Film Technologies: Amorphous Si:H (stabilized)': 'amorphous silicon solar cells',
  'Thin-Film Technologies: CIGS': 'CIGS solar cells',
  'Thin-Film Technologies: CIGS (concentrator)': 'CIGS solar cells under concentrated light',
  'Thin-Film Technologies: CdTe': 'cadmium telluride solar cells',
};

/** Laboratories that the file names by letters or by a former name. */
const LABS: Readonly<Record<string, string>> = {
  AIST: 'AIST, Japan',
  ESTI: 'European Solar Test Installation',
  'JRC-ESTI': 'European Solar Test Installation',
  'FhG-ISE': 'Fraunhofer ISE',
  ISFH: 'ISFH, Hamelin',
  JET: 'Japan Electrical Safety and Environment Technology Laboratories',
  NLR: 'National Laboratory of the Rockies',
  NREL: 'National Laboratory of the Rockies (then NREL)',
  NPVM: 'National PV Industry Measurement and Testing Center, China',
};

const typeOf = (row: Record<string, string>) =>
  [row['Eff. Chart Material Class'], row['Eff. Chart Cell Type']].map((part) => part?.trim());

const text = (value: string | undefined) => value?.trim() || null;

/** The file keeps the noise of computer arithmetic, such as 26.699999999999999. */
function numberIn(value: string | undefined): number | null {
  const number = Number.parseFloat(value ?? '');
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100) / 100 : null;
}

function recordIn(row: Record<string, string>): (CellRecord & { row: Record<string, string> })[] {
  // "Combined" is the value under today's standard light, which makes old and new comparable.
  const efficiency =
    numberIn(row['Combined efficiency (%)']) ??
    numberIn(row['Revised/New Efficiency (%)']) ??
    numberIn(row['Efficiency (%)']);
  const year = /^\d{4}$/.exec(row.Year ?? '')?.[0];
  if (efficiency === null || !year) return [];
  const month = numberIn(row.Month);
  return [
    {
      efficiency,
      day: month ? `${year}-${String(month).padStart(2, '0')}` : year,
      by: text(row['Group(s)']),
      lab: text(row['Accredited Testing Centers']),
      row,
    },
  ];
}

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

function dayInWords(day: string): string {
  const [year, month] = day.split('-');
  return month ? `${MONTHS[Number(month) - 1]} ${year}` : (year ?? '');
}

const nameOf = (place: string | null) => (place === null ? null : (LABS[place] ?? place));

const plainRecord = ({ efficiency, by, day }: CellRecord) =>
  [`${efficiency}%`, nameOf(by), dayInWords(day)].filter(Boolean).join(', ');

async function readFile(http: HttpClient): Promise<string> {
  return (await http.get(FILE_URL, {}, 'base64')).body;
}

const rowsOf = (item: RawItem) => parseXlsx(Buffer.from(item.body, 'base64'));

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async ({ http }) => `sha256:${sha256Hex(await readFile(http))}`,
  async *fetch({ http }) {
    yield { name: 'cells.xlsx.base64', url: FILE_URL, body: await readFile(http), context: {} };
  },

  /** One entry for each type of cell: its best result, and the ones that it beat. */
  parse(item) {
    const types = new Map<string, Record<string, string>[]>();
    for (const row of rowsOf(item)) {
      const [group, type] = typeOf(row);
      if (!group || !type || type === NOT_ON_CHART) continue;
      const name = `${group}: ${type}`;
      types.set(name, [...(types.get(name) ?? []), row]);
    }
    return [...types].flatMap(([name, rows]) => {
      const records = rows
        .flatMap(recordIn)
        .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
      const steps = records.filter((each, i) =>
        records.slice(0, i).every((before) => before.efficiency < each.efficiency),
      );
      const best = steps.at(-1);
      if (!best) return [];
      const { row, ...record } = best;
      const suns = numberIn(row.Suns);
      const area = numberIn(row['Area (cm2)']);
      return [
        {
          native_id: slugify(name),
          url: manifest.homeUrl,
          title: NAMES[name] ?? `solar cells of the type ${name.replace(': ', ', ')}`,
          fields: {
            ...record,
            area: area === null ? null : String(area),
            suns: suns !== null && suns > 1 ? suns : null,
            earlier: steps
              .slice(0, -1)
              .slice(-EARLIER_SHOWN)
              .reverse()
              .map(({ row: _, ...each }) => each),
          },
        },
      ];
    });
  },

  emit(record) {
    const { area, by, day, earlier, efficiency, lab, suns } = fieldsSchema.parse(record.fields);
    const cells = record.title ?? record.native_id;
    const body = `The best confirmed result for ${cells} turns ${efficiency}% of the sunlight into electricity.`;
    const facts = [
      ['Made by', nameOf(by)],
      ['Measured by', nameOf(lab)],
      ['Measured in', dayInWords(day)],
      ['Size of the cell', area === null ? null : `${area} cm²`],
      ['Light', suns === null ? null : `${suns} times normal sunlight`],
      ['Results it beat', earlier.map(plainRecord).join('; ') || null],
    ].flatMap(([name, value]) => (name && value ? [{ name, value }] : []));
    return {
      page: {
        key: `solar-record:${record.native_id}`,
        title: `Best efficiency of ${cells}`,
        names: [],
        subfields: [RENEWABLE_ENERGY],
        opens: true,
      },
      statements: [
        {
          key: 'record',
          role: 'main',
          label: 'The best result',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: body,
          lean_name: null,
          context_json: { basis: 'description', facts },
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'record',
          tier: 'empirical',
          value: 'confirmed',
          original_word: 'Highest confirmed conversion efficiency',
          source_url: manifest.homeUrl,
          asserted_at: day.slice(0, 4),
        },
      ],
    };
  },

  shapeOf: rowsOf,
  guards: { minRecords: 20, maxChangePct: 20, maxGonePct: 10 },
});
