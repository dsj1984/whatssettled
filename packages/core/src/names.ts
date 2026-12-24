import { compareText } from './json.ts';

export function listNames(names: readonly string[]): string {
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(names);
}

/** One sentence for each word that a source which is behind still says. */
export function dissentSentence(dissent: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const value of dissent) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts]
    .sort(([a], [b]) => compareText(a, b))
    .map(([value, count]) => {
      const says = count === 1 ? '1 source still says' : `${count} sources still say`;
      return ` ${says} ${value === 'claimed' ? 'open, with a proof claimed' : value}.`;
    })
    .join('');
}
