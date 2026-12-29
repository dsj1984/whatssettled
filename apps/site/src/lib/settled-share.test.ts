import { expect, it } from 'vitest';
import { buildStates } from '../fixtures/states.ts';
import { indexDataset } from './dataset.ts';
import { activeProblems, familyGroups } from './lists.ts';
import {
  allShares,
  areaShares,
  everyShare,
  FIRST_YEAR,
  fieldShares,
  overallShare,
  percentSettled,
  plainShare,
  ringFile,
  settledText,
  settledWithoutYear,
} from './settled-share.ts';
import { states } from './testing.ts';

const DAY = '2026-12-24T00:00:00Z';
const at = (area: string, index = states) =>
  areaShares(index).find((share) => share.area === area) ?? expect.fail(`no ${area}`);
const indexAt = (asOf: string, data = buildStates()) => indexDataset(data, { asOf, sample: true });

it('puts every problem of the site in a ring', () => {
  const fields = allShares(states).areas.flatMap(({ shares }) => shares);
  const inFields = new Set(fields.map(({ field }) => field));
  expect(inFields).toContain('mathematics');
  expect(ringFile(states).codes).toHaveLength(activeProblems(states).length);
  expect(areaShares(states).map(({ area }) => area)).toEqual([
    'math',
    'physical',
    'life',
    'society',
  ]);
});

it('counts a clear yes or no as settled, and nothing else', () => {
  const codes = ringFile(states).codes;
  const settled = new Set(
    activeProblems(states)
      .filter((_, i) => codes[i] !== '0')
      .map(({ id }) => id),
  );
  const inFamily = (slug: string) =>
    familyGroups(states).find(({ filter }) => filter.group === slug)?.problems ?? [];
  const clear = ['settled', 'held-up', 'did-not-hold-up'].flatMap(inFamily);
  const unclear = new Set(
    ['open', 'waiting', 'disputed', 'under-review'].flatMap(inFamily).map(({ id }) => id),
  );
  // A problem in both has a main part that is not settled.
  expect(clear.some(({ id }) => unclear.has(id))).toBe(true);
  for (const id of settled) expect([id, unclear.has(id)]).toEqual([id, false]);
  const left = clear.filter(({ id }) => !unclear.has(id) && !settled.has(id));
  // Someone claims a checked proof of each, and a list still calls it open.
  expect(left.map(({ title }) => title)).toContain('Riemann hypothesis');
  expect(left.every(({ id }) => ['P2', 'P3', 'P4', 'P8', 'P921', 'P1434'].includes(id))).toBe(true);
});

it('adds up to 100%, with the same three lines and one period for every ring', () => {
  for (const share of areaShares(states)) {
    const [done = 0, fresh = 0, rest = 0] = share.parts.map(({ text }) =>
      text.startsWith('<') ? 0 : Number.parseInt(text, 10),
    );
    expect([done + fresh, done + fresh + rest]).toEqual([percentSettled(share), 100]);
    expect(share.parts.map(({ text }) => text.replace(/^<?\d+% /, ''))).toEqual([
      'previously settled',
      'recently settled',
      'not settled',
    ]);
    expect(share.period).toBe(at('math').period);
  }
});

/** The sample, with this many copies of its confirmed planet in a field. */
function withPlanets(copies: number, field = 'physics') {
  const data = buildStates();
  const statement = data.statements.find(({ problem_id }) => problem_id === 'P1201');
  const problem = data.problems.find(({ id }) => id === 'P1201');
  const position = data.positions.find((p) => p.statement_id === statement?.id);
  const source = data.sources.find(({ id }) => id === position?.source_id);
  const status = data.statement_status.filter((row) => row.statement_id === statement?.id);
  if (!statement || !problem || !position || !source) return expect.fail('no planet');
  data.sources.push({ ...source, id: 'nasa-exoplanets' });
  for (let i = 0; i < copies; i++) {
    const id = `P9${1000 + i}`;
    data.problems.push({ ...problem, id, slug: `${problem.slug}-${i}` });
    data.statements.push({ ...statement, id: `S${id}`, problem_id: id });
    data.problem_fields.push({ problem_id: id, field_id: field });
    data.statement_status.push(...status.map((row) => ({ ...row, statement_id: `S${id}` })));
    data.positions.push({
      ...position,
      id: `${position.id}-${i}`,
      statement_id: `S${id}`,
      source_id: 'nasa-exoplanets',
      source_record_version_id: null,
    });
  }
  return indexAt('2026-12-24T00:00:00Z', data);
}

