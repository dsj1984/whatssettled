import { gzipSync } from 'node:zlib';
import type { SiteIndex } from '../lib/dataset.ts';
import { must } from '../lib/dataset.ts';
import { activeProblems } from '../lib/lists.ts';
import { checksOf, sourceChecks } from '../lib/page-dates.ts';
import { PAGE_TYPES } from '../lib/page-health.ts';
import { healthOfPage } from '../problem-pages/build.ts';
import {
  flagsOf,
  HEALTH_COLUMNS,
  HEALTH_META,
  HEALTH_TODAY,
  type HealthColumns,
  type HealthDay,
  type HealthMeta,
  packHealth,
  talliesOf,
  toDay,
} from './files.ts';

/** Gives each name a number, starting at 1, in the order in which they come. */
class Places {
  readonly #places = new Map<string, number>();
  of(id: string | null | undefined): number {
    if (!id) return 0;
    const place = this.#places.get(id) ?? this.#places.size + 1;
    this.#places.set(id, place);
    return place;
  }
  get ids(): string[] {
    return [...this.#places.keys()];
  }
}

/**
 * The record of every page, in the order of the catalog. `catalog` is the folder of that catalog,
 * so that the browser never reads the rows of one build with the record of another.
 */
export function buildHealth(index: SiteIndex, catalog: string): Map<string, string | Uint8Array> {
  const problems = activeProblems(index);
  const total = problems.length;
  const checks = sourceChecks(index);
  const sources = new Places();
  const fields = new Places();
  const columns: HealthColumns = {
    updated: new Uint16Array(total),
    checked: new Uint16Array(total),
    added: new Uint16Array(total),
    source: new Uint16Array(total),
    field: new Uint8Array(total),
    type: new Uint8Array(total),
    flags: new Uint8Array(total),
  };
  problems.forEach((problem, row) => {
    const health = healthOfPage(index, problem);
    const [first] = index.fieldsByProblem.get(problem.id) ?? [];
    columns.updated[row] = toDay(health.updated);
    columns.checked[row] = toDay(checksOf(checks, health.sources)[0]?.at);
    columns.added[row] = toDay(problem.created_at);
    columns.source[row] = sources.of(health.source);
    columns.field[row] = fields.of(first?.field_id.split('/')[0]);
    columns.type[row] = PAGE_TYPES.findIndex(({ type }) => type === health.type);
    columns.flags[row] = flagsOf(health);
  });
  if (fields.ids.length > 255) throw new Error('No room for more than 255 fields');

  const meta: HealthMeta = {
    catalog,
    total,
    as_of: index.asOf,
    sources: sources.ids.map((id) => ({ id, name: must(index.sources, id).name })),
    fields: fields.ids.map((id) => ({ id, name: must(index.fields, id).name })),
  };
  const today: HealthDay = { date: index.asOf.slice(0, 10), tallies: talliesOf(columns) };
  return new Map<string, string | Uint8Array>([
    [HEALTH_META, JSON.stringify(meta)],
    [HEALTH_COLUMNS, gzipSync(packHealth(columns), { level: 9 })],
    [HEALTH_TODAY, JSON.stringify(today)],
  ]);
}
