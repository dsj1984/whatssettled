// Whether a passage stands in a text.

/**
 * Letters and digits only. Models copy quotes, dashes and footnotes in their own way, and a PDF
 * breaks words at the ends of its lines.
 */
function flat(text: string): string {
  return text
    .replace(/\[\w{1,3}\]/g, '')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();
}

/** Whether the words of a quote stand in a text. */
export function stands(quote: string, text: string): boolean {
  // Pieces around an ellipsis must each stand in the text.
  const pieces = quote
    .split(/\.\.\.|…/)
    .map(flat)
    .filter(Boolean);
  const all = flat(text);
  return pieces.length > 0 && pieces.every((piece) => all.includes(piece));
}
