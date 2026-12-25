import {
  defineAdapter,
  parseCsv,
  planetKeys,
  planetPage,
  planetSuffix,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/**
 * Its "Retracted" takes back the planet and not a paper, so it is `refuted` here.
 * The page shows the word itself.
 */
const POSITIONS = {
  Confirmed: 'confirmed',
  Candidate: 'candidate',
  Unconfirmed: 'candidate',
  Controversial: 'disputed',
  Retracted: 'refuted',
} as const;

/**
 * Words that give a planet a page of its own when NASA does not list it. There are thousands
 * of candidates, and those only add to a page that is there. "Confirmed" has a rule of its own.
 */
const QUESTIONED: readonly string[] = ['Unconfirmed', 'Controversial', 'Retracted'];

/**
 * In masses of Jupiter. The catalog also lists brown dwarfs, many of them without a star, and
 * its word for those is "Confirmed" too. This is where NASA draws the line.
 */
const HEAVIEST_PLANET = 30;

/** Comets, moons and visitors from other stars are listed too, and are no planets. */
const NO_PLANET = /^(?:Exocomet|Exomoon|ISO) /;

const fieldsSchema = z.object({
  status: z.string(),
  names: z.array(z.string().min(1)).min(1),
  keys: z.array(z.string().min(1)).min(1),
  star: z.string().nullable(),
  period_days: z.number().positive().nullable(),
  method: z.string().nullable(),
  year: z.string().nullable(),
  published: z.string().nullable(),
  /** Only there for one that is too heavy for a planet. */
  too_heavy: z.literal(true).optional(),
});

const list = (value: string | undefined) =>
  (value ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',
  probe: async () => null,

  parse(item) {
    const planets = parseCsv(item.body).filter((row) => row.name && !NO_PLANET.test(row.name));
    const written = new Set(planets.map((row) => row.name));
    const read = planets.map((row) => {
      const name = row.name ?? '';
      // What turned out to be a star is renamed from `Kepler-699 b` to `Kepler-699 B`.
      const wasPlanet = / B$/.test(name) && !written.has(name.replace(/B$/, 'b'));
      const suffix = wasPlanet ? 'b' : planetSuffix(name);
      const stars = [row.star_name ?? '', ...list(row.star_alternate_names)].filter(Boolean);
      const byStar = suffix?.startsWith('.') === false ? stars.map((s) => `${s} ${suffix}`) : [];
      const names = [...new Set([name, ...list(row.alternate_names), ...byStar])];
      const [key = '', ...weaker] = planetKeys(names);
      // `HAT-P-1 Bb` is what others call `HAT-P-1 b`, if the main star has no planet b.
      const [plain = ''] = planetKeys([name.replace(/ B([b-z])$/, ' $1').replace(/ B$/, ' b')]);
      return { row, name, names, key, weaker, plain };
    });
    // A weaker name that two entries share says nothing, and the main name of one is its own.
    const owners = new Map<string, Set<string>>();
    for (const { name, key, weaker } of read) {
      for (const each of [key, ...weaker])
        owners.set(each, (owners.get(each) ?? new Set()).add(name));
    }
    /** `X (AB)b` and the star `X B` are both `X b` elsewhere, so neither may use that name. */
    const isUnclear = (name: string) =>
      / ?\(AB\) ?b$/.test(name) && written.has(name.replace(/ ?\(AB\) ?b$/, ' B'));
    // A slip in a name was once taken back as a planet of its own. That is no verdict on
    // the planet, whose right entry is still there.
    const isSlip = ({ row, key }: (typeof read)[number]) =>
      row.planet_status === 'Retracted' &&
      read.some((other) => other.key === key && other.row.planet_status !== 'Retracted');
    const own = read.filter((each) => !isSlip(each));
    return own.map(({ row, name, names, key, weaker, plain }) => {
      const clear = weaker.filter((each) => owners.get(each)?.size === 1);
      const keys = isUnclear(name) ? [] : clear;
      return {
        native_id: name,
        url: `https://exoplanet.eu/catalog/${encodeURIComponent(name)}/`,
        title: name,
        fields: {
          status: row.planet_status ?? '',
          names,
          keys: [...new Set([key, ...keys, ...(owners.has(plain) ? [] : [plain])])],
          star: row.star_name || null,
          period_days: Number(row.orbital_period) || null,
          method: row.detection_type || null,
          year: row.discovered || null,
          published: row.publication || null,
          ...(Number(row.mass || row.mass_sini) > HEAVIEST_PLANET ? { too_heavy: true } : {}),
        },
      };
    });
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { status, names, keys, star, period_days, method, year, published } = fields;
    const isPlanet = status === 'Confirmed' && star !== null && !fields.too_heavy;
    return planetPage({
      title: record.native_id,
      names,
      keys,
      star,
      period_days,
      opens: isPlanet || QUESTIONED.includes(status) ? 'alone' : false,
      facts: [
        ['How it was found', method],
        ['First reported', year],
        ['Where it was reported', published],
      ],
      position: { value: readStatus(POSITIONS, status), word: status, url: record.url },
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 9000, maxChangePct: 3, maxGonePct: 3 },
});
