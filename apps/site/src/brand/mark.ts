// The site's own mark: two sources, and the part on which they agree. The circles
// carry the colors of the four areas that the site began with. Not a status mark, and it never
// stands for one.

export const INK = '#101218';
export const PAPER = '#fff';

/** Everything here is drawn on a square this wide. */
export const GRID = 32;

const RADIUS = 11.2;
/** Lower left, with mathematics and the physical world. */
export const FIRST = { cx: 12.25, cy: 19.75, r: RADIUS };
/** Upper right, with life and society. */
export const SECOND = { cx: 19.75, cy: 12.25, r: RADIUS };
/** Where the two meet. */
export const LENS = 'M9.02 9.02A11.2 11.2 0 0 1 22.98 22.98A11.2 11.2 0 0 1 9.02 9.02z';

interface Colors {
  first: readonly [string, string];
  second: readonly [string, string];
  lens: string;
}
/** `--area` of these four, in the light and the dark theme of global.css. */
export const LIGHT: Colors = {
  first: ['#2f4bd8', '#0096a6'],
  second: ['#8c1f72', '#c06a00'],
  lens: INK,
};
export const DARK: Colors = {
  first: ['#8ea2ff', '#33c2cf'],
  second: ['#d77bc0', '#f0a34a'],
  lens: '#fff',
};

const circle = ({ cx, cy, r }: typeof FIRST, paint: string) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" ${paint}/>`;

const gradient = (id: string, [from, to]: readonly [string, string]) =>
  `<linearGradient id="${id}" x2=".35" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

/** The mark in color. `id` keeps its gradients apart from those of another one. */
export function drawMark({ first, second, lens }: Colors, id: string): string {
  return `${gradient(`${id}1`, first)}${gradient(`${id}2`, second)}${circle(FIRST, `fill="url(#${id}1)"`)}${circle(SECOND, `fill="url(#${id}2)"`)}<path fill="${lens}" d="${LENS}"/>`;
}

/** The mark in one color, for a ground that has a color of its own. */
export function drawPlainMark(color: string): string {
  const pale = `fill="${color}" fill-opacity=".3"`;
  return `${circle(FIRST, pale)}${circle(SECOND, pale)}<path fill="${color}" d="${LENS}"/>`;
}

const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}">`;

/** A browser tab may be light or dark. */
export const FAVICON = `${open}<title>What’s Settled</title><style>.d{display:none}@media(prefers-color-scheme:dark){.l{display:none}.d{display:inline}}</style><g class="l">${drawMark(LIGHT, 'l')}</g><g class="d">${drawMark(DARK, 'd')}</g></svg>\n`;

/** For formats that cannot follow the theme. */
export const PLAIN_ICON = `${open}${drawMark(LIGHT, 'l')}</svg>`;

const GROUND =
  '<linearGradient id="g" x2=".7" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#eef0fb"/></linearGradient>';
const onGround = (corner: number, scale: number) => {
  const offset = (GRID * (1 - scale)) / 2;
  return `${open}${GROUND}<rect width="${GRID}" height="${GRID}" rx="${corner}" fill="url(#g)"/><g transform="translate(${offset} ${offset}) scale(${scale})">${drawMark(LIGHT, 'l')}</g></svg>`;
};

export const ROUNDED_ICON = onGround(7, 0.72);
/**
 * Phones cut home screen icons to their own shape, which may take everything
 * outside a circle 80% wide. So the ground reaches the edges and the mark is smaller.
 */
export const FULL_ICON = onGround(0, 0.64);
