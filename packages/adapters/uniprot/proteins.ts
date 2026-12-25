/** "A (b) (c(d))" becomes "A". Brackets inside a name, as in "DNA (cytosine-5) kinase", stay. */
function withoutOtherNames(names: string): string {
  let depth = 0;
  for (let at = names.length - 1; at > 0; at -= 1) {
    if (names[at] === ')') depth += 1;
    else if (names[at] === '(') depth -= 1;
    if (depth === 0) {
      const isOtherName = names[at] === '(' && names[at - 1] === ' ';
      return isOtherName ? withoutOtherNames(names.slice(0, at - 1)) : names;
    }
  }
  return names;
}

/**
 * The name to ask about. UniProt adds other names and the parts that a protein is cut into, and
 * says "Putative" or "uncharacterized" where the question says it already.
 */
export function nameOf(names: string): string {
  const [whole = names] = names.split(/ \[(?:Cleaved into|Includes): /);
  return (
    withoutOtherNames(whole)
      .replace(/^(?:Putative|Probable) /, '')
      .replace(/^uncharacterized protein (?=\S)/i, '')
      // "Protein HEPN1", but not "Protein FAM8A1 homolog 2" or "Protein kinase".
      .replace(/^protein (?=[A-Z\d][A-Z\d-]+$)/i, '')
  );
}

/** What UniProt warns about whether there is a protein at all. Its other warnings are left out. */
export function cautionAbout(cautions: string): string | null {
  const about = cautions
    .replace(/\s*\{ECO:[^}]*\}\.?/g, '')
    .split(/;?\s*CAUTION: /)
    .map((caution) => caution.trim())
    .filter((caution) =>
      /pseudogene|dubious|non-coding|existence of (?:the|this) protein/i.test(caution),
    );
  return about.length > 0 ? about.join(' ') : null;
}
