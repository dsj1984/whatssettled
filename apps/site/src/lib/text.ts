import type { AbstractPiece } from '@whatssettled/core';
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

/** Wider than this many signs, a formula does not fit in a line on a phone. */
const MAX_INLINE_SIGNS = 28;

/** About how many signs a formula draws. */
function signsIn(source: string): number {
  return source
    .replace(
      /\\(?:text|math[a-z]+|operatorname|left|right|[bB]ig+|[td]?frac|sqrt)(?![A-Za-z])/g,
      '',
    )
    .replace(/\\[A-Za-z]+/g, 'x')
    .replace(/\\[,;! ]|[{}^_\s]/g, '').length;
}

/** The same markup for an exact statement, where a long formula gets a line of its own. */
export function exactToHtml(text: string): string {
  return text
    .split(/(\$[^$]+\$[.,;:?]?)/)
    .map((piece) => {
      const [, source = '', mark = ''] = /^\$([^$]+)\$(.?)$/.exec(piece) ?? [];
      if (signsIn(source) <= MAX_INLINE_SIGNS) return inlineToHtml(piece);
      return formulaLine(texToHtml(`${source}${mark}`, true));
    })
    .join('');
}

/** A formula on a line of its own, which scrolls when it is wider than the screen. */
function formulaLine(html: string, after = ''): string {
  return `<span class="formula" role="group" aria-label="Formula" tabindex="0">${html}${after && `<span>${escapeHtml(after)}</span>`}</span>`;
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

/** The same, or a piece of code between backticks. */
const TEX_OR_CODE = new RegExp(`${TEX.source.slice(0, -1)}|\`[^\`]+\`)`);

/** Some abstracts come with the signs of HTML. They are escaped again when they are shown. */
const decoded = (sign: string) => ({ '&lt;': '<', '&gt;': '>' })[sign] ?? '&';

/**
 * A question as mathematicians wrote it: paragraphs, with formulas inside a line and on
 * lines of their own. A formula that KaTeX can not read is shown as they typed it.
 */
export function statementToHtml(text: string): string {
  return paragraphsOf(text.replace(/&(?:lt|gt|amp);/g, decoded), TEX)
    .map((html) => `<p>${html}</p>`)
    .join('');
}

/** Stands for a dollar sign that is money. */
const DOLLAR = '\uE002';

/** What stands beside a statement in code. Its authors also mark names, code and lists. */
export function wordsToHtml(text: string): string {
  // Links and citations keep only what a reader sees. A price is no start of a formula.
  const plain = text
    .replace(/(?<!!)\[([^\]]+)\]\(https?:[^)\s]+\)/g, '$1')
    .replace(/\\cite\{([^{}]*)\}/g, '[$1]')
    .replace(/\\\$/g, DOLLAR);
  return paragraphsOf(plain, TEX_OR_CODE)
    .map((html) =>
      html
        .replaceAll(DOLLAR, '$')
        .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
        .replace(/(?<![\w/])_([^_<>]+)_(?![\w/])/g, '<i>$1</i>'),
    )
    .map((html) => {
      const [lead = '', ...items] = `\n${html}`.split(/\n\s*[-*] +/);
      const list = items.map((item) => `<li>${item.trim()}</li>`).join('');
      return `${lead.trim() && `<p>${lead.trim()}</p>`}${list && `<ul>${list}</ul>`}`;
    })
    .join('');
}

const [ASKS_FROM, ASKS_TO] = ['\uE000', '\uE001'];

/** An abstract as one paragraph, where the sentences that ask stand out. */
export function abstractToHtml(pieces: readonly AbstractPiece[]): string {
  const text = pieces
    .map(({ text, asks }) => (asks ? `${ASKS_FROM}${text}${ASKS_TO}` : text))
    .join(' ');
  return statementToHtml(text).replaceAll(ASKS_FROM, '<b>').replaceAll(ASKS_TO, '</b>');
}

