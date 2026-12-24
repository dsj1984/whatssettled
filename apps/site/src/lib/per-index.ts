import type { SiteIndex } from './dataset.ts';

/**
 * Computes something about the whole dataset once. Thousands of pages ask for
 * the same lists, so without this the build slows down with the square of the data.
 */
export function perIndex<T>(compute: (index: SiteIndex) => T): (index: SiteIndex) => T {
  const known = new WeakMap<SiteIndex, { value: T }>();
  return (index) => {
    let kept = known.get(index);
    if (!kept) {
      kept = { value: compute(index) };
      known.set(index, kept);
    }
    return kept.value;
  };
}
