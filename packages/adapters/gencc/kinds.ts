/**
 * Mondo, the disease ontology whose IDs GenCC uses. It says that "amelogenesis imperfecta
 * type 1F" is a kind of "amelogenesis imperfecta", which is a "tooth disorder", and so on.
 */
export const MONDO =
  'https://raw.githubusercontent.com/monarch-initiative/mondo/master/src/ontology/mondo-edit.obo';

/** Wider kinds than these hold thousands of diseases and say nothing. */
const MOST_KINDS = 8;

/** The disease itself and then every wider kind it belongs to, the narrowest first. */
export function kindsOf(ontology: string, diseases: Iterable<string>): Map<string, string[]> {
  const names = new Map<string, string>();
  const parents = new Map<string, string[]>();
  for (const term of ontology.split(/^\[Term\]$/m).slice(1)) {
    const id = /^id: (MONDO:\d+)$/m.exec(term)?.[1];
    const name = /^name: (.+)$/m.exec(term)?.[1];
    if (!id || !name || /^is_obsolete: true$/m.test(term)) continue;
    names.set(id, name);
    parents.set(
      id,
      [...term.matchAll(/^is_a: (MONDO:\d+)/gm)].map(([, parent = '']) => parent),
    );
  }

  const above = (id: string) => {
    const found = new Set([id]);
    // A set also visits what is added on the way.
    for (const each of found) for (const parent of parents.get(each) ?? []) found.add(parent);
    return [...found];
  };
  const sizes = new Map<string, number>();
  for (const id of names.keys()) {
    for (const kind of above(id)) sizes.set(kind, (sizes.get(kind) ?? 0) + 1);
  }

  const narrowest = (a: string, b: string) =>
    (sizes.get(a) ?? 0) - (sizes.get(b) ?? 0) || (a < b ? -1 : 1);
  return new Map(
    [...new Set(diseases)].toSorted().map((id) => [
      id,
      above(id)
        .toSorted(narrowest)
        .flatMap((kind) => names.get(kind) ?? [])
        .slice(0, MOST_KINDS),
    ]),
  );
}
