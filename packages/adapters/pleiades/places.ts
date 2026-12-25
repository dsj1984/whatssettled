/** Peoples and voting districts were never at one spot, and some entries turned out to be errors. */
const NO_PLACE = new Set(['people', 'tribus', 'false', 'fiction', 'unlocated-group']);

/** The entry says in its own words that nobody knows where the place was. */
const SAYS_SO = new RegExp(
  [
    'unlocated',
    '(?:location|position|whereabouts|site)[^.]{0,60}?\\b(?:unknown|uncertain|not known|not certain|no longer|unclear|undetermined|disputed|debated|cannot|can not|lost|matter of|not been|yet to be)',
    'not (?:been |yet )?(?:securely |certainly |definitively )?located',
    '(?:cannot|can not) be (?:located|determined)',
    'undetermined location',
  ].join('|'),
  'i',
);

/** Sentences that hundreds of entries share. They tell a reader nothing about the place. */
const STOCK = /^An ancient [\w ]+, (?:cited:|attested by literary or documentary sources)/;

/**
 * About 6,500 places are filed as "unlocated", most of them a bare name out of an atlas.
 * We take the ones whose own description agrees and says something about them.
 */
export function isLost(place: {
  readonly types: readonly string[];
  readonly description: string;
  readonly precision: string;
}): boolean {
  const { types, description, precision } = place;
  return (
    types.includes('unlocated') &&
    !types.some((type) => NO_PLACE.has(type)) &&
    precision !== 'precise' &&
    SAYS_SO.test(description) &&
    !STOCK.test(description)
  );
}

/** Words in the name that take "the" in a sentence, such as "Temple of Laodike". */
const WITH_ARTICLE =
  /^(?:altar|amphitheat|arch|basilica|bath|canal|fort|forum|fountain|garden|gate|grove|harbor|house|monument|palace|porticus|sanctuary|shrine|spring|stadium|street|temple|theat|tomb|tumulus|villa|well)\w* (?:of|at|in|near)\b/i;

/** "Asopos (river)" becomes "Where was the river Asopos?". */
export function questionAbout(entry: string): { readonly title: string; readonly name: string } {
  // An asterisk marks a name that scholars pieced together.
  const plain = entry.replace(/^\*/, '').replace(/\?$/, '').trim();
  const [, name = plain, kind] =
    /^(.*?) \((river|island|mountain|promontory|spring|lake)\)$/.exec(plain) ?? [];
  const asked = kind ? `the ${kind} ${name}` : WITH_ARTICLE.test(plain) ? `the ${plain}` : plain;
  return { title: `Where was ${asked}?`, name };
}
