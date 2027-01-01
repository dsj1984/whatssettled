import type { History } from './settled-share.ts';

// The charts on Progress. The build draws the small ones with this, and the browser the large one.

export const WIDTH = 260;
export const HEIGHT = 100;

/** The settled share, in percent, at a moment such as 2013.5, counted in years since the first. */
export function shareAt({ undated, years }: History, since: number): number {
  const at = Math.min(years.length - 1, Math.max(0, Math.floor(since)));
  const from = years[at] ?? 0;
  return undated + from + ((years[at + 1] ?? from) - from) * (since - at);
}

export const shareToday = (history: History) => shareAt(history, history.years.length - 1);

/** In whole numbers, as everywhere on the site. */
export const inPercent = (share: number) => {
  if (share === 0) return '0%';
  return share < 0.5 ? '<1%' : `${Math.min(99, Math.max(1, Math.round(share)))}%`;
};

/** The top of a scale that charts share, so that a reader can compare them. */
export function topOf(histories: readonly History[]): number {
  const most = Math.max(0, ...histories.map(shareToday));
  return [25, 50, 75].find((top) => most <= top) ?? 100;
}

/** Into how many equal steps the scale is cut. */
export const STEPS = 5;

/** A line of the scale, counted from zero. */
export const scaleText = (top: number, step: number) => `${Math.round((top * step) / STEPS)}%`;

export interface Growth {
  /** Everything settled. */
  line: string;
  /** What was settled in a known year. */
  dated: string;
  /** The top of what was settled in a year that nobody gives. */
  floor: number;
}

export function growthOf(history: History, top: number): Growth {
  const last = history.years.length - 1;
  const y = (share: number) => Number((HEIGHT - (share / top) * HEIGHT).toFixed(1));
  const points = history.years.map(
    (_, i) => `${((i / last) * WIDTH).toFixed(1)} ${y(shareAt(history, i))}`,
  );
  const line = `M${points.join('L')}`;
  const floor = y(history.undated);
  return { line, dated: `${line}V${floor}H0Z`, floor };
}

/** The same from a later year on. */
export const since = ({ undated, years }: History, skip: number): History => ({
  undated,
  years: years.slice(skip),
});

/** The years that stand below a chart. "Today" stands at its end, so none comes close to that. */
export function marksOf(from: number, last: number): number[] {
  const step = last - from > 12 ? 5 : 2;
  const years = Array.from({ length: Math.ceil((last - from) / step) }, (_, i) => from + i * step);
  return years.filter((year) => (last - year) / (last - from) > 0.09);
}
