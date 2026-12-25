import { drawMark, INK, LIGHT, PAPER } from '../brand/mark.ts';
import { escapeHtml } from '../explore/view.ts';

/** What the badge is called wherever it stands, for people who cannot see it. */
const NAME = 'What’s Settled';
const HEIGHT = 28;
const MARK = 18;
const LEFT = 32;
const GAP = 10;

/** The width of a text at this size, about. `textLength` makes it fit exactly. */
function widthOf(text: string): number {
  const widths = Array.from(text, (letter) => {
    if (/[ filjtr.,:;’'!|]/.test(letter)) return 4.1;
    return /[A-Zmw]/.test(letter) ? 9.4 : 7.3;
  });
  return Math.round(widths.reduce((sum, width) => sum + width, 0));
}

/**
 * The status of a problem as a small picture for other sites. It is drawn on each request, so it
 * stays right after the status changes. No color says what the status is, as on our own pages.
 */
export function badgeSvg(status: string): string {
  const name = widthOf(NAME);
  const words = widthOf(status);
  const split = LEFT + name + GAP;
  const width = split + GAP + words + GAP + 4;
  const label = escapeHtml(`${NAME}: ${status}`);
  const text = (x: number, length: number, words_: string, weight: number) =>
    `<text x="${x}" y="18.5" textLength="${length}" lengthAdjust="spacingAndGlyphs" font-weight="${weight}">${escapeHtml(words_)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${label}"><title>${label}</title><rect x=".5" y=".5" width="${width - 1}" height="${HEIGHT - 1}" rx="13.5" fill="${PAPER}" stroke="#8a909c"/><g transform="translate(8 5) scale(${MARK / 32})">${drawMark(LIGHT, 'm')}</g><path stroke="#c9cdd6" d="M${split} 6v16"/><g font-family="system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif" font-size="12.5" fill="${INK}">${text(LEFT, name, NAME, 700)}${text(split + GAP, words, status, 400)}</g></svg>`;
}
