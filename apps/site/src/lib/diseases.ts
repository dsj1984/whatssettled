import type { Problem } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';

/** The source with one page for each common disease. */
const COMMON_DISEASES = 'medlineplus';
/** Names of rare diseases that join several signs, such as "ataxia-deafness syndrome". */
const RARE_DISEASES = 'orphanet';
/** Proteins are named after diseases that they may have nothing to do with. */
const PROTEINS = 'uniprot';
/** Other names that also stand for something else: a pressure ulcer is not a peptic ulcer. */
const VAGUE = new Set(['alpha-1', 'hernia', 'ulcer']);
/** The sciences whose pages can be about a disease of people. */
const HEALTH = new Set([
  'aging-and-longevity',
  'biochemistry-and-biophysics',
  'biology',
  'cancer',
  'dentistry',
  'genetic-conditions',
  'health-professions',
  'immunology-and-microbiology',
  'infectious-diseases',
  'medicine',
  'neuroscience',
  'nursing',
  'pharmacology',
  'psychology',
  'public-health',
]);
/** Shorter abbreviations, such as "MS", stand for too many things. */
const SHORTEST = 3;

export interface Disease {
  problem: Problem;
  /** As it reads inside a sentence. */
  name: string;
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isAbbreviation = (name: string) => name === name.toUpperCase();

function sourcesOf(index: SiteIndex, problem: Problem): string[] {
  return (index.statementsByProblem.get(problem.id) ?? []).flatMap(({ id }) =>
    (index.positionsByStatement.get(id) ?? []).map((position) => position.source_id),
  );
}

/** Finds the common diseases that a title names, the longest name first. */
function finder(names: ReadonlyMap<string, Disease>) {
  const sorted = [...names.keys()].sort((a, b) => b.length - a.length);
  // "HIV-1" is HIV, but "malaria-like" is not malaria.
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}-])(${sorted.map(escaped).join('|')})(?![\\p{L}\\p{N}]|-\\p{L})`,
    'giu',
  );
  return (title: string): Disease[] => {
    const found = [...title.matchAll(pattern)].flatMap(([shown]) => {
      // "AIDS" is a disease, and "hearing aids" are not.
      const disease = names.get(shown) ?? names.get(shown.toLowerCase());
      return disease ? [disease] : [];
    });
    return [...new Set(found)];
  };
}

/** For each page about life and health, the common diseases that its title names. */
export function diseasesNamed(
  index: SiteIndex,
  problems: readonly Problem[],
): Map<Problem, Disease[]> {
  const names = new Map<string, Disease>();
  const pages = new Set<Problem>();
  const others: Problem[] = [];
  for (const problem of problems) {
    const fields = index.fieldsByProblem.get(problem.id) ?? [];
    if (!fields.some(({ field_id }) => HEALTH.has(field_id.split('/')[0] ?? ''))) continue;
    const sources = sourcesOf(index, problem);
    if (!sources.includes(COMMON_DISEASES)) {
      const isJoined = sources.includes(RARE_DISEASES) && problem.title.includes('-');
      if (!isJoined && !sources.includes(PROTEINS)) others.push(problem);
      continue;
    }
    pages.add(problem);
    const name = /^Can (.+) be cured\?$/.exec(problem.title)?.[1] ?? problem.title;
    const disease = { problem, name };
    for (const { alias } of [{ alias: name }, ...(index.aliasesByProblem.get(problem.id) ?? [])]) {
      if (alias.length < SHORTEST || VAGUE.has(alias.toLowerCase())) continue;
      const key = isAbbreviation(alias) ? alias : alias.toLowerCase();
      if (!names.has(key)) names.set(key, disease);
    }
  }
  if (pages.size === 0) return new Map();
  const find = finder(names);
  return new Map(
    others.flatMap((problem) => {
      const found = find(problem.title);
      return found.length > 0 ? [[problem, found] as const] : [];
    }),
  );
}
