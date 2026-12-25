import type { Evidence, Statement } from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { currentPositions } from './disagreements.ts';
import { evidenceNotice, repeatOf } from './finding.ts';

// How strong the evidence is, for the line under a status in a list. Only what a source says on
// a scale of its own, or a plain count of repeat studies. We never rate anything ourselves.

/** The levels of a source, the weakest first. */
const GENE_LEVELS = ['limited', 'supportive', 'moderate', 'strong', 'definitive'];
const CONFIDENCE_LEVELS = ['very low', 'low', 'medium', 'high', 'very high'];

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** "Medium to very high", or null when nothing is on the scale. */
function range(levels: readonly string[], found: readonly string[]): string | null {
  const places = found.map((level) => levels.indexOf(level)).filter((place) => place >= 0);
  if (places.length === 0) return null;
  const [low, high] = [levels[Math.min(...places)] ?? '', levels[Math.max(...places)] ?? ''];
  return capital(low === high ? low : `${low} to ${high}`);
}

/** "very likely, high confidence" is high confidence. How likely it is, is another question. */
function confidence(words: readonly string[]): string | null {
  const found = words
    .filter((word) => word.toLowerCase().includes('confidence'))
    .flatMap((word) => word.toLowerCase().match(/\b(very )?(low|medium|high)\b/g) ?? []);
  const level = range(CONFIDENCE_LEVELS, found);
  return level && `${level} confidence`;
}

function genes(words: readonly string[]): string | null {
  const level = range(
    GENE_LEVELS,
    words.map((word) => word.toLowerCase()),
  );
  return level && `${level} evidence`;
}

/** "**** Existence is certain, and properties are …" says it in its first words. */
const particles = ([word = '']: readonly string[]) => /^\*+ ([^,.]+)/.exec(word)?.[1] ?? null;
const proteins = ([word = '']: readonly string[]) =>
  /^(Evidence|Inferred) /.test(word) ? word : null;

/** The sources that grade what they list, and how to read their words. */
const SCALES: Readonly<Record<string, (words: readonly string[]) => string | null>> = {
  'ipcc-embers': confidence,
  nca5: confidence,
  gencc: genes,
  'particle-data-group': particles,
  uniprot: proteins,
};

/** "1 found it, 2 did not". One study is little, so a list has to say that it was only one. */
function repeats(evidence: readonly Evidence[], isComputed: boolean): string | null {
  const counted = evidence.flatMap((row) => {
    const study = repeatOf(row);
    const isTakenBack = evidenceNotice(row)?.value === 'retracted';
    return study?.result && !study.shares_authors && !isTakenBack ? [study] : [];
  });
  // New data is the harder test, so a run of the same data or code counts only without one.
  const fresh = counted.filter(({ repeat }) => repeat === 'replicated');
  const studies = fresh.length > 0 ? fresh : counted;
  if (studies.length === 0) return null;
  const total = (wanted: string) => studies.filter(({ result }) => result === wanted).length;
  const parts = [
    [total('passed'), 'found it'],
    [total('partial'), 'in part'],
    [total('failed'), 'did not'],
  ] as const;
  const named = parts.filter(([n]) => n > 0);
  if (named.length > 1) return named.map(([n, words]) => `${n} ${words}`).join(', ');
  const [one, more] =
    fresh.length === 0
      ? ['re-run', 're-runs']
      : isComputed
        ? ['independent attempt', 'independent attempts']
        : ['repeat study', 'repeat studies'];
  return `${studies.length} ${studies.length === 1 ? one : more}`;
}

/** Null when no source grades it and nobody outside repeated it. */
export function strengthNote(index: SiteIndex, statement: Statement): string | null {
  const bySource = Map.groupBy(currentPositions(index, statement.id), (p) => p.source_id);
  for (const [source, read] of Object.entries(SCALES)) {
    const words = bySource.get(source)?.map((position) => position.original_word);
    const note = words && read(words);
    if (note) return note;
  }
  const claims = index.claimLinksByStatement.get(statement.id) ?? [];
  const [field] = index.fieldsByProblem.get(statement.problem_id) ?? [];
  return repeats(
    claims.flatMap(({ claim_id }) => index.evidenceByClaim.get(claim_id) ?? []),
    field !== undefined && must(index.fields, field.field_id).tier === 'computational',
  );
}
