import { STATUS_GROUPS, WITH_GROUPS } from '../lib/status-groups.ts';
import { kindOf, type StatusMark } from '../lib/status-kinds.ts';

// One family with the logo: a glyph on a rounded tile. The glyph says what was
// done, and the tile says who stands behind it. Shape carries both, never color.
// Only the build loads this file. See iconSvg in explore/view.ts for the browser.

/** Drawn as lines on a square of 24, inside a tile that leaves 5 free on each side. */
const GLYPHS = {
  again:
    '<path d="M7.5 11a4.7 4.7 0 0 1 8.3-2.2M16 6.6v2.6h-2.6M16.5 13a4.7 4.7 0 0 1-8.3 2.2M8 17.4v-2.6h2.6"/>',
  alert: '<path d="M12 7v6M12 16.6v.4"/>',
  ask: '<path d="M9.3 9.6a2.7 2.7 0 1 1 4 2.4c-.9.5-1.3.9-1.3 1.7M12 16.6v.4"/>',
  atom: '<circle cx="12" cy="12" r="1.2"/><ellipse cx="12" cy="12" rx="6.2" ry="2.5" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="6.2" ry="2.5" transform="rotate(-45 12 12)"/>',
  book: '<path d="M12 8.8c-1.5-1.1-3.2-1.3-5.5-1.3v8c2.3 0 4 .2 5.5 1.3 1.5-1.1 3.2-1.3 5.5-1.3v-8c-2.3 0-4 .2-5.5 1.3zv8"/>',
  bookmark: '<path d="M8.8 7h6.4v10L12 14.3 8.8 17z"/>',
  calendarDiffers:
    '<path d="M7 8.5h10v8.5H7zM9.7 6.8v2.4M14.3 6.8v2.4M10.2 11.4l3.6 3.6M13.8 11.4l-3.6 3.6"/>',
  calendarSame: '<path d="M7 8.5h10v8.5H7zM9.7 6.8v2.4M14.3 6.8v2.4M9.6 13.4l1.8 1.7 3.2-3.4"/>',
  check: '<path d="M7.5 12.5l3 3 6-6.5"/>',
  clash: '<path d="M6 12h4.5M8.2 9.5l2.3 2.5-2.3 2.5M18 12h-4.5M15.8 9.5L13.5 12l2.3 2.5"/>',
  claim: '<path d="M7 8.5h10v6h-5l-3 2.7v-2.7H7z"/>',
  cross: '<path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>',
  differ: '<path d="M7.5 10h9M7.5 14h9M14 7l-4 10"/>',
  double: '<path d="M5.5 12.5l3 3L14 9M12 15l.5.5 6-6.5"/>',
  eye: '<path d="M5.5 12C7.1 9.3 9.3 8 12 8s4.9 1.3 6.5 4c-1.6 2.7-3.8 4-6.5 4s-4.9-1.3-6.5-4z"/><circle cx="12" cy="12" r="1.2"/>',
  flag: '<path d="M8.5 17.5v-11h8l-2 3 2 3h-8"/>',
  gauge: '<path d="M6.5 15.5a5.6 5.6 0 1 1 11 0M12 15l2.6-4.2"/>',
  hall: '<path d="M6.5 10L12 6.8l5.5 3.2zM8.2 12v3.5M12 12v3.5M15.8 12v3.5M6.5 17.5h11"/>',
  hourglass: '<path d="M8.5 7h7M8.5 17h7M9.3 7c0 3 5.4 4.2 5.4 10M14.7 7c0 3-5.4 4.2-5.4 10"/>',
  list: '<path d="M7 8.5h10M7 12h4M7 15.5h3M12.5 14.5l2 2 3.5-4"/>',
  lock: '<path d="M8 11.5h8V17H8zM9.7 11.5V9.3a2.3 2.3 0 0 1 4.6 0v2.2"/>',
  paper: '<path d="M8.5 6.5H13l3 3v8H8.5zM12.6 6.8V10h3.2"/>',
  person: '<circle cx="12" cy="9.3" r="2.5"/><path d="M7 17c.6-2.7 2.4-4 5-4s4.4 1.3 5 4"/>',
  pill: '<path d="M8.2 15.8a3 3 0 0 1 0-4.2l3.4-3.4a3 3 0 0 1 4.2 4.2l-3.4 3.4a3 3 0 0 1-4.2 0zM9.9 9.9l4.2 4.2"/>',
  pillCheck:
    '<path d="M6.9 13.6a2.6 2.6 0 0 1 0-3.7l2.5-2.5a2.6 2.6 0 0 1 3.7 3.7l-2.5 2.5a2.6 2.6 0 0 1-3.7 0zM8.2 8.6l3.7 3.7M12 16l2 2 4-4.5"/>',
  pillOff:
    '<path d="M8.2 15.8a3 3 0 0 1 0-4.2l3.4-3.4a3 3 0 0 1 4.2 4.2l-3.4 3.4a3 3 0 0 1-4.2 0zM7 7l10 10"/>',
  prize: '<circle cx="12" cy="9.8" r="3.2"/><path d="M10.2 12.8l-.7 4.7L12 16l2.5 1.5-.7-4.7"/>',
  screen: '<path d="M6 7h12v8H6zM9 18h6"/>',
  scales: '<path d="M12 6.8v10.4M9.5 17.2h5M7 9h10M7 9l-1.8 4.2h3.6zM17 9l-1.8 4.2h3.6z"/>',
  shield: '<path d="M12 6.5l5 1.8v3.8c0 2.6-2 4.5-5 5.6-3-1.1-5-3-5-5.6V8.3z"/>',
  shieldBroken:
    '<path d="M12 6.5l5 1.8v3.8c0 2.6-2 4.5-5 5.6-3-1.1-5-3-5-5.6V8.3zM12.8 6.8l-2.2 4 2.6 1.6-1.6 4.8"/>',
  stamp:
    '<path d="M10.4 11.8c0-1.4-1-1.8-1-3a2.6 2.6 0 0 1 5.2 0c0 1.2-1 1.6-1 3M7.5 11.8h9v2.7h-9zM7.5 17.2h9"/>',
  undo: '<path d="M9.5 7L6.5 10l3 3M6.5 10h7a3.3 3.3 0 0 1 0 6.6H9"/>',
  split: '<path d="M12 17v-4M12 13L7.5 7.5M12 13l4.5-5.5"/>',
  strike: '<path d="M7.5 12h9"/>',
  waves: '<path d="M6.5 10c1.8-2 3.7-2 5.5 0s3.7 2 5.5 0M6.5 14.5c1.8-2 3.7-2 5.5 0s3.7 2 5.5 0"/>',
} as const;
export type Glyph = keyof typeof GLYPHS;

