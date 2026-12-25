import { normalizeAlias } from '@whatssettled/core/text';
import { wordsOf } from './files.ts';
import { isFoldable, SERIES, type SeriesSlug } from './series.ts';
import { EVERYTHING, type ExploreState, hrefOf } from './state.ts';
import { count, escapeHtml } from './view.ts';

/** Words that shape a question and say nothing of its subject. */
const ASKING = new Set(
  'do does did can could will would should shall may might must be been being was were am has have had having what why how when where who whom whose which there their they them we us our you your i my me he she his her not no yes if so than then too very really ever still just about into out up over because other cause causes caused causing make makes made get gets'.split(
    ' ',
  ),
);

export const tellingWords = (query: string) =>
  [...new Set(wordsOf(normalizeAlias(query)))].filter((word) => !ASKING.has(word));

/** Closest matches shown when nothing has every word. */
const MOST_NEAR = 10;
/** How much of a search, by the weight of its words, a closest match has to share. */
const NEAR_ENOUGH = 0.55;
/** Words of such a search offered on their own. */
const MOST_WORDS = 3;

/**
 * For a search that finds nothing: the problems that share its rarest words, best first.
 * A match has to share most of it, and two words at least, or it would only mislead.
 * `withWord` gives 2 for each problem with the word in its title, 1 with it elsewhere.
 */
export async function closest(
  query: string,
  problems: number,
  withWord: (word: string) => Promise<Uint8Array>,
) {
  const words = await Promise.all(
    tellingWords(query).map(async (word) => {
      const found = await withWord(word);
      const total = found.reduce((sum, place) => sum + (place > 0 ? 1 : 0), 0);
      return { word, found, total, weight: Math.log((problems + 1) / (total + 1)) };
    }),
  );
  const whole = words.reduce((sum, { weight }) => sum + weight, 0);
  const fewest = Math.min(2, words.length);
  const near: { row: number; score: number }[] = [];
  for (let row = 0; row < problems && whole > 0; row++) {
    let shared = 0;
    let weight = 0;
    let inTitle = 0;
    for (const word of words) {
      const place = word.found[row] ?? 0;
      if (place === 0) continue;
      shared++;
      weight += word.weight;
      if (place === 2) inTitle += word.weight;
    }
    if (shared >= fewest && weight / whole >= NEAR_ENOUGH) {
      near.push({ row, score: weight + inTitle });
    }
  }
  near.sort((a, b) => b.score - a.score || a.row - b.row);
  return {
    rows: Int32Array.from(near.slice(0, MOST_NEAR), ({ row }) => row),
    words: words
      .filter(({ total }) => total > 0)
      .toSorted((a, b) => a.total - b.total)
      .slice(0, MOST_WORDS)
      .map(({ word, total }) => ({ word, total })),
  };
}

/** How many of a kind a search shows before it folds the rest. */
export const SHOWN_OF_SERIES = 3;
/** Fewer than this are not worth folding. */
const FEWEST_FOLDED = 5;

export interface Folded {
  /** What is left to show, in the same order. */
  rows: number[];
  /** Behind which place of `rows` a kind was folded, and how many it has in all. */
  folds: { after: number; slug: SeriesSlug; total: number }[];
}

/** Leaves a few of each kind. A search that finds only one kind is about it, so it keeps all. */
export function foldSeries(found: ArrayLike<number>, seriesOf: ArrayLike<number>): Folded {
  const totals = new Map<number, number>();
  for (let i = 0; i < found.length; i++) {
    const kind = seriesOf[found[i] ?? 0] ?? 0;
    totals.set(kind, (totals.get(kind) ?? 0) + 1);
  }
  const isFolded = (kind: number) =>
    isFoldable(kind) &&
    totals.size > 1 &&
    (totals.get(kind) ?? 0) >= SHOWN_OF_SERIES + FEWEST_FOLDED;
  const seen = new Map<number, number>();
  const rows: number[] = [];
  const folds: Folded['folds'] = [];
  for (let i = 0; i < found.length; i++) {
    const row = found[i] ?? 0;
    const kind = seriesOf[row] ?? 0;
    if (!isFolded(kind)) {
      rows.push(row);
      continue;
    }
    const before = seen.get(kind) ?? 0;
    seen.set(kind, before + 1);
    if (before >= SHOWN_OF_SERIES) continue;
    rows.push(row);
    const series = SERIES[kind - 1];
    if (before + 1 === SHOWN_OF_SERIES && series) {
      folds.push({ after: rows.length - 1, slug: series.slug, total: totals.get(kind) ?? 0 });
    }
  }
  return { rows, folds };
}

/** Stands for the rest of a kind, and opens all of it. */
export function foldHtml(state: ExploreState, slug: SeriesSlug, total: number): string {
  const name = SERIES.find((s) => s.slug === slug)?.name ?? '';
  const href = escapeHtml(hrefOf({ ...state, kind: slug, page: 1 }));
  return `<li class="fold"><a href="${href}">See all ${count(total)} ${escapeHtml(name)}</a></li>`;
}

/** Words of a search that found nothing, each to be tried alone. */
export function wordsHtml(words: readonly { word: string; total: number }[]): string {
  return words
    .map(({ word, total }) => {
      const href = escapeHtml(hrefOf({ ...EVERYTHING, q: word }));
      return `<li><a href="${href}">${escapeHtml(word)} <span class="n">${count(total)}<span class="vh"> ${total === 1 ? 'problem' : 'problems'}</span></span></a></li>`;
    })
    .join('');
}
