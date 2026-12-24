// The site's own mark: a question that comes to rest on a solid square, the sign
// that ends a proof. The curve is the question mark of STIX Two Text Semi-Bold,
// so it matches the name beside it. Not a status mark, and it never stands for one.

export const INK = '#101218';
export const INK_IN_THE_DARK = '#eef0f5';
export const PAPER = '#fff';
const PAPER_IN_THE_DARK = '#0e1014';

/** Everything here is drawn on a square this wide. */
export const GRID = 32;

export const HOOK =
  'M16.75 18.8H15.06V17.99Q15.06 16.77 15.37 15.88Q15.69 14.98 16.14 14.23Q16.59 13.48 17.05 12.7Q17.5 11.92 17.81 10.89Q18.13 9.86 18.13 8.42Q18.13 6.57 17.34 5.76Q16.56 4.94 15.34 4.94Q14.25 4.94 13.69 5.4Q13.12 5.85 13.12 6.57Q13.12 7.07 13.28 7.35Q13.44 7.63 13.61 7.93Q13.78 8.23 13.78 8.82Q13.78 9.7 13.26 10.07Q12.75 10.45 12.06 10.45Q11.18 10.45 10.6 9.82Q10.03 9.2 10.03 7.98Q10.03 6.67 10.79 5.68Q11.56 4.69 12.89 4.15Q14.22 3.6 15.97 3.6Q17.53 3.6 18.94 4.07Q20.35 4.54 21.22 5.57Q22.1 6.6 22.1 8.32Q22.1 9.79 21.57 10.93Q21.04 12.08 20.24 13Q19.44 13.92 18.64 14.75Q17.85 15.58 17.3 16.42Q16.75 17.27 16.75 18.3Z';

/** Its edges fall on whole pixels at 16, 32 and 48 pixels, which keeps small icons sharp. */
export const BLOCK = 'M12 20h8v8h-8z';

const TILE =
  'M6.5 0h19A6.5 6.5 0 0 1 32 6.5v19a6.5 6.5 0 0 1-6.5 6.5h-19A6.5 6.5 0 0 1 0 25.5v-19A6.5 6.5 0 0 1 6.5 0z';

/** The tile with the question cut out of it, so that one color draws it anywhere. */
export const LOGO = `${TILE}${HOOK}${BLOCK}`;

const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}">`;

/** A browser tab may be light or dark, so this one brings its own background. */
export const FAVICON = `${open}<title>What’s Settled</title><style>.t{fill:${INK}}.q{fill:${PAPER}}@media(prefers-color-scheme:dark){.t{fill:${INK_IN_THE_DARK}}.q{fill:${PAPER_IN_THE_DARK}}}</style><path class="t" d="${TILE}"/><path class="q" d="${HOOK}${BLOCK}"/></svg>\n`;

/** The same icon in fixed colors, for formats that cannot follow the theme. */
export const ROUNDED_ICON = `${open}<path fill="${INK}" d="${TILE}"/><path fill="${PAPER}" d="${HOOK}${BLOCK}"/></svg>`;

/**
 * Phones cut home screen icons to their own shape, which may take everything
 * outside a circle 80% wide. So the color reaches the edges and the mark is smaller.
 */
export const FULL_ICON = `${open}<path fill="${INK}" d="M0 0h${GRID}v${GRID}H0z"/><path fill="${PAPER}" transform="translate(3.2 3.2) scale(.8)" d="${HOOK}${BLOCK}"/></svg>`;
