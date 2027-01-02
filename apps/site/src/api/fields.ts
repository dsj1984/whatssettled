import { type Problem, SITE_ORIGIN } from '@whatssettled/core';
import { AREAS, areaOf } from '../lib/areas.ts';
import { must, type SiteIndex } from '../lib/dataset.ts';
import { AREA_DESCRIPTIONS, descriptionOf } from '../lib/field-descriptions.ts';
import { activeProblems, familyGroups, fieldGroups } from '../lib/lists.ts';
import { perIndex } from '../lib/per-index.ts';
import { isSettledProblem } from '../lib/settled-share.ts';
import { problemsBySource } from '../lib/source-health.ts';
import type { DomainItem, FieldItem } from './contract.ts';

// What there is to ask for, and how much we hold on it. All of it comes from the data and from
// the tables behind the pages, so a new field needs nothing here but a description.

/** Exactly what the filter "Open" shows. */
const openProblems = perIndex(
  (index) => new Set(familyGroups(index).find(({ filter }) => filter.group === 'open')?.problems),
);

function countsOf(index: SiteIndex, problems: readonly Problem[]) {
  const isOpen = openProblems(index);
  return {
    problems: problems.length,
    open: problems.filter((problem) => isOpen.has(problem)).length,
    settled: problems.filter((problem) => isSettledProblem(index, problem)).length,
  };
}

/** The sources of each problem, without those that `/sources` leaves out. */
const sourcesByProblem = perIndex((index) => {
  const sources = new Map<string, string[]>();
  for (const [source, problems] of problemsBySource(index)) {
    if (must(index.sources, source).state === 'hidden') continue;
    for (const id of problems) {
      const known = sources.get(id);
      if (known) known.push(source);
      else sources.set(id, [source]);
    }
  }
  return sources;
});

function sourcesOf(index: SiteIndex, problems: readonly Problem[]): FieldItem['sources'] {
  const counts = new Map<string, number>();
  for (const { id } of problems) {
    for (const source of sourcesByProblem(index).get(id) ?? [])
      counts.set(source, (counts.get(source) ?? 0) + 1);
  }
  return [...counts]
    .map(([id, count]) => ({ id, problems: count }))
    .toSorted((a, b) => b.problems - a.problems || a.id.localeCompare(b.id));
}

export function domainItems(index: SiteIndex): DomainItem[] {
  const problems = activeProblems(index);
  return AREAS.map(({ slug, name }) => ({
    id: slug,
    name,
    description: AREA_DESCRIPTIONS[slug],
    url: `${SITE_ORIGIN}/browse?ring=all.${slug}`,
    ...countsOf(
      index,
      problems.filter(({ id }) =>
        index.fieldsByProblem.get(id)?.some(({ field_id }) => areaOf(field_id)?.slug === slug),
      ),
    ),
  }));
}

/** In the order of the domains, and there the largest first. Subjects come after their field. */
export function fieldItems(index: SiteIndex): FieldItem[] {
  const items = fieldGroups(index).map(({ path, name, filter, problems }): FieldItem => {
    const id = filter.field ?? '';
    return {
      id,
      name,
      description: descriptionOf(id),
      domain: areaOf(id)?.slug ?? null,
      parent: must(index.fields, id).parent_id,
      url: `${SITE_ORIGIN}/browse/${path}`,
      ...countsOf(index, problems),
      sources: sourcesOf(index, problems),
    };
  });
  const below = Map.groupBy(items, ({ parent }) => parent);
  return [...AREAS.map(({ slug }) => slug), null].flatMap((slug) =>
    (below.get(null) ?? [])
      .filter(({ domain }) => domain === slug)
      .flatMap((field) => [field, ...(below.get(field.id) ?? [])]),
  );
}
