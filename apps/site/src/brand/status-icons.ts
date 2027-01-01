import { escapeHtml } from '../explore/view.ts';
import { STATUS_GROUPS, WITH_GROUPS } from '../lib/status-groups.ts';
import { kindOf, type StatusMark } from '../lib/status-kinds.ts';

// One family with the logo: a glyph on a disc. The glyph says what was done,
// and the disc says who stands behind it. Shape carries both, never color.
// Only the build loads this file. See iconSvg in explore/view.ts for the browser.

/** Drawn as lines on a square of 24, inside a disc that leaves 6 free on each side. */
const GLYPHS = {
  again:
    '<path d="M6.7 10.8a5.5 5.5 0 0 1 9.9-2.1M16.9 5.9v3h-3M17.3 13.2a5.5 5.5 0 0 1-9.9 2.1M7.1 18.1v-3h3"/>',
  alert: '<path d="M12 6.3v7M12 17.4v.1" stroke-width="2.2"/>',
  ask: '<path d="M8.9 9.3a3.1 3.1 0 1 1 4.5 2.7c-1 .6-1.4 1.1-1.4 2M12 17.4v.1" stroke-width="1.9"/>',
  atom: '<circle cx="12" cy="12" r="1.1"/><ellipse cx="12" cy="12" rx="7.2" ry="2.9" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="7.2" ry="2.9" transform="rotate(-45 12 12)"/>',
  book: '<path d="M12 8.3c-1.6-1.2-3.6-1.6-6.3-1.6v9.5c2.7 0 4.7.4 6.3 1.6 1.6-1.2 3.6-1.6 6.3-1.6V6.7c-2.7 0-4.7.4-6.3 1.6zM12 8.3v9.5"/>',
  bookmark: '<path d="M8 8a1.7 1.7 0 0 1 1.7-1.7h4.6A1.7 1.7 0 0 1 16 8v9.7L12 15l-4 2.7z"/>',
  calendarDiffers:
    '<rect x="6.2" y="7.3" width="11.6" height="10.7" rx="2"/><path d="M9.2 5.7v2.6M14.8 5.7v2.6M10.2 11l3.6 3.6M13.8 11l-3.6 3.6"/>',
  calendarSame:
    '<rect x="6.2" y="7.3" width="11.6" height="10.7" rx="2"/><path d="M9.2 5.7v2.6M14.8 5.7v2.6M9.7 13l1.7 1.7 3-3.4"/>',
  bottle:
    '<path d="M9 6.2h6M9.8 6.2v2.4M14.2 6.2v2.4M8.2 10.4A1.8 1.8 0 0 1 10 8.6h4a1.8 1.8 0 0 1 1.8 1.8v5.8a1.6 1.6 0 0 1-1.6 1.6H9.8a1.6 1.6 0 0 1-1.6-1.6z"/>',
  care: '<path d="M10.2 6.8h3.6v3.4h3.4v3.6h-3.4v3.4h-3.6v-3.4H6.8v-3.6h3.4z"/>',
  check: '<path d="M7.2 12.5l3.3 3.3 6.3-7.3" stroke-width="1.9"/>',
  claim:
    '<path d="M8.3 6.8h7.4a2.3 2.3 0 0 1 2.3 2.3v3.6a2.3 2.3 0 0 1-2.3 2.3h-3l-3 2.7V15H8.3A2.3 2.3 0 0 1 6 12.7V9.1a2.3 2.3 0 0 1 2.3-2.3z"/>',
  clash: '<path d="M5.5 12h4.7M7.9 9.3l2.7 2.7-2.7 2.7M18.5 12h-4.7M16.1 9.3L13.4 12l2.7 2.7"/>',
  cross: '<path d="M8 8l8 8M16 8l-8 8" stroke-width="1.9"/>',
  differ: '<path d="M7 9.7h10M7 14.3h10M14.3 6.3L9.7 17.7"/>',
  double: '<path d="M4.9 12.7l3.2 3.2 6-7.2M12.6 15.8l.1.1 6.3-7.2"/>',
  eye: '<path d="M5 12c1.7-3 4-4.5 7-4.5s5.3 1.5 7 4.5c-1.7 3-4 4.5-7 4.5S6.7 15 5 12z"/><circle cx="12" cy="12" r="1.8"/>',
  flag: '<path d="M8.3 18.3V6.2M8.3 6.8h7.9c.6 0 .9.6.6 1.1l-1.5 2.4 1.5 2.4c.3.5 0 1.1-.6 1.1H8.3"/>',
  gauge: '<path d="M6 16.3a6.7 6.7 0 1 1 12 0M12 14.8l2.9-4.5"/>',
  hall: '<path d="M6.3 10.1l5-3.3a1.3 1.3 0 0 1 1.4 0l5 3.3zM8 12.5v3M12 12.5v3M16 12.5v3M6.3 17.8h11.4"/>',
  half: '<circle cx="12" cy="12" r="5.6"/><path d="M12 6.4a5.6 5.6 0 0 1 0 11.2z" fill="currentColor"/>',
  heart: '<path d="M12 17.8l-5-4.9a3.2 3.2 0 0 1 4.5-4.6l.5.5.5-.5a3.2 3.2 0 0 1 4.5 4.6z"/>',
  heartCheck:
    '<path d="M12 17.8l-5-4.9a3.2 3.2 0 0 1 4.5-4.6l.5.5.5-.5a3.2 3.2 0 0 1 4.5 4.6z"/><path d="M9.9 12l1.5 1.5 2.7-3"/>',
  heartHalf:
    '<path d="M12 17.8l-5-4.9a3.2 3.2 0 0 1 4.5-4.6l.5.5.5-.5a3.2 3.2 0 0 1 4.5 4.6z"/><path d="M12 8.8l.5-.5a3.2 3.2 0 0 1 4.5 4.6l-5 4.9z" fill="currentColor"/>',
  hourglass:
    '<path d="M7.8 6.2h8.4M7.8 17.8h8.4M8.9 6.2c0 3.6 6.2 4.7 6.2 11.6M15.1 6.2c0 3.6-6.2 4.7-6.2 11.6"/>',
  lens: '<circle cx="10.9" cy="10.9" r="4.9"/><path d="M14.6 14.6l3.6 3.6M8.9 10.9h4"/>',
  lensAsk:
    '<circle cx="10.9" cy="10.9" r="4.9"/><path d="M14.6 14.6l3.6 3.6M8.3 11.6c.9-1.5 1.7-1.5 2.6-.7s1.7.8 2.6-.7"/>',
  lensCheck:
    '<circle cx="10.9" cy="10.9" r="4.9"/><path d="M14.6 14.6l3.6 3.6M8.8 11l1.5 1.5 2.7-3.1"/>',
  lensCross:
    '<circle cx="10.9" cy="10.9" r="4.9"/><path d="M14.6 14.6l3.6 3.6M9.3 9.3l3.2 3.2M12.5 9.3l-3.2 3.2"/>',
  list: '<path d="M6.5 8h11M6.5 12h4.3M6.5 16h3M12.3 15l2.2 2.2 3.9-4.5"/>',
  lock: '<rect x="7" y="11" width="10" height="7" rx="2"/><path d="M9.1 11V8.9a2.9 2.9 0 0 1 5.8 0V11"/>',
  paper:
    '<path d="M9.5 5.8h3.7l3.6 3.6v7a1.8 1.8 0 0 1-1.8 1.8H9a1.8 1.8 0 0 1-1.8-1.8V7.6A1.8 1.8 0 0 1 9 5.8zM12.9 6v3.7h3.7"/>',
  paperCheck:
    '<path d="M9.5 5.8h3.7l3.6 3.6v7a1.8 1.8 0 0 1-1.8 1.8H9a1.8 1.8 0 0 1-1.8-1.8V7.6A1.8 1.8 0 0 1 9 5.8zM9.7 13.2l1.7 1.7 3-3.4"/>',
  paperCross:
    '<path d="M9.5 5.8h3.7l3.6 3.6v7a1.8 1.8 0 0 1-1.8 1.8H9a1.8 1.8 0 0 1-1.8-1.8V7.6A1.8 1.8 0 0 1 9 5.8zM10.1 11.4l3.8 3.8M13.9 11.4l-3.8 3.8"/>',
  person:
    '<circle cx="12" cy="9" r="2.9"/><path d="M6.5 17.9c.7-2.9 2.6-4.3 5.5-4.3s4.8 1.4 5.5 4.3"/>',
  pill: '<path d="M7.6 16.4a3.5 3.5 0 0 1 0-5l3.8-3.8a3.5 3.5 0 0 1 5 5l-3.8 3.8a3.5 3.5 0 0 1-5 0zM9.5 9.5l5 5"/>',
  pillCheck:
    '<path d="M6 13.8a3 3 0 0 1 0-4.3l2.8-2.8a3 3 0 0 1 4.3 4.3l-2.8 2.8a3 3 0 0 1-4.3 0zM7.4 8.1l4.3 4.3M12.3 16.3l2 2 4-4.7"/>',
  pillOff:
    '<path d="M7.6 16.4a3.5 3.5 0 0 1 0-5l3.8-3.8a3.5 3.5 0 0 1 5 5l-3.8 3.8a3.5 3.5 0 0 1-5 0zM6.3 6.3l11.4 11.4"/>',
  prize: '<circle cx="12" cy="9.5" r="3.9"/><path d="M9.7 12.9l-.8 5.4 3.1-1.8 3.1 1.8-.8-5.4"/>',
  pulse: '<path d="M5.6 12.6h2.8l1.8-4.6 3 8.2 1.9-3.6h3.3"/>',
  scales: '<path d="M12 5.9v12M9 18h6M6.7 8.3h10.6M6.7 8.5l-2.1 5h4.2zM17.3 8.5l-2.1 5h4.2z"/>',
  screen: '<rect x="5.7" y="6.5" width="12.6" height="8.6" rx="2"/><path d="M9.5 18h5"/>',
  shield:
    '<path d="M12 5.7l5.6 2v4.2c0 3-2.2 5.2-5.6 6.5-3.4-1.3-5.6-3.5-5.6-6.5V7.7z"/><path d="M9.7 11.9l1.7 1.7 3-3.4"/>',
  shieldBroken:
    '<path d="M12 5.7l5.6 2v4.2c0 3-2.2 5.2-5.6 6.5-3.4-1.3-5.6-3.5-5.6-6.5V7.7zM13 6.1l-2.5 4.6 3 1.7-1.8 5.7"/>',
  spark:
    '<path d="M12 5.2c.8 4.4 2.4 6 6.8 6.8-4.4.8-6 2.4-6.8 6.8-.8-4.4-2.4-6-6.8-6.8 4.4-.8 6-2.4 6.8-6.8z"/>',
  split:
    '<path d="M12 18.2v-4.7c0-2-4.7-2-4.7-6.7M12 13.5c0-2 4.7-2 4.7-6.7M5.5 8.5l1.8-1.9 1.9 1.9M14.8 8.5l1.9-1.9 1.8 1.9"/>',
  stamp:
    '<path d="M10.2 11.9c0-1.6-1.2-2-1.2-3.5a3 3 0 0 1 6 0c0 1.5-1.2 1.9-1.2 3.5M8.3 11.9h7.4a1.3 1.3 0 0 1 1.3 1.3v1.5H7v-1.5a1.3 1.3 0 0 1 1.3-1.3zM7 17.8h10"/>',
  strike: '<path d="M7 12h10" stroke-width="2"/>',
  thumbDown:
    '<path d="M9.4 12.9l2.4 4.9a1.8 1.8 0 0 0 1.7-1.9v-2.6h3a1.4 1.4 0 0 0 1.4-1.6l-.7-4a1.4 1.4 0 0 0-1.4-1.2H9.4zM6.4 6.5v6.4"/>',
  thumbUp:
    '<path d="M9.4 11.1l2.4-4.9a1.8 1.8 0 0 1 1.7 1.9v2.6h3a1.4 1.4 0 0 1 1.4 1.6l-.7 4a1.4 1.4 0 0 1-1.4 1.2H9.4zM6.4 17.5v-6.4"/>',
  undo: '<path d="M9.3 6.5L6 9.8l3.3 3.3M6 9.8h7.9a3.9 3.9 0 0 1 0 7.8H9.2"/>',
  waves:
    '<path d="M5.5 9.7c2.2-2.4 4.3-2.4 6.5 0s4.3 2.4 6.5 0M5.5 14.7c2.2-2.4 4.3-2.4 6.5 0s4.3 2.4 6.5 0"/>',
} as const;
export type Glyph = keyof typeof GLYPHS;