it('counts a group of a collection as one problem, and says how many problems there are', () => {
  const without = at('physical', withPlanets(0));
  // Nothing tells the copies apart, so all of them are one group.
  const large = at('physical', withPlanets(400));
  expect(large.total).toBe(without.total + 1);
  expect(large.settled).toBe(without.settled + 1);
  expect(large.problems).toBe(`${Number.parseInt(without.problems, 10) + 400} problems`);
});

it('calls a group settled only when all its entries are', () => {
  const planets = withPlanets(400);
  const position = planets.data.positions.find(({ statement_id }) => statement_id === 'SP91000');
  if (!position) return expect.fail('no copy');
  position.value = 'stated_open';
  const { settled, total } = at('physical', indexAt(DAY, planets.data));
  const complete = at('physical', withPlanets(400));
  expect(settled).toBe(complete.settled - 1);
  expect(total).toBe(complete.total);
});

it('counts groups in a field, and entries in the ring of a collection', () => {
  const field = 'mathematics/number-theory';
  const { own, collections } = fieldShares(withPlanets(400, field), field);
  expect(own?.total).toBeLessThan(400);
  // The ring of a collection is about its entries.
  expect(collections[0]).toMatchObject({ total: 400 });
});

it('shows a collection on the page of its field', () => {
  const field = 'mathematics/number-theory';
  expect(fieldShares(states, field).collections).toEqual([]);
  const index = withPlanets(400, field);
  expect(fieldShares(index, field).collections).toMatchObject([
    { name: 'Planets around other stars', href: `/browse?field=${field}&kind=planets` },
  ]);
  expect(fieldShares(index, 'mathematics').collections).toEqual([]);
});

/** The answers of the Erdős list with a date, or read from a list without dates. */
function solvedOn(date: string | null, asOf: string, openBefore = false) {
  const data = buildStates();
  const solved = data.positions.filter(
    (p) => p.source_id === 'erdos-db' && ['proved', 'disproved'].includes(p.value),
  );
  expect(solved).toHaveLength(2);
  for (const position of solved) {
    position.asserted_at = date;
    if (date === null) position.source_id = 'formal-conjectures';
    if (openBefore) {
      const observed_at = '2020-01-01T00:00:00Z';
      data.positions.push({ ...position, id: `${position.id}-old`, value: 'open', observed_at });
    }
  }
  return at('math', indexAt(asOf, data));
}

it('counts what was settled this year as recent', () => {
  const { fresh } = solvedOn('2025-12-31', DAY);
  expect(solvedOn('2026-02-01', DAY)).toMatchObject({ fresh: fresh + 2, period: 'in 2026' });
});

it('keeps last year as recent until the new one is 90 days old', () => {
  const january = solvedOn('2026-02-01', '2027-01-02T00:00:00Z');
  expect(january).toMatchObject({ period: 'since January 2026' });
  expect(january.fresh).toBeGreaterThanOrEqual(2);
  expect(solvedOn('2026-02-01', '2027-05-02T00:00:00Z')).toMatchObject({
    fresh: 0,
    period: 'in 2027',
  });
});

it('takes 90 days when enough was settled in them', () => {
  const data = buildStates();
  for (const position of data.positions.filter(({ value }) => value === 'proved')) {
    position.source_id = 'erdos-db';
    position.asserted_at = '2026-12-01';
  }
  const { own } = fieldShares(indexAt(DAY, data), 'mathematics/number-theory');
  expect(own?.period).toBe('in the last 90 days');
});

it('dates an answer from a list without dates only when we saw it change', () => {
  const { fresh } = solvedOn('2025-12-31', DAY);
  const undated = solvedOn(null, DAY);
  expect(undated.fresh).toBe(fresh);
  expect(solvedOn(null, DAY, true)).toMatchObject({
    settled: undated.settled,
    fresh: fresh + 2,
  });
});

it('gives a field one ring, without its parts', () => {
  const { own, collections } = fieldShares(states, 'mathematics');
  expect(own?.total).toBeGreaterThan(0);
  expect(collections).toEqual([]);
});

it('marks the rings that are about health', () => {
  expect(at('life').medical).toBe(true);
  expect(at('math').medical).toBe(false);
});

it('never rounds up to everything or down to nothing', () => {
  expect(percentSettled({ settled: 999, total: 1000 })).toBe(99);
  expect(percentSettled({ settled: 1, total: 1000 })).toBe(1);
  expect(percentSettled({ settled: 0, total: 9 })).toBe(0);
  expect(percentSettled({ settled: 9, total: 9 })).toBe(100);
});

it('says less than 1% below half a percent, and 0% only for nothing', () => {
  const shown = [0, 1, 4, 5, 14, 15, 1000].map((settled) => settledText({ settled, total: 1000 }));
  expect(shown).toEqual(['0%', '<1%', '<1%', '1%', '1%', '2%', '100%']);
});

