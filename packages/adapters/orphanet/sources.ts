import { decodeEntities } from '@whatssettled/adapter-kit';

const ORPHADATA = 'https://www.orphadata.com/data/xml';
/** The genes of each disease, the tree of genetic diseases, how common they are, and when they begin. */
export const GENES = `${ORPHADATA}/en_product6.xml`;
export const GENETIC = `${ORPHADATA}/en_product3_156.xml`;
export const PREVALENCE = `${ORPHADATA}/en_product9_prev.xml`;
export const ONSET = `${ORPHADATA}/en_product9_ages.xml`;
/** Mondo, for other names, wider kinds, and the number that GenCC uses too. */
export const MONDO =
  'https://raw.githubusercontent.com/monarch-initiative/mondo/master/src/ontology/mondo-edit.obo';

/** What Orphanet counts as a disease of its own. The others are groups and subtypes. */
const DISEASES = new Set([
  'Disease',
  'Malformation syndrome',
  'Morphological anomaly',
  'Clinical syndrome',
  'Biological anomaly',
]);

const CAUSES = /^Disease-causing germline mutation/;
const LINKS = /^(?:Major susceptibility factor|Role in the phenotype)/;

/** Wider kinds than these hold thousands of diseases and say nothing. */
const MOST_KINDS = 8;

/** Named after people whose names are also plain words. */
const PEOPLE = new Set(['Dobrow', 'Fried', 'Grange', 'Ravine', 'Sweet', 'Young']);

export interface RareDisease {
  code: string;
  name: string;
  /** The name as it stands inside a sentence: "cystic fibrosis", but "Alexander disease". */
  in_text: string;
  /** Genes whose changes cause it, and genes that only play a part. */
  genes: string[];
  linked_genes: string[];
  inheritance: string[];
  onset: string[];
  /** How many people have it, such as "1-9 / 1 000 000", worldwide where that is known. */
  prevalence: string | null;
  mondo: string | null;
  names: string[];
  /** The kinds of disease it belongs to, the narrowest first. For the rings. */
  kinds: string[];
}

const first = (text: string, pattern: RegExp): string =>
  decodeEntities(pattern.exec(text)?.[1] ?? '').trim();
const every = (text: string, pattern: RegExp): string[] => [
  ...new Set([...text.matchAll(pattern)].map(([, found = '']) => decodeEntities(found).trim())),
];

/** The entries of a list of Orphadata, by their number. */
function entries(xml: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const part of xml.split(/<Disorder id=/).slice(1)) {
    const code = first(part, /<OrphaCode>(\d+)<\/OrphaCode>/);
    if (code) found.set(code, part);
  }
  return found;
}

const nameOf = (entry: string) => first(entry, /<Name lang="en">([^<]*)<\/Name>/);
const typeOf = (entry: string) =>
  first(entry, /<DisorderType\b[^>]*>\s*<Name lang="en">([^<]*)<\/Name>/);

function genesOf(entry: string): Pick<RareDisease, 'genes' | 'linked_genes'> {
  const links = entry.split('<DisorderGeneAssociation id=').slice(1);
  const typeOfLink = /class="DisorderGeneAssociationType">\s*<Name lang="en">([^<]*)/;
  const of = (pattern: RegExp) => [
    ...new Set(
      links
        .filter((link) => pattern.test(first(link, typeOfLink)))
        .map((link) => first(link, /<Smb>([^<]*)<\/Smb>/)),
    ),
  ];
  const genes = of(CAUSES);
  return { genes, linked_genes: of(LINKS).filter((gene) => !genes.includes(gene)) };
}

/** The figure for the whole world, or else for Europe. A figure for one country can mislead. */
function prevalenceOf(entry: string): string | null {
  const figures = entry
    .split('<DisorderPrevalenceAssociation id=')
    .slice(1)
    .map((figure) => ({
      kind: first(figure, /<PrevalenceType\b[^>]*>\s*<Name lang="en">([^<]*)/),
      place: first(figure, /<PrevalenceContinent\b[^>]*>\s*<Name lang="en">([^<]*)/),
      size: first(figure, /<PrevalenceClass\b[^>]*>\s*<Name lang="en">([^<]*)/),
    }))
    .filter(({ size }) => /\d/.test(size));
  const found = ['Worldwide', 'Europe']
    .flatMap((place) =>
      ['Point prevalence', 'Prevalence at birth'].map((kind) =>
        figures.find((figure) => figure.place === place && figure.kind === kind),
      ),
    )
    .find((figure) => figure !== undefined);
  if (!found) return null;
  const where = found.place === 'Worldwide' ? 'worldwide' : 'in Europe';
  const size = found.size.replace(/(\d) (?=\d{3}\b)/g, '$1,').replace(' / ', ' in ');
  return `${size} ${found.kind === 'Prevalence at birth' ? 'births' : 'people'} ${where}`;
}

interface Term {
  id: string;
  name: string;
  names: string[];
  kinds: string[];
}