/** Filled: someone else. Outlined: the claimant, or a report. Dotted: nothing on record. */
type Disc = 'filled' | 'outlined' | 'dotted';

const DISCS: Record<StatusMark, Disc> = {
  other: 'filled',
  claimant: 'outlined',
  problem: 'outlined',
  listed: 'outlined',
  none: 'dotted',
};

/**
 * For a value whose subject is written beside it, such as a cell of a table. Not in
 * filters, where a check looks like something that is switched on.
 */
const PLAIN: Partial<Record<StatusMark, Glyph>> = {
  other: 'check',
  claimant: 'check',
  problem: 'alert',
  listed: 'bookmark',
};

const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.6"';

const SHAPES: Record<Disc, string> = {
  filled: '<circle cx="12" cy="12" r="11.9" fill="currentColor" stroke="none"/>',
  outlined:
    '<circle cx="12" cy="12" r="11.3" fill="currentColor" fill-opacity=".07" stroke-width="1.3"/>',
  dotted:
    '<circle cx="12" cy="12" r="11.2" stroke-width="1.4" stroke-dasharray=".1 3.418" stroke-linecap="round"/>',
};

/** The attributes keep the discs apart when the stylesheet does not load. */
function draw(mark: StatusMark, glyph: Glyph | undefined): string {
  const disc = DISCS[mark];
  const on = disc === 'filled' ? ' class="on" stroke="#fff"' : '';
  const picture = glyph
    ? `<g${on} stroke-linecap="round" stroke-linejoin="round">${GLYPHS[glyph]}</g>`
    : '';
  return SHAPES[disc] + picture;
}