it('says less than 1% beside a ring only for a part that has problems', () => {
  const shares = [
    ...areaShares(states),
    ...allShares(states).areas.flatMap(({ shares }) => shares),
    ...areaShares(withPlanets(1000)),
  ];
  for (const { text, count } of shares.flatMap(({ parts }) => parts)) {
    expect(text.startsWith('0%')).toBe(count === 0);
  }
});

it('counts every problem at most once in the overall share', () => {
  const { settled, total } = overallShare(states);
  expect(total).toBeLessThan(activeProblems(states).length);
  expect(total).toBeGreaterThan(Math.max(...areaShares(states).map((area) => area.total)));
  expect(settled).toBeGreaterThan(0);
  expect(settled).toBeLessThan(total);
});

it('also gives the share with every problem counted on its own', () => {
  const plain = plainShare(states);
  expect(plain.total).toBe(activeProblems(states).length);
  // A group is settled only when all its entries are, so grouping can only lose settled ones.
  expect(plain.settled).toBeGreaterThanOrEqual(overallShare(states).settled);
  expect(plain.settled).toBeLessThan(plain.total);
});

it('charts a share that never falls and ends at the one beside it', () => {
  const shares = [everyShare(states), ...areaShares(states)];
  for (const { history, settled, total } of shares) {
    const { undated, years } = history;
    expect(years).toHaveLength(Number(DAY.slice(0, 4)) - FIRST_YEAR + 1);
    expect(years).toEqual(years.toSorted((a, b) => a - b));
    expect(undated + (years.at(-1) ?? 0)).toBeCloseTo((100 * settled) / total, 0);
  }
});

it('puts an answer in the chart in its year, and one without a year below it', () => {
  const at2010 = ({ history }: { history: { years: number[] } }) =>
    history.years[2010 - FIRST_YEAR] ?? 0;
  const [dated, later, undated] = ['2010-05-01', '2011-05-01', null].map((day) =>
    solvedOn(day, DAY),
  );
  if (!dated || !later || !undated) return expect.fail('no shares');
  expect(at2010(dated)).toBeGreaterThan(at2010(later));
  expect(undated.history.undated).toBeGreaterThan(later.history.undated);
});

it('puts a good guess at a year in the chart, and nowhere else', () => {
  const plain = buildStates();
  const [problem] = settledWithoutYear(indexAt(DAY, plain));
  if (!problem) return expect.fail('every settled problem has a year');
  const withGuess = (confidence: number) => {
    const data = buildStates();
    data.guesses.push({
      problem_id: problem.id,
      kind: 'settled_year',
      best: 2026,
      earliest: 2026,
      latest: 2026,
      confidence,
      evidence: 'stated',
      quotes_json: [],
      model: 'test',
      prompt_version: 'test',
      created_at: DAY,
    });
    return indexAt(DAY, data);
  };
  const [none, weak, good] = [indexAt(DAY, plain), withGuess(69), withGuess(70)];
  expect(everyShare(weak)).toEqual(everyShare(none));
  expect(everyShare(good).history.undated).toBeLessThan(everyShare(none).history.undated);
  expect(everyShare(good).parts).toEqual(everyShare(none).parts);
  expect(ringFile(good)).toEqual(ringFile(none));
  expect(settledWithoutYear(good)).not.toContainEqual(problem);
  expect(settledWithoutYear(weak)).toContainEqual(problem);
});

it('takes no date from a day on which a list was filled in bulk', () => {
  expect(solvedOn('2025-08-31', DAY).history.undated).toBe(solvedOn(null, DAY).history.undated);
});

it.each([
  ['bird-lists', { authority: '(Vieillot, 1998)' }, { authority: 'Vieillot' }],
  ['minerals', { year: null, approval: 'IMA2009-097' }, { year: null, approval: null }],
])('dates an entry of %s by its description or approval', (source_id, dated, undated) => {
  const undatedShare = (fields_json: Record<string, string | null>) => {
    const { data } = withPlanets(1);
    const position = data.positions.find(({ statement_id }) => statement_id === 'SP91000');
    const [version] = data.source_record_versions;
    const [source] = data.sources;
    if (!position || !version || !source) return expect.fail('no copy');
    data.sources.push({ ...source, id: source_id });
    const id = `${source_id}:x@${'0'.repeat(16)}`;
    data.source_record_versions.push({ ...version, id, fields_json });
    Object.assign(position, { source_id, source_record_version_id: id });
    return everyShare(indexAt(DAY, data)).history.undated;
  };
  expect(undatedShare(dated)).toBeLessThan(undatedShare(undated));
});

it('links the parts of the whole site to lists without a field', () => {
  const { href, parts } = everyShare(states);
  expect(href).toBe('/browse');
  expect(parts.map((part) => part.href)).toContain('/browse?ring=open');
});
