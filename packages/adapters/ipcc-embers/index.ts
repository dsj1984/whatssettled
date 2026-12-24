import {
  defineAdapter,
  nameActor,
  type ParsedRecord,
  type RawItem,
  readStatus,
  zenodoFile,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** The IPCC's scale, from the least sure to the most. */
const CONFIDENCE = {
  L: { rank: 0, words: 'low confidence', position: 'assessed_low' },
  M: { rank: 1, words: 'medium confidence', position: 'assessed_medium' },
  MH: { rank: 1, words: 'medium to high confidence', position: 'assessed_medium' },
  H: { rank: 2, words: 'high confidence', position: 'assessed_high' },
  VH: { rank: 3, words: 'very high confidence', position: 'assessed_high' },
} as const;

const REPORTS = {
  TAR: 'Third Assessment Report',
  Smith09: 'Smith and others, an update of the Fourth Assessment Report',
  AR5: 'Fifth Assessment Report',
  'SR1.5': 'Special Report on 1.5 °C',
  SROCC: 'Special Report on the Ocean and Cryosphere',
  SRCCL: 'Special Report on Climate Change and Land',
  AR6: 'Sixth Assessment Report',
} as const;

/** What the risk is measured against. Diagrams about sea level, CO2 or land use are left out. */
const WARMING = {
  GMT: 'global warming',
  GMSST: 'warming of the sea surface',
} as const;

const LEVELS = {
  'undetectable to moderate': 'moderate',
  'moderate to high': 'high',
  'high to very high': 'very high',
} as const;

/** The step that a page is about: where a risk becomes severe and widespread. */
const MAIN_STEP = 'high';

/** The IPCC's key risks, and the OpenAlex subfield that each is filed under. */
const SUBFIELDS: Readonly<Record<string, string>> = {
  'RKR-B.O': '1910',
  'RKR-B.T': '2303',
  'RKR-F': '1102',
  'RKR-G': '2312',
};
const CLIMATE_CHANGE = '2306';
/** Pages about health need rules of their own first. */
const HEALTH = 'RKR-E';

/** How much people adapt, from the least. A page lists its diagrams in this order. */
const SCENARIOS = [
  'low adaptation',
  'low to medium adaptation',
  'medium adaptation',
  'high adaptation',
] as const;

const archiveSchema = z.object({
  embers: z.array(
    z.object({
      id: z.int(),
      longname: z.string().min(1),
      mainfigure_id: z.int(),
      scenariogroup_id: z.int().nullable(),
      scenario_id: z.int().nullable(),
      haz_name_std: z.string(),
      keywords: z.string(),
      /** Below 1 when the authors leave a diagram out, for example because a newer one replaced it. */
      inclusion_level: z.int(),
      transitions: z.array(
        z.object({
          name: z.string(),
          confidence: z.array(z.string()).max(1),
          levels: z.object({ min: z.number(), max: z.number() }),
        }),
      ),
    }),
  ),
  figures: z.array(z.object({ id: z.int(), biblioreference_cite_key: z.string() })),
  scenarios: z.array(z.object({ id: z.int(), name: z.string() })),
  biblioreferences: z.array(z.object({ cite_key: z.string(), year: z.string().regex(/^\d{4}$/) })),
});
type Archive = z.output<typeof archiveSchema>;
type Ember = Archive['embers'][number];

const assessmentSchema = z.object({
  /** Number of the diagram on climrisk.org. */
  ember: z.int(),
  report: z.string(),
  year: z.string(),
  /** How much people are assumed to adapt, when the diagram says. */
  scenario: z.enum(SCENARIOS).nullable(),
  measure: z.enum(['GMT', 'GMSST']),
  steps: z.array(
    z.object({
      to: z.enum(['moderate', 'high', 'very high']),
      from_c: z.number(),
      to_c: z.number(),
      confidence: z.string().nullable(),
    }),
  ),
});
type Assessment = z.output<typeof assessmentSchema>;

const fieldsSchema = z.object({
  theme: z.string().nullable(),
  /** The oldest report first. */
  assessments: z.array(assessmentSchema).min(1),
});

const REASON_FOR_CONCERN = /^Reasons for concern [^:]*: (\d)\.? +(\S.*)$/;

/** Cuts an ending such as " - low adaptation", " - with adaptation" or " with limited adaptation" off a name. */
function withoutAdaptation(name: string): string {
  if (!name.endsWith(' adaptation')) return name;
  const dash = name.lastIndexOf(' - ');
  const cut = dash === -1 ? name.lastIndexOf(' with ') : dash;
  return cut === -1 ? name : name.slice(0, cut);
}

/**
 * Diagrams of one risk share a page. That is so for the five "reasons for concern", which
 * most reports rate again, and for diagrams of one figure that differ in how much people adapt.
 */
export function riskOf(ember: Pick<Ember, 'id' | 'longname' | 'scenariogroup_id'>) {
  const [, reason, concern] = REASON_FOR_CONCERN.exec(ember.longname) ?? [];
  if (reason && concern) return { id: `rfc-${reason}`, name: concern };
  const name = withoutAdaptation(ember.longname.replace(/ - SSP\d$/, '')).trim();
  const group = ember.scenariogroup_id;
  return { id: group === null ? `ember-${ember.id}` : `group-${group}`, name };
}

function themeOf(keywords: string): string | null {
  // The first key risk is the main one.
  return /RKR-[A-Z](?:\.[A-Z])?/.exec(keywords)?.[0] ?? null;
}

function isWarming(measure: string): measure is keyof typeof WARMING {
  return Object.hasOwn(WARMING, measure);
}

interface Named {
  readonly name: string;
}

const KNOWN_SCENARIOS = Object.fromEntries(SCENARIOS.map((name) => [name, name])) as {
  readonly [K in (typeof SCENARIOS)[number]]: K;
};

function adaptation(a: Assessment, b: Assessment): number {
  const order = ({ scenario }: Assessment) => (scenario ? SCENARIOS.indexOf(scenario) : -1);
  return order(a) - order(b) || a.ember - b.ember;
}

function parseArchive(item: RawItem): ParsedRecord[] {
  const archive = archiveSchema.parse(JSON.parse(item.body));
  const chapters = new Map(archive.figures.map((row) => [row.id, row.biblioreference_cite_key]));
  const scenarios = new Map(archive.scenarios.map((row) => [row.id, row.name]));
  const years = new Map(archive.biblioreferences.map((row) => [row.cite_key, row.year]));

  const risks = new Map<string, { theme: string | null; found: (Assessment & Named)[] }>();
  for (const ember of archive.embers) {
    const measure = ember.haz_name_std;
    const theme = themeOf(ember.keywords);
    if (ember.inclusion_level < 1 || theme === HEALTH || !isWarming(measure)) continue;
    const chapter = chapters.get(ember.mainfigure_id) ?? '';
    const year = years.get(chapter);
    if (!year) throw new Error(`Diagram ${ember.id} names no report`);
    const { id, name } = riskOf(ember);
    const risk = risks.get(id) ?? { theme, found: [] };
    const scenario = scenarios.get(ember.scenario_id ?? -1)?.toLowerCase();
    risk.found.push({
      name,
      ember: ember.id,
      report: readStatus(REPORTS, chapter.split('-')[0] ?? ''),
      year,
      scenario: scenario === undefined ? null : readStatus(KNOWN_SCENARIOS, scenario),
      measure,
      steps: ember.transitions.map(({ name: step, confidence: [letter], levels }) => ({
        to: readStatus(LEVELS, step),
        from_c: levels.min,
        to_c: levels.max,
        confidence: letter === undefined ? null : readStatus(CONFIDENCE, letter).words,
      })),
    });
    risks.set(id, risk);
  }

  return [...risks].flatMap(([native_id, { theme, found }]) => {
    const inOrder = found.toSorted((a, b) => a.year.localeCompare(b.year) || adaptation(a, b));
    const assessments = inOrder.map(({ name: _, ...assessment }) => assessment);
    const main = newestRated(assessments)[0];
    // Without a rated step to high risk there is no verdict to show.
    if (!main) return [];
    // Names change a little between reports. The newest one is used.
    const name = inOrder.at(-1)?.name ?? '';
    return [
      {
        native_id,
        url: `https://climrisk.org/cree/ember/${main.ember}/`,
        title: `Climate risk: ${name}`,
        fields: { theme, assessments },
        locator: { version: item.context.commit ?? null },
      },
    ];
  });
}

function mainStep(assessment: Assessment) {
  const step = assessment.steps.find(({ to }) => to === MAIN_STEP);
  return step?.confidence ? { ...step, confidence: step.confidence } : null;
}

/** What the newest report says about the main step, once for each level of adaptation. */
function newestRated(assessments: readonly Assessment[]): Assessment[] {
  const newest = assessments.at(-1)?.year;
  return assessments.filter((each) => each.year === newest && mainStep(each) !== null);
}

function degrees(from: number, to: number): string {
  return `${Number(from.toFixed(3))} °C and ${Number(to.toFixed(3))} °C`;
}

function sentence(assessment: Assessment): string {
  const step = mainStep(assessment);
  if (!step) throw new Error(`Diagram ${assessment.ember} has no rated step to high risk`);
  const start = assessment.scenario === null ? 'The' : `With ${assessment.scenario}, the`;
  const range = degrees(step.from_c, step.to_c);
  return `${start} risk goes from moderate to high between ${range} of ${WARMING[assessment.measure]} above pre-industrial levels.`;
}

/** One row for the page: every step in one diagram, in short. */
function row(assessment: Assessment): { name: string; value: string } {
  const { report, year, scenario, steps } = assessment;
  return {
    name: `${report} (${year})${scenario === null ? '' : `, ${scenario}`}`,
    value: steps
      .map(({ to, from_c, to_c, confidence }) => {
        const range = `${to} risk is reached between ${degrees(from_c, to_c)}`;
        return `${range} (${confidence ?? 'confidence not stated'})`;
      })
      .join('; ')
      .replace(/^./, (letter) => letter.toUpperCase()),
  };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  // The number for all versions. Each version has its own number in the name of the file.
  ...zenodoFile('12626976', /^embers_archive_.*\.json$/),
  parse: parseArchive,

  emit(record) {
    const { theme, assessments } = fieldsSchema.parse(record.fields);
    const newest = newestRated(assessments);
    const year = newest[0]?.year ?? null;
    const ratings = newest.flatMap((each) => {
      const found = Object.values(CONFIDENCE).find(
        ({ words }) => words === mainStep(each)?.confidence,
      );
      return found ? [{ ...found, scenario: each.scenario }] : [];
    });
    const [weakest] = ratings.toSorted((a, b) => a.rank - b.rank);
    if (!weakest) throw new Error(`${record.native_id} has no rating`);
    const differ = ratings.some(({ words }) => words !== weakest.words);
    const author = nameActor('Intergovernmental Panel on Climate Change', 'organization');
    const body = newest.map(sentence).join(' ');
    const subfield = SUBFIELDS[theme ?? ''];
    return {
      page: {
        key: `ipcc-risk:${record.native_id}`,
        title: record.title ?? record.native_id,
        names: [],
        subfields: subfield ? [subfield, CLIMATE_CHANGE] : [CLIMATE_CHANGE],
        opens: true,
      },
      actors: [author],
      statements: [
        {
          key: 'statement',
          role: 'main',
          label: 'The statement',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: body,
          lean_name: null,
          context_json: { facts: assessments.map(row) },
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'statement',
          tier: 'empirical',
          value: weakest.position,
          original_word: differ
            ? ratings.map(({ words, scenario }) => `${words} (${scenario})`).join('; ')
            : weakest.words,
          source_url: record.url,
          asserted_at: year,
          said_by: author.id,
        },
      ],
      refs: [{ scheme: 'url', value: record.url, relation: 'cites' }],
    };
  },

  shapeOf: (item) => archiveSchema.parse(JSON.parse(item.body)).embers,
  guards: { minRecords: 60, maxChangePct: 10, maxGonePct: 10 },
});
