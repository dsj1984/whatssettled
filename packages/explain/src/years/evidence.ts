import type { YearReply } from './schema.ts';
import type { Evidence, YearGuess } from './state.ts';

export interface ReadText {
  readonly url: string;
  readonly text: string;
}

/** Models copy quotes, dashes, spaces and footnote marks in their own way. */
function flat(text: string): string {
  return text
    .replace(/\[\w{1,3}\]/g, '')
    .replace(/[‘’ʼ′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[‐‑–—−]/g, '-')
    .replace(/[*_]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ (?=[.,;:)])/g, '')
    .toLowerCase()
    .trim();
}

export function stands(quote: string, text: string): boolean {
  // Pieces around an ellipsis must each stand in the text.
  const pieces = flat(quote)
    .split(/\.\.\.|…/)
    .map((piece) => piece.trim())
    .filter(Boolean);
  const all = flat(text);
  return pieces.length > 0 && pieces.every((piece) => all.includes(piece));
}

function hostOf(url: string): string {
  return URL.parse(url)?.hostname.replace(/^www\./, '') ?? url;
}

/** What a year rests on, by the passages that code found. */
export function evidenceOf(
  { best, basis }: Pick<YearReply, 'best' | 'basis'>,
  quotes: YearGuess['quotes'],
): Evidence {
  const confirmed = quotes.filter((each) => each.confirmed);
  if (confirmed.length === 0) return 'memory';
  if (basis === 'memory' || basis === 'hint') return 'hint';
  const naming = confirmed.filter(({ quote }) => quote.includes(String(Math.abs(best ?? 0))));
  if (naming.length === 0) return 'hint';
  if (basis === 'paper_date') return 'paper_date';
  // Our own note was written from the other texts, so it is no second source.
  const hosts = new Set(naming.map(({ url }) => hostOf(url)).filter((host) => host !== ''));
  return hosts.size > 1 ? 'two_sources' : 'stated';
}
