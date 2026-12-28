import { type HttpClient, HttpError } from '@whatssettled/adapter-kit';
import { ReferenceUnavailable } from './references.ts';

// Left to Solve writes a page for programs about each problem of its science lists. We may
// not copy its wording, so the model reads the page and nothing of it is stored.

export interface BriefReader {
  /** What a problem asks and what is known about it, by the address of its page. */
  readBrief(url: string): Promise<string>;
}

/** A heading in capitals, which some lists underline and others follow with a remark. */
const HEADING = /^([A-Z][A-Z ,]{4,}[A-Z])(?:$|:| \()/;
const STATEMENT = ['STATEMENT', 'THE PROBLEM'];
/** The other sections are about sending in an answer. */
const BACKGROUND = ['QUANTITY TO COMPUTE', 'KNOWN TODAY', 'WHY IT IS OPEN'];

function sectionsOf(page: string): Map<string, string> {
  const found = new Map<string, string[]>();
  let current: string[] | undefined;
  for (const line of page.split('\n')) {
    const name = HEADING.exec(line.trim())?.[1];
    if (name) {
      current = [];
      if (!found.has(name)) found.set(name, current);
    } else if (!/^-{3,}$/.test(line)) current?.push(line);
  }
  return new Map([...found].map(([name, lines]) => [name, lines.join('\n').trim()]));
}

/** What a page asks, and nothing that is known about it. */
export function statementIn(page: string): string | null {
  const sections = sectionsOf(page);
  return STATEMENT.map((name) => sections.get(name)).find(Boolean) ?? null;
}

export function briefIn(page: string): string | null {
  const statement = statementIn(page);
  if (statement === null) return null;
  const sections = sectionsOf(page);
  const background = BACKGROUND.flatMap((name) => {
    const text = sections.get(name);
    return text ? [`${name}\n${text}`] : [];
  });
  return [`THE PROBLEM\n${statement}`, ...background].join('\n\n');
}

export async function readPage(http: Pick<HttpClient, 'get'>, url: string): Promise<string> {
  try {
    return (await http.get(`${url}/agent.txt`)).body;
  } catch (cause) {
    throw new ReferenceUnavailable('Could not read a problem of Left to Solve', { cause });
  }
}

/** Its formal statements, most of which spell out the conventions that the page leaves out. */
const LEAN_FILES =
  'https://raw.githubusercontent.com/lefttosolve2/open-math-agents/main/statements';

/** Null for a problem that nobody has stated in Lean yet. */
async function readLean(http: Pick<HttpClient, 'get'>, url: string): Promise<string | null> {
  try {
    return (await http.get(`${LEAN_FILES}/${url.split('/').at(-1)}.lean`)).body;
  } catch (cause) {
    if (cause instanceof HttpError && cause.status === 404) return null;
    throw new ReferenceUnavailable('Could not read a statement of Left to Solve', { cause });
  }
}

export function createBriefReader(http: Pick<HttpClient, 'get'>): BriefReader {
  return {
    async readBrief(url) {
      const brief = briefIn(await readPage(http, url));
      if (brief === null) throw new ReferenceUnavailable(`${url} does not say what it asks`);
      const lean = await readLean(http, url);
      return lean ? `${brief}\n\nTHE SAME QUESTION IN LEAN\n${lean}` : brief;
    },
  };
}

/** Definitions often leave no other way to say them, so a short run of the same words is fine. */
const MOST_WORDS_ALIKE = 14;

/** The words without formulas, which nobody can put another way. */
function plainWords(text: string): string[] {
  const prose = text.replace(/\$\$[^$]*\$\$|\$[^$]*\$/g, ' ');
  return prose.toLowerCase().match(/\p{L}{2,}/gu) ?? [];
}

/** The first long run of words that a text shares with a source we may not copy, or null. */
export function copiedFrom(source: string, text: string): string | null {
  const size = MOST_WORDS_ALIKE + 1;
  const runs = (words: readonly string[]) =>
    words.slice(size - 1).map((_, start) => words.slice(start, start + size).join(' '));
  const known = new Set(runs(plainWords(source)));
  return runs(plainWords(text)).find((run) => known.has(run)) ?? null;
}