/** Filled: someone else. Outlined: the claimant, or a report. Dotted: nothing on record. */
type Tile = 'filled' | 'outlined' | 'dotted';

const TILES: Record<StatusMark, Tile> = {
  other: 'filled',
  claimant: 'outlined',
  problem: 'outlined',
  listed: 'outlined',
  none: 'dotted',
};

/**
 * For a value whose subject is written beside it, such as a cell of a table. Not in
 * filters, where a check on a tile looks like a box that is ticked.
 */
const PLAIN: Partial<Record<StatusMark, Glyph>> = {
  other: 'check',
  claimant: 'check',
  problem: 'alert',
  listed: 'bookmark',
};

const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.8"';

/** The attributes keep the tiles apart when the stylesheet does not load. */
function draw(mark: StatusMark, glyph: Glyph | undefined): string {
  const tile = TILES[mark];
  const fill = tile === 'filled' ? 'currentColor' : 'none';
  const dots = tile === 'dotted' ? ' stroke-dasharray="2.6 2.4"' : '';
  const on = tile === 'filled' ? ' class="on" stroke="#fff"' : '';
  const picture = glyph
    ? `<g${on} fill="none" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[glyph]}</g>`
    : '';
  return `<rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="${fill}"${dots}/>${picture}`;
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
  candidate: 'hourglass',
  rated: 'gauge',
  'approval-withdrawn': 'pillOff',
  'approved-and-confirmed': 'pillCheck',
  'approved-early': 'pill',
  'a-disagreement': 'differ',
  'a-prize': 'prize',
  'an-explanation': 'book',
};

function symbol(slug: string, mark: StatusMark): string {
  const glyph = ABOUT[slug];
  if (!glyph) throw new Error(`No icon for ${slug}`);
  return `<symbol id="i-${slug}" viewBox="0 0 24 24" ${STROKE}>${draw(mark, glyph)}</symbol>`;
}

/**
 * Every page carries these once, and lists point to them. So a long list stays
 * small, and so does the code that draws it in the browser.
 */
export const ICON_SHEET = `<svg hidden aria-hidden="true">${[
  ...STATUS_GROUPS.map((group) => symbol(group.slug, kindOf(group).mark)),
  ...WITH_GROUPS.map(({ slug }) => symbol(slug, 'claimant')),
].join('')}</svg>`;
