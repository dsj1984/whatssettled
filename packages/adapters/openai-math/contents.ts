import { decodeEntities, readStatus, stripTags } from '@whatssettled/adapter-kit';

/** One PDF of a result family. */
export interface Manuscript {
  readonly title: string;
  /** Folder under `preprints/`. A new edition gets a new folder. */
  readonly folder: string;
  readonly file: string;
  readonly dated: string | null;
  readonly abstract: string;
}

export interface Family {
  /** Three digits, as printed. */
  readonly number: string;
  readonly title: string;
  readonly manuscripts: readonly Manuscript[];
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function isoDate(month: string | undefined, day: string | undefined, year: string | undefined) {
  const index = MONTHS.indexOf(month ?? '');
  if (index < 0 || !day || !year) return null;
  return `${year}-${String(index + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
}

/**
 * Folder names end in a date, such as `-December-19-2026`. A series keeps each of its papers
 * in a folder inside that one, such as `-December-30-2026/VII`.
 */
function dateOfFolder(folder: string): string | null {
  const iso = /-(\d{4}-\d{2}-\d{2})(?=\/|$)/.exec(folder)?.[1];
  if (iso) return iso;
  const written = /-([A-Z][a-z]+)-(\d{1,2})-(\d{4})(?=\/|$)/.exec(folder);
  return isoDate(written?.[1], written?.[2], written?.[3]);
}

/** Titles and abstracts carry a few HTML tags for italics, and signs such as `&gt;`. */
function plain(text: string): string {
  return decodeEntities(stripTags(text)).replace(/\s+/g, ' ').trim();
}

/** The folder without its date, which stays the same when a new edition comes out. */
export function workOf(folder: string): string {
  return folder.replace(/-(?:\d{4}-\d{2}-\d{2}|[A-Z][a-z]+-\d{1,2}-\d{4})(?=\/|$)/, '');
}

/** CONTENTS.md is one table: a cell for each family, then one for each of its manuscripts. */
export function parseContents(markdown: string): Family[] {
  const families: { number: string; title: string; manuscripts: Manuscript[] }[] = [];
  for (const [, cell = ''] of markdown.matchAll(/<td>\s*(.*?)\s*<\/td>/gs)) {
    const heading = /^(?:<a name="[^"]*"><\/a>)?\*\*(\d+)\. (.+?)\.?\*\*/s.exec(cell);
    if (heading?.[1] && heading[2]) {
      families.push({ number: heading[1], title: plain(heading[2]), manuscripts: [] });
      continue;
    }
    // A folder name can hold brackets, so the link ends at `.pdf)`.
    const link = /^&emsp;\[(.+?)\]\(preprints\/([^\n]+?)\/([^/\n]+?\.pdf)\)/.exec(cell);
    const family = families.at(-1);
    if (!link?.[1] || !link[2] || !link[3] || !family) {
      throw new Error(`CONTENTS.md has an entry in a new format: ${cell.slice(0, 80)}`);
    }
    family.manuscripts.push({
      title: plain(link[1]),
      folder: link[2],
      file: link[3],
      dated: dateOfFolder(link[2]),
      abstract: plain(cell.slice(link[0].length).replace(/\$`(.*?)`\$/gs, '$$$1$$')),
    });
  }
  return families;
}

/** The headings inside a release, and whether what follows takes manuscripts back. */
const SECTIONS = {
  'New Results Added': 'added',
  'Additional Formalizations': 'other',
  'Auxiliary Files Included': 'other',
  Fixes: 'other',
  'Formalization Additions and Improvements': 'other',
  'Formalization Fix': 'other',
  Withdrawals: 'withdrawn',
} as const;

export interface History {
  /** The day each manuscript folder, or `family-N`, was first announced. */
  readonly announced: ReadonlyMap<string, string>;
  readonly withdrawn: readonly { readonly title: string; readonly on: string }[];
}

/** Reads history.md. A heading it does not know stops the run, because it may take a claim back. */
export function parseHistory(markdown: string): History {
  const announced = new Map<string, string>();
  const withdrawn: { title: string; on: string }[] = [];
  for (const release of markdown.split(/^## /m).slice(1)) {
    const heading = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})/.exec(release);
    const on = isoDate(heading?.[1], heading?.[2], heading?.[3]);
    if (on === null)
      throw new Error(`history.md has a release without a date: ${release.slice(0, 60)}`);
    for (const part of release.split(/^\*\*(?=[^*\n]+\*\*\s*$)/m).slice(1)) {
      const name = part.slice(0, part.indexOf('**'));
      const kind = readStatus(SECTIONS, name);
      if (kind === 'withdrawn') {
        for (const [, title = ''] of part.matchAll(/^- (.+)$/gm)) {
          withdrawn.push({ title: plain(title), on });
        }
      }
      if (kind !== 'added') continue;
      const links = part.matchAll(/^- \[.+?\]\(preprints\/([^\n]+)\/[^/\n]+\)|#(family-\d+)\)/gm);
      for (const [, folder, family] of links) {
        const key = folder ?? family ?? '';
        const known = announced.get(key);
        if (known === undefined || on < known) announced.set(key, on);
      }
    }
  }
  return { announced, withdrawn };
}

/**
 * What a challenge file states under each name, without comments. The files hold one `sorry`
 * for each result. A name that can not be found that way is left out, so its claim waits for
 * the reader instead.
 */
export function parseStatements(
  lean: string,
  names: readonly string[],
): { name: string; statement: string }[] {
  const code = lean.replace(/\/-[\s\S]*?-\//g, '').replace(/--[^\n]*/g, '');
  const found = code.matchAll(
    /^[ \t]*(?:@\[[^\]]*\]\s*)?(?:theorem|lemma)\s+([^\s:({[⦃]+)((?:(?!^[ \t]*(?:theorem|lemma)\s)[\s\S])*?):=\s*(?:by\s+)?sorry\b/gm,
  );
  const stated = [...found].map(([, name = '', text = '']) => ({
    name,
    text: text.replace(/\s+/g, ' ').trim(),
  }));
  return names.flatMap((name) => {
    const fits = stated.filter((each) => name === each.name || name.endsWith(`.${each.name}`));
    const [only] = fits;
    return only?.text && fits.length === 1 ? [{ name, statement: only.text }] : [];
  });
}

export interface Scope {
  /** Results by the challenge file that states them. */
  readonly results: ReadonlyMap<string, readonly string[]>;
  /** The document's own sentences on what the formal proofs leave out. */
  readonly limits: readonly string[];
}

const LEFT_OUT =
  /\b(?:is|are|also|remains?) (?:outside|not (?:part of|formalized|included|covered|established))\b/;
const ABOUT_THE_PROOF =
  /\b(?:papers?|formalizations?|statements?|scope|comparisons?|comparator)\b/i;
const MAX_LIMITS = 3;

/** Reads `lean/docs/NNN.md`, which says what the formal proofs of a family cover. */
export function parseScope(markdown: string): Scope {
  const results = new Map<string, string[]>();
  const rows = markdown.matchAll(
    /^\| (.+?) \| \[[^\]]+\]\(\.\.\/ComparatorChallenges\/([^/)#]+)\.lean(?:#[^)]*)?\) \|$/gm,
  );
  for (const [, result = '', challenge = ''] of rows) {
    results.set(challenge, [...(results.get(challenge) ?? []), plain(result)]);
  }
  const scope = /^## Scope\n(.*?)(?=^## |(?![\s\S]))/ms.exec(markdown)?.[1] ?? '';
  const sentences = scope.split(/(?<=[.!?])\s+(?=[A-Z])/).map(plain);
  const limits = sentences.filter((each) => LEFT_OUT.test(each) && ABOUT_THE_PROOF.test(each));
  return { results, limits: limits.slice(0, MAX_LIMITS) };
}