/** A mark alone, or with the glyph for what it is about. */
export function markSvg(mark: StatusMark, glyph: Glyph | undefined = PLAIN[mark]): string {
  return `<svg class="mk" viewBox="0 0 24 24" width="20" height="20" ${STROKE} aria-hidden="true">${draw(mark, glyph)}</svg>`;
}

/** What each status and yes-or-no filter is about, by its slug. */
const ABOUT: Record<string, Glyph> = {
  settled: 'flag',
  conflicting: 'clash',
  disputed: 'alert',
  accepted: 'hall',
  'checked-and-read': 'double',
  'read-by-an-expert': 'eye',
  'independently-checked': 'screen',
  'checked-by-its-authors': 'screen',
  'not-checked': 'claim',
  'not-public': 'lock',
  'settled-elsewhere': 'bookmark',
  open: 'ask',
  retracted: 'undo',
  'mixed-results': 'waves',
  'not-found-again': 'cross',
  'found-again': 'again',
  'no-outside-repeat': 'person',
  broken: 'shieldBroken',
  'quantum-breakable': 'atom',
  'agencies-differ': 'scales',
  'agencies-agree': 'stamp',
  'no-serious-attack': 'shield',
  'sources-differ': 'calendarDiffers',
  'no-difference': 'calendarSame',
  'disputed-in-lists': 'split',
  'listed-as-refuted': 'strike',
  'listed-as-confirmed': 'list',
  'evidence-supports': 'lensCheck',
  'some-evidence': 'lens',
  unlikely: 'lensCross',
  'no-clear-answer': 'lensAsk',
  recommended: 'thumbUp',
  'advised-against': 'thumbDown',
  'weakly-recommended': 'thumbUp',
  'weakly-advised-against': 'thumbDown',
  approved: 'paperCheck',
  rejected: 'paperCross',
  candidate: 'hourglass',
  rated: 'gauge',
  'approval-withdrawn': 'pillOff',
  'approved-and-confirmed': 'pillCheck',
  'approved-early': 'pill',
  'partly-settled': 'half',
  'can-be-cured': 'heartCheck',
  'cured-in-some-cases': 'heartHalf',
  'no-cure-yet': 'heart',
  'no-medicine-yet': 'bottle',
  'most-get-better': 'pulse',
  'can-be-treated': 'care',
  'a-disagreement': 'differ',
  'a-prize': 'prize',
  'an-explanation': 'book',
  'good-for-ai': 'spark',
};

function symbol({ slug, name }: { slug: string; name: string }, mark: StatusMark, note: string) {
  const glyph = ABOUT[slug];
  if (!glyph) throw new Error(`No icon for ${slug}`);
  return `<symbol id="i-${slug}" data-tip="${escapeHtml(`${name}\n${note}`)}" viewBox="0 0 24 24" ${STROKE}>${draw(mark, glyph)}</symbol>`;
}

/**
 * Every page carries these once, and lists point to them. So a long list stays
 * small, and so does the code that draws it in the browser. `scripts/tips.ts` reads what
 * each one means here.
 */
export const ICON_SHEET = `<svg hidden aria-hidden="true">${[
  ...STATUS_GROUPS.map((group) => symbol(group, kindOf(group).mark, kindOf(group).note)),
  ...WITH_GROUPS.map((group) => symbol(group, 'claimant', group.note)),
].join('')}</svg>`;
