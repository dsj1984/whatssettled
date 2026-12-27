import { normalizeAlias } from '@whatssettled/core/text';
import { isSkipped, ONE_OF_MANY, wordsOf } from './files.ts';
import { type Term, termsOf } from './language.ts';
import { isFoldable, SERIES, type SeriesSlug } from './series.ts';
import { EVERYTHING, type ExploreState, hrefOf } from './state.ts';
import { count, escapeHtml } from './view.ts';

/** Where a page has a word, by the place of its list in a word file. The title says most. */
export const PLACES = [1, 0.6, 0.3] as const;
/** A word of a title counts for more when the title has few others: "Homeopathy". */
const WHOLE_TITLE = 0.35;
/** The order "Suggested" puts well-known problems first, so it decides between equal matches. */
const WELL_KNOWN = 0.25;
/** What an entry of a large collection loses: it is seldom meant, unless nothing else fits. */
const SELDOM_MEANT = 0.15;
const VAGUE_WEIGHT = 0.3;

interface Scored {
  row: number;
  score: number;
}
const byScore = (a: Scored, b: Scored) => b.score - a.score || a.row - b.row;

/** Words of a search that count. Each takes memory in the Worker, which has 128 MB. */
const MOST_TERMS = 12;

/** With fewer matches than this, the closest others are shown too. */
const FEW = 10;
/** Closest matches shown. */
const MOST_NEAR = 10;
/** How much of a search, by the weight of its words, a closest match has to share. */
const NEAR_ENOUGH = 0.55;
/** The same, for a match with its whole title in the search. */
const TITLE_ENOUGH = 0.3;
/** Words of such a search offered on their own. */
const MOST_WORDS = 3;

export interface Ranked {
  /** Best first. */
  rows: Int32Array;
  /** Nothing has every word, so `rows` holds what shares the most telling ones. */
  isNear: boolean;
  /** The words of such a search that something does have. */
  words: { word: string; total: number }[];
}

interface Reader {
  total: number;
  /** How well each problem matches a word, from 0 to 1. The last word may still be typed. */
  withWord: (word: string, isTyping: boolean) => Promise<Float32Array>;
  /** The bytes of `TITLES`. */
  titles: () => Promise<Uint8Array>;
}

/** The best way that each problem has to say a term. A way needs all of its words. */
async function withTerm({ ways }: Term, reader: Reader, isLast: boolean): Promise<Float32Array> {
  const best = new Float32Array(reader.total);
  const found = await Promise.all(
    ways.map(async ({ words, weight }, way) => {
      const each = await Promise.all(
        words.map((word, i) =>
          reader.withWord(word, isLast && way === 0 && i === words.length - 1),
        ),
      );
      return { each, weight };
    }),
  );
  for (const { each, weight } of found) {
    for (let row = 0; row < reader.total; row++) {
      let worst = 1;
      for (const matches of each) worst = Math.min(worst, matches[row] ?? 0);
      best[row] = Math.max(best[row] ?? 0, worst * weight);
    }
  }
  return best;
}

/**
 * Every problem that has all telling words of a search, or says the same in others. When there is
 * none, those that share the rarest words. A closest match has to share most of the search, and
 * two words at least or its whole title, or it would only mislead.
 */
export async function rank(query: string, reader: Reader): Promise<Ranked> {
  const typed = normalizeAlias(query).split(' ').filter(Boolean);
  let terms = termsOf(typed, isSkipped);
  // "What is it" is a search of nothing but such words.
  if (terms.length === 0) terms = termsOf(wordsOf(typed.join(' ')), () => false);
  terms = terms.slice(0, MOST_TERMS);
  const [titles, ...matched] = await Promise.all([
    reader.titles(),
    ...terms.map(async (term, i) => {
      const isLast = i === terms.length - 1 && term.text === typed.at(-1);
      const found = await withTerm(term, reader, isLast);
      const total = found.reduce((sum, value) => sum + (value > 0 ? 1 : 0), 0);
      const weight = Math.log(1 + reader.total / (total + 1)) * (term.isVague ? VAGUE_WEIGHT : 1);
      return { ...term, found, total, weight };
    }),
  ]);
  const whole = matched.reduce((sum, { weight }) => sum + weight, 0);
  const fewest = Math.min(2, matched.length);
  const scale = Math.log(reader.total + 1);
  const full: Scored[] = [];
  const near: Scored[] = [];
  for (let row = 0; row < reader.total && whole > 0; row++) {
    let isFull = true;
    let shared = 0;
    let weight = 0;
    let score = 0;
    let inTitle = 0;
    for (const term of matched) {
      const value = term.found[row] ?? 0;
      if (value === 0) {
        if (!term.isVague) isFull = false;
        continue;
      }
      shared++;
      weight += term.weight;
      score += term.weight * value;
      if (value > PLACES[1]) inTitle += term.ways[0]?.words.length ?? 1;
    }
    if (shared === 0) continue;
    const title = titles[row] ?? 0;
    const share = Math.min(1, inTitle / Math.max(1, title & (ONE_OF_MANY - 1)));
    // A title that is all in the search, such as "Turbulence", is what most of it is about.
    const isShared = shared >= fewest || share === 1;
    if (!isFull && !(isShared && weight / whole >= (share === 1 ? TITLE_ENOUGH : NEAR_ENOUGH)))
      continue;
    const known = 1 - Math.log(row + 1) / scale;
    (isFull ? full : near).push({
      row,
      score:
        score / whole +
        WHOLE_TITLE * share +
        WELL_KNOWN * known -
        ((title & ONE_OF_MANY) > 0 ? SELDOM_MEANT : 0),
    });
  }
  // A few pages with every word can all miss the point, so the closest others stand among them.
  const found = full.length >= FEW ? full : full.concat(near.sort(byScore).slice(0, MOST_NEAR));
  found.sort(byScore);
  const isNear = full.length === 0;
  return {
    rows: Int32Array.from(found, ({ row }) => row),
    isNear,
    words: isNear
      ? matched
          .filter(({ total }) => total > 0)
          .toSorted((a, b) => a.total - b.total)
          .slice(0, MOST_WORDS)
          .map(({ text, total }) => ({ word: text, total }))
      : [],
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
