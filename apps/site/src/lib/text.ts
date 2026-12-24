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
  return texToHtml(source, false);
}

function texToHtml(source: string, displayMode: boolean): string {
  // MathML needs no stylesheet, fonts or script, and screen readers can read it.
  return katex
    .renderToString(source, {
      output: 'mathml',
      displayMode,
      throwOnError: true,
      strict: 'error',
      trust: false,
    })
    .replace(/^<span class="katex">|<\/span>$/g, '')
    .replace(
      /<mi mathvariant="(script|double-struck|fraktur|bold|bold-italic)">([A-Za-z])<\/mi>/g,
      (whole, style: string, letter: string) => {
        const drawn = styledLetter(style, letter);
        return drawn ? `<mi mathvariant="normal">${drawn}</mi>` : whole;
      },
    );
}

/** Where the capitals of each style begin in Unicode. The small letters follow them. */
const STYLES: Readonly<Record<string, number>> = {
  bold: 0x1d400,
  'bold-italic': 0x1d468,
  script: 0x1d49c,
  fraktur: 0x1d504,
  'double-struck': 0x1d538,
};
/** Letters that Unicode had before it had the rest of their style. */
const OLDER: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  script: {
    B: 'ℬ',
    E: 'ℰ',
    F: 'ℱ',
    H: 'ℋ',
    I: 'ℐ',
    L: 'ℒ',
    M: 'ℳ',
    R: 'ℛ',
    e: 'ℯ',
    g: 'ℊ',
    o: 'ℴ',
  },
  fraktur: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' },
  'double-struck': { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' },
};

/** Browsers ignore the style that MathML gives a letter, so ℝ would be drawn as R. */
function styledLetter(style: string, letter: string): string | null {
  const older = OLDER[style]?.[letter];
  if (older) return older;
  const start = STYLES[style];
  if (start === undefined) return null;
  const isSmall = letter >= 'a';
  const place = letter.charCodeAt(0) - (isSmall ? 97 - 26 : 65);
  return String.fromCodePoint(start + place);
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
    .split(/(\$\$[^$]+\$\$|\$[^$]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/)
    .map((piece, i) => {
      // Every second piece is a formula, because the pattern has one group.
      if (i % 2 === 1) {
        try {
          return math(withoutDelimiters(piece));
        } catch {
          return escapeHtml(piece);
        }
      }
      return escapeHtml(piece.replace(/---?/g, '–').replace(/(?<!\\)~/g, ' '));
    })
    .join('');
}

/** Takes off `$`, `$$`, `\(` or `\[` and what closes it. */
function withoutDelimiters(formula: string): string {
  return formula.replace(/^(?:\$\$?|\\[([])|(?:\$\$?|\\[)\]])$/g, '');
}

const TEX =
  /(\\begin\{(equation|align|gather|multline)(\*?)\}[\s\S]*?\\end\{\2\3\}|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$\$[^$]+\$\$|\$[^$]+\$)/;

/**
 * A question as mathematicians wrote it: paragraphs, with formulas inside a line and on
 * lines of their own. A formula that KaTeX can not read is shown as they typed it.
 */
export function statementToHtml(text: string): string {
  const formula = (piece: string) => {
    const isInline = /^(?:\$[^$]|\\\()/.test(piece);
    const number = /\\tag\{([^}]*)\}/.exec(piece)?.[1];
    const source = withoutDelimiters(piece.replace(/\\tag\{[^}]*\}/, ''));
    try {
      const html = texToHtml(source, !isInline);
      if (isInline) return html;
      return `<span class="formula" role="group" aria-label="Formula" tabindex="0">${html}${number ? `<span>(${escapeHtml(number)})</span>` : ''}</span>`;
    } catch {
      return `<code>${escapeHtml(piece)}</code>`;
    }
  };
  // A blank line ends a paragraph, but not inside a formula.
  const paragraphs: string[] = [''];
  const add = (html: string) => {
    paragraphs[paragraphs.length - 1] += html;
  };
  let rest = text.trim();
  for (let found = TEX.exec(rest); found; found = TEX.exec(rest)) {
    const [whole] = found;
    addText(rest.slice(0, found.index));
    add(formula(whole));
    rest = rest.slice(found.index + whole.length);
  }
  addText(rest);
  function addText(plain: string) {
    const [first = '', ...others] = plain.split(/\n\s*\n/);
    add(escapeHtml(first));
    paragraphs.push(...others.map(escapeHtml));
  }
  return paragraphs
    .filter((html) => html.trim() !== '')
    .map((html) => `<p>${html.trim()}</p>`)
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