/** What Mondo says about each disease that it calls the same as one of Orphanet's. */
function mondoTerms(ontology: string): Map<string, Term> {
  const terms = new Map<string, { name: string; parents: string[]; names: string[] }>();
  const same = new Map<string, string>();
  for (const term of ontology.split(/^\[Term\]$/m).slice(1)) {
    const id = /^id: (MONDO:\d+)$/m.exec(term)?.[1];
    const name = /^name: (.+)$/m.exec(term)?.[1];
    if (!id || !name || /^is_obsolete: true$/m.test(term)) continue;
    const parents = [...term.matchAll(/^is_a: (MONDO:\d+)/gm)].map(([, parent = '']) => parent);
    // Without letters for a gene, and without names that Mondo keeps only for a search.
    const names = [...term.matchAll(/^synonym: "(.+?)" EXACT \[[^\]]*Orphanet/gm)].map(
      ([, other = '']) => other,
    );
    terms.set(id, { name, parents, names });
    for (const [, code = ''] of term.matchAll(/^xref: Orphanet:(\d+) \{[^}]*equivalentTo/gm)) {
      same.set(code, id);
    }
  }
  const above = (id: string) => {
    const found = new Set([id]);
    // A set also visits what is added on the way.
    for (const each of found) {
      for (const parent of terms.get(each)?.parents ?? []) found.add(parent);
    }
    return [...found];
  };
  const sizes = new Map<string, number>();
  for (const id of terms.keys()) {
    for (const kind of above(id)) sizes.set(kind, (sizes.get(kind) ?? 0) + 1);
  }
  const narrowest = (a: string, b: string) =>
    (sizes.get(a) ?? 0) - (sizes.get(b) ?? 0) || (a < b ? -1 : 1);
  const found = new Map<string, Term>();
  for (const [code, id] of same) {
    const term = terms.get(id);
    if (!term) continue;
    const kinds = above(id)
      .toSorted(narrowest)
      .flatMap((kind) => terms.get(kind)?.name ?? [])
      .slice(0, MOST_KINDS);
    found.set(code, { id, name: term.name, names: term.names, kinds });
  }
  return found;
}

export interface Lists {
  genes: string;
  genetic: string;
  prevalence: string;
  onset: string;
  mondo: string;
}

/** Every rare genetic disease: in Orphanet's tree of them, or caused by a gene that it names. */
export function rareGeneticDiseases(lists: Lists): RareDisease[] {
  const withGenes = entries(lists.genes);
  const genetic = entries(lists.genetic);
  const prevalence = entries(lists.prevalence);
  const onset = entries(lists.onset);
  const mondo = mondoTerms(lists.mondo);
  // Mondo starts a name with a capital only when it is the name of a person or a place. Here
  // and there it forgets one, so the way that it writes a word most often decides.
  const capitals = new Map<string, number>();
  for (const [, name = ''] of lists.mondo.matchAll(/^(?:name: |synonym: ")(.+?)(?:"|$)/gm)) {
    for (const word of name.split(/[\s/,-]+/)) {
      const isCapital = /^\p{Lu}\p{Ll}{2,}$/u.test(word);
      if (!isCapital && !/^\p{Ll}{3,}$/u.test(word)) continue;
      const lower = word.toLowerCase();
      capitals.set(lower, (capitals.get(lower) ?? 0) + (isCapital ? 1 : -1));
    }
  }
  const inText = (name: string) => {
    const [word = ''] = name.split(/[\s/,-]/);
    const lower = word.toLowerCase();
    if (PEOPLE.has(word) || /^\p{Lu}\p{Ll}+-\p{Lu}\p{Ll}/u.test(name)) return name;
    return /^\p{Lu}\p{Ll}{2,}$/u.test(word) && (capitals.get(lower) ?? 0) < 0
      ? `${lower}${name.slice(word.length)}`
      : name;
  };
  const caused = [...withGenes].filter(([, entry]) => genesOf(entry).genes.length > 0);
  const all = new Map([...genetic, ...caused].filter(([, entry]) => DISEASES.has(typeOf(entry))));
  return [...all]
    .toSorted(([a], [b]) => Number(a) - Number(b))
    .map(([code, entry]) => {
      const name = nameOf(entry);
      const term = mondo.get(code);
      const ages = onset.get(code) ?? '';
      const others = [term?.name, ...(term?.names ?? [])].filter(
        (other) => other !== undefined && other.toLowerCase() !== name.toLowerCase(),
      );
      return {
        code,
        name,
        in_text: inText(name),
        ...genesOf(withGenes.get(code) ?? ''),
        inheritance: every(
          ages,
          /<TypeOfInheritance\b[^>]*>\s*<Name lang="en">([^<]*)<\/Name>/g,
        ).filter((way) => !/unknown|not applicable|no data/i.test(way)),
        onset: every(ages, /<AverageAgeOfOnset\b[^>]*>\s*<Name lang="en">([^<]*)<\/Name>/g).filter(
          (age) => !/no data/i.test(age),
        ),
        prevalence: prevalenceOf(prevalence.get(code) ?? ''),
        mondo: term?.id ?? null,
        names: [...new Set(others.filter((other) => other !== undefined))],
        kinds: term?.kinds ?? [],
      };
    });
}
