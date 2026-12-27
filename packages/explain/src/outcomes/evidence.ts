import type { Pack } from '../pack.ts';
import type { OutcomeDraft } from './schema.ts';

/** How much of a text the checker sees at its start, and on each side of a quote. */
const OPENING_CHARS = 2_500;
const AROUND_CHARS = 900;

/** Models copy curly quotes, dashes and spaces in their own way. The length stays the same. */
function flat(text: string): string {
  return text
    .replace(/[‘’ʼ′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[‐‑–—−]/g, '-')
    .replace(/\s/g, ' ');
}

function find(text: string, quote: string): number {
  const wanted = flat(quote).trim().replace(/ +/g, ' ');
  return wanted === '' ? -1 : flat(text).indexOf(wanted);
}

/** Each quote must stand word for word in the entry it names. */
export function quoteProblems(pack: Pack, { quotes }: OutcomeDraft): string[] {
  if (quotes.length === 0) return ['quotes is empty.'];
  return quotes.flatMap(({ entry, quote }) => {
    const text = pack.entries.find(({ id }) => id === entry)?.text;
    return text !== undefined && find(text, quote) !== -1
      ? []
      : [`This quote does not stand in "${entry}" word for word: "${quote}"`];
  });
}

/** What the checker reads: the opening of every cited text, and the text around each quote. */
export function evidenceFor(pack: Pack, { answer, quotes }: OutcomeDraft): string {
  const wanted = new Set([
    ...answer.flatMap(({ cites }) => cites),
    ...quotes.map(({ entry }) => entry),
  ]);
  return pack.entries
    .filter(({ id }) => wanted.has(id))
    .map(({ id, title, text }) => {
      const spans = [
        [0, OPENING_CHARS] as const,
        ...quotes
          .filter(({ entry }) => entry === id)
          .map(({ quote }) => {
            const at = find(text, quote);
            return [at - AROUND_CHARS, at + quote.length + AROUND_CHARS] as const;
          }),
      ];
      return `<entry id="${id}" title=${JSON.stringify(title)}>\n${cut(text, spans)}\n</entry>`;
    })
    .join('\n\n');
}

function cut(text: string, spans: readonly (readonly [number, number])[]): string {
  const merged: [number, number][] = [];
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else merged.push([Math.max(0, from), to]);
  }
  const pieces = merged.map(([from, to]) => text.slice(from, to)).join('\n[…]\n');
  return (merged.at(-1)?.[1] ?? 0) < text.length ? `${pieces}\n[…]` : pieces;
}
