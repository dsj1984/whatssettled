/**
 * The subject areas of arXiv, as classes of the MSC for `subfields`. MathOverflow has
 * the same areas as tags, such as `co.combinatorics`.
 */
const AREAS: Readonly<Record<string, string>> = {
  ac: '13',
  ag: '14',
  ap: '35',
  at: '55',
  ca: '26',
  co: '05',
  ct: '18',
  cv: '30',
  dg: '53',
  ds: '37',
  fa: '46',
  gm: '00',
  gn: '54',
  gr: '20',
  gt: '57',
  ho: '01',
  it: '94',
  kt: '19',
  lo: '03',
  mg: '52',
  mp: '81',
  na: '65',
  nt: '11',
  oa: '46',
  oc: '90',
  pr: '60',
  qa: '17',
  ra: '16',
  rt: '22',
  sg: '53',
  sp: '47',
  st: '62',
};

/** The subfield for each area such as `co` or `NT`, each once. Unknown ones add nothing. */
export function mathSubfields(areas: readonly string[]): string[] {
  const classes = areas.flatMap((area) => AREAS[area.toLowerCase()] ?? []);
  return [...new Set(classes.length > 0 ? classes : ['00'])].map((each) => `msc:${each}`);
}
