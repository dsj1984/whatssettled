import type { Source } from '@whatssettled/core';
import type { AreaSlug } from './area-names.ts';
import { AREAS, areaOf } from './areas.ts';
import type { SiteIndex } from './dataset.ts';
import { familyGroups, fieldGroups } from './lists.ts';
import { perIndex } from './per-index.ts';
import { isSettledProblem } from './settled-share.ts';
import { problemsBySource } from './source-health.ts';

/** Fewer than this say little about a subject, so one stray problem does not count as covered. */
export const LEAST_OF_EACH = 5;
/** Sites that hold the work of many others, so that their address does not say whose it is. */
const SHARED_HOSTS: ReadonlySet<string> = new Set(['arxiv.org', 'doi.org', 'europepmc.org']);

/** Who stands behind a source. Two lists of one publisher are not independent of each other. */
export function publisherOf(sources: ReadonlyMap<string, Source>, id: string): string {
  const source = sources.get(id);
  if (!source) return id;
  if (source.upstream_id) return publisherOf(sources, source.upstream_id);
  const { hostname, pathname } = new URL(source.home_url);
  if (SHARED_HOSTS.has(hostname)) return id;
  if (hostname === 'github.com') return pathname.split('/')[1] ?? id;
  return hostname.replace(/^www\./, '').replace(/\.github\.io$/, '');
}

/** What we hold on one subject: a part of a field, or a field without parts. */
export interface SubjectCoverage {
  field: string;
  /** Exactly what the filter "Open" shows. Claims that wait for a check, and disputes, are not in it. */
  open: number;
  settled: number;
  /** Independent publishers with enough problems here, by how many they have. */
  publishers: ReadonlyMap<string, number>;
}

export const subjectCoverage = perIndex((index): SubjectCoverage[] => {
  const publishers = new Map<string, Set<string>>();
  for (const [source, problems] of problemsBySource(index)) {
    const publisher = publisherOf(index.sources, source);
    for (const id of problems) publishers.set(id, (publishers.get(id) ?? new Set()).add(publisher));
  }
  const isOpen = new Set(
    familyGroups(index).find(({ filter }) => filter.group === 'open')?.problems,
  );
  const groups = fieldGroups(index);
  const withParts = new Set(
    groups.map(({ filter }) => index.fields.get(filter.field ?? '')?.parent_id),
  );
  // Some parts are in two fields with the very same problems, such as probability.
  const seen = new Set<string>();
  const isNew = (problems: readonly { id: string }[]) => {
    const all = problems.map(({ id }) => id).join();
    return !seen.has(all) && seen.add(all);
  };
  return groups
    .filter(({ filter, problems }) => !withParts.has(filter.field ?? '') && isNew(problems))
    .map(({ filter, problems }) => {
      const counts = new Map<string, number>();
      for (const publisher of problems.flatMap(({ id }) => [...(publishers.get(id) ?? [])]))
        counts.set(publisher, (counts.get(publisher) ?? 0) + 1);
      return {
        field: filter.field ?? '',
        open: problems.filter((problem) => isOpen.has(problem)).length,
        settled: problems.filter((problem) => isSettledProblem(index, problem)).length,
        publishers: new Map([...counts].filter(([, count]) => count >= LEAST_OF_EACH)),
      };
    });
});

export interface Coverage {
  subjects: number;
  open: number;
  settled: number;
  sources: number;
  /** Subjects with all three. */
  all: number;
}

function coverageOf(subjects: readonly SubjectCoverage[]): Coverage {
  const hasOpen = (each: SubjectCoverage) => each.open >= LEAST_OF_EACH;
  const hasSettled = (each: SubjectCoverage) => each.settled >= LEAST_OF_EACH;
  const hasSources = (each: SubjectCoverage) => each.publishers.size > 1;
  return {
    subjects: subjects.length,
    open: subjects.filter(hasOpen).length,
    settled: subjects.filter(hasSettled).length,
    sources: subjects.filter(hasSources).length,
    all: subjects.filter((each) => hasOpen(each) && hasSettled(each) && hasSources(each)).length,
  };
}

/** How many subjects we cover well, on the whole site and in each area. */
export function coverage(index: SiteIndex): {
  whole: Coverage;
  areas: (Coverage & { slug: AreaSlug; name: string })[];
} {
  const subjects = subjectCoverage(index);
  return {
    whole: coverageOf(subjects),
    areas: AREAS.map(({ slug, name }) => ({
      slug,
      name,
      ...coverageOf(subjects.filter(({ field }) => areaOf(field)?.slug === slug)),
    })).filter((area) => area.subjects > 0),
  };
}
