/**
 * Entries of the list whose name alone would mislead beside the word "discarded". Claude read
 * the list on 2026-12-24. New entries get a page without anybody adding them here.
 */
export const NOT_A_THEORY: ReadonlySet<string> = new Set([
  // Evolution itself goes by this name. The list means the first attempts to explain it.
  'Transmutation of species',
  // Right about the Solar System, and wrong only about the center of the universe.
  'Copernican system',
  'Heliocentric universe',
  // Still in use, with another meaning or a narrower one.
  'Balance of nature',
  'Drainage divides',
  'Electromotive force § History',
  'Electron cloud',
  'Germ line theory',
  'Line of force',
  'Nascent state',
  'Vis viva',
  // A forecast of the 1970s, which readers could take for a word on climate change today.
  'Global cooling',
  // A person, and two ways of treating patients.
  'Democritus',
  'Eclectic medicine',
  'Heroic medicine',
]);