function paragraphsOf(text: string, marks: RegExp): string[] {
  const formula = (piece: string) => {
    if (piece.startsWith('`')) return `<code>${escapeHtml(piece.slice(1, -1))}</code>`;
    const isInline = /^(?:\$[^$]|\\\()/.test(piece);
    const number = /\\tag\{([^}]*)\}/.exec(piece)?.[1];
    const source = withoutDelimiters(piece.replace(/\\tag\{[^}]*\}/, ''));
    try {
      const html = texToHtml(source, !isInline);
      if (isInline) return html;
      return formulaLine(html, number && `(${number})`);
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
  for (let found = marks.exec(rest); found; found = marks.exec(rest)) {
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
  return paragraphs.map((html) => html.trim()).filter((html) => html !== '');
}

const RAISED = characterMap('0123456789+-nkxyz', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿᵏˣʸᶻ');
const LOWERED = characterMap('0123456789+-', '₀₁₂₃₄₅₆₇₈₉₊₋');

function characterMap(from: string, to: string): ReadonlyMap<string, string> {
  const drawn = [...to];
  return new Map([...from].map((c, place) => [c, drawn[place] ?? c]));
}

/** TeX commands that one character can stand for. Any other command stays as it was typed. */
const SYMBOLS: Readonly<Record<string, string>> = {
  alpha: 'α',
  approx: '≈',
  beta: 'β',
  cdot: '·',
  cdots: '…',
  circ: '°',
  delta: 'δ',
  div: '÷',
  dots: '…',
  ell: 'ℓ',
  epsilon: 'ε',
  gamma: 'γ',
  Gamma: 'Γ',
  ge: '≥',
  geq: '≥',
  infty: '∞',
  lambda: 'λ',
  ldots: '…',
  le: '≤',
  leq: '≤',
  mu: 'μ',
  ne: '≠',
  neq: '≠',
  omega: 'ω',
  phi: 'φ',
  pi: 'π',
  pm: '±',
  sigma: 'σ',
  theta: 'θ',
  times: '×',
  to: '→',
  varepsilon: 'ε',
  zeta: 'ζ',
};
/** Commands whose name is what a reader should see, and the character before them. */
const NAMES = /(?<=([\w)]?))\\(log|ln|sin|cos|tan|exp|max|min|gcd)(?![A-Za-z])/g;

/** `12` as `¹²` or `₁₂`. Null if one of the characters has no such form. */
function shift(text: string, forms: ReadonlyMap<string, string>): string | null {
  const drawn = [...text].map((c) => forms.get(c));
  return drawn.includes(undefined) ? null : drawn.join('');
}

/** Brackets around a part that would read wrongly beside `/`, `√` or `^` without them. */
function grouped(part: string): string {
  const text = part.trim();
  return /^[\p{L}\p{N}.]*$/u.test(text) ? text : `(${text})`;
}

function mathToText(source: string): string {
  let text = source
    .replace(/\\(?:left|right)(?![A-Za-z])/g, '')
    .replace(/\\[,;! ]/g, ' ')
    .replace(NAMES, (_, before: string, name: string) => (before ? ` ${name}` : name))
    .replace(/\^(?:\\circ(?![A-Za-z])|\{\\circ\})/g, '°')
    .replace(/\\([A-Za-z]+)/g, (whole, name: string) => SYMBOLS[name] ?? whole)
    .replace(/\{\}/g, '')
    .replace(/(?<=\d)\\frac/g, ' \\frac')
    .replace(/\\frac\s*(\d)/g, '\\frac{$1}')
    .replace(/(\\frac\{[^{}]*\})\s*(\w)/g, '$1{$2}')
    .replace(/\\sqrt\s*(\w)/g, '\\sqrt{$1}');
  // From the inside out, so that a root in a fraction is done before the fraction.
  for (let before = ''; before !== text; ) {
    before = text;
    text = text
      .replace(/\\text\{([^{}]*)\}/g, '$1')
      .replace(
        /\\sqrt(?:\[(\d)\])?\{([^{}]*)\}/g,
        (_, degree: string | undefined, inside: string) =>
          `${shift(degree ?? '', RAISED)}√${grouped(inside)}`,
      )
      .replace(
        /\\frac\{([^{}]*)\}\{([^{}]*)\}/g,
        (_, top: string, bottom: string) => `${grouped(top)}/${grouped(bottom)}`,
      )
      .replace(
        /([\^_])(?:([A-Za-z0-9])|\{([^{}]*)\})/g,
        (_, mark: string, one: string | undefined, more: string | undefined) => {
          const part = one ?? more ?? '';
          return shift(part, mark === '^' ? RAISED : LOWERED) ?? `${mark}${grouped(part)}`;
        },
      );
  }
  return text.replace(/-/g, '−').replace(/ {2,}/g, ' ').trim();
}

/** The same text without markup, for search results and page descriptions. */
export function inlineToText(text: string): string {
  return text
    .replace(/\$([^$]+)\$/g, (_, source: string) => mathToText(source))
    .replace(/\*\*?([^*]+)\*\*?/g, '$1')
    .replace(/`/g, '');
}
