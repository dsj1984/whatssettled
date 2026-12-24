import katex from 'katex';

/** Text with links, built by code. Components escape it, so no HTML passes through. */
export type Rich = readonly RichPart[];
export type RichPart = string | { text: string; href?: string; strong?: boolean };

export function richToText(rich: Rich): string {
  return rich.map((part) => (typeof part === 'string' ? part : part.text)).join('');
}

const DAY = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const CLOCK = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

/** A paper often has only a year, and a day would be made up. */
export function formatDate(iso: string): string {
  if (/^\d{4}$/.test(iso)) return iso;
  return DAY.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${CLOCK.format(new Date(iso))} UTC`;
}

/** Never presents the day we looked as the day the source spoke. */
export function formatSaid(assertedAt: string | null, observedAt: string): string {
  return assertedAt ? formatDate(assertedAt) : `seen on ${formatDate(observedAt)}`;
}

export function joinList(items: readonly string[]): string {
  return new Intl.ListFormat('en-US', { type: 'conjunction' })
    .format(items)
    .replace(/, and /, ' and ');
}

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

export function countWord(n: number): string {
  return SMALL[n] ?? n.toLocaleString('en-US');
}

/** A full commit hash is too long to read, and its start is enough to find it. */
export function shortVersion(version: string): string {
  return /^[0-9a-f]{40}$/.test(version) ? version.slice(0, 7) : version;
}

/** Adds the name of a part to a title: "Title: Part", or "Title, variant: part". */
export function withPart(title: string, label: string | null): string {
  if (!label) return title;
  return label.startsWith('Variant: ')
    ? `${title}, variant: ${label.slice('Variant: '.length)}`
    : `${title}: ${label}`;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return n === 1 ? one : many;
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c);
}

function math(source: string): string {
  // MathML needs no stylesheet, fonts or script, and screen readers can read it.
  return katex
    .renderToString(source, { output: 'mathml', throwOnError: true, strict: 'error', trust: false })
    .replace(/^<span class="katex">|<\/span>$/g, '');
}

/**
 * The only markup allowed in explanations: `$math$`, `**bold**`, `*italic*` and
 * `` `code` ``. Everything else is escaped, because the text is drafted by a model.
 */
export function inlineToHtml(text: string): string {
  return text
    .split(/(\$[^$]+\$|`[^`]+`)/)
    .map((piece) => {
      if (/^\$[^$]+\$$/.test(piece)) return math(piece.slice(1, -1));
      if (/^`[^`]+`$/.test(piece)) return `<code>${escapeHtml(piece.slice(1, -1))}</code>`;
      return escapeHtml(piece)
        .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
        .replace(/\*([^*]+)\*/g, '<i>$1</i>');
    })
    .join('');
}

/**
 * A title or a sentence from a paper. Its authors wrote for TeX, so what our own
 * rules would refuse is shown as they typed it.
 */
export function paperTextToHtml(text: string): string {
  return text
    .split(/(\$[^$]+\$)/)
    .map((piece) => {
      if (/^\$[^$]+\$$/.test(piece)) {
        try {
          return math(piece.slice(1, -1));
        } catch {
          return escapeHtml(piece);
        }
      }
      return escapeHtml(piece.replace(/---?/g, '–').replace(/(?<!\\)~/g, ' '));
    })
    .join('');
}

const NORMAL = '0123456789nkxyz';
const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹ⁿᵏˣʸᶻ';

function mathToText(source: string): string {
  return source
    .replace(/\^(?:([0-9nkxyz])|\{([0-9nkxyz]+)\})/g, (_, one = '', more = '') =>
      [...`${one}${more}`].map((c) => RAISED[NORMAL.indexOf(c)]).join(''),
    )
    .replace(/-/g, '−');
}

/** The same text without markup, for search results and page descriptions. */
export function inlineToText(text: string): string {
  return text
    .replace(/\$([^$]+)\$/g, (_, source: string) => mathToText(source))
    .replace(/\*\*?([^*]+)\*\*?/g, '$1')
    .replace(/`/g, '');
}
