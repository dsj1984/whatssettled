import {
  canonicalJson,
  compareText,
  type Dataset,
  normalizeAlias,
  type Problem,
  type Statement,
  type StatementVersion,
  sha256Hex,
} from '@whatssettled/core';
import { z } from 'zod';
import type { BriefReader } from './brief.ts';
import type { ExtraReading } from './extra-reading.ts';
import { ABOUT_NOT, meaningOfNot, refutedIn } from './negation.ts';
import type { AskedReader } from './questions/asked.ts';
import { isReadable, type ReferenceReader, wikipediaTitle } from './references.ts';
import { type CurrentVersions, isPosed } from './versions.ts';

/** More parts than this would not fit on a page a person reads. */
export const MAX_PARTS = 8;
const MAX_REFERENCES = 5;
/** The first text is normally about the problem itself. The others add one point each. */
const EXPLANATION_ROOM: PackRoom = { firstText: 18_000, otherText: 7_000, sourceFile: 20_000 };

/** The most characters that a pack takes from each kind of text. */
export interface PackRoom {
  readonly firstText: number;
  readonly otherText: number;
  readonly sourceFile: number;
}

/**
 * Whether a problem is stated formally, or only in the words of a source. `posed` ones have an
 * exact wording that we may not copy, so their text also states the question in our own words.
 */
export type Wording = 'formal' | 'words' | 'posed';

/** Without `readBrief` or `readAsked`, a problem whose text we may not keep has only its title. */
export type PackReader = ReferenceReader & Partial<BriefReader & AskedReader>;

export interface PackEntry {
  /** What `cites` refers to. */
  readonly id: string;
  /** `brief`: the wording of a question, with what its source says about it. */
  readonly kind: 'formal' | 'question' | 'brief' | 'reference';
  readonly title: string;
  readonly url: string;
  readonly revision: string | null;
  readonly sha256: string;
}

export interface PackPart {
  readonly statement: Statement;
  readonly version: StatementVersion;
}

/** Everything the model may use. The texts are read once and never stored. */
export interface Pack {
  readonly problem: Problem;
  readonly wording: Wording;
  /** Whether the text also states the full question in our own words. */
  readonly exact: boolean;
  readonly names: readonly string[];
  readonly parts: readonly PackPart[];
  readonly entries: readonly (PackEntry & { readonly text: string })[];
  readonly sha256: string;
}

/**
 * The statements that need a sentence of their own. A page prints them only to tell parts
 * apart, so a question in words that has no parts needs none.
 */
export function namedParts(ids: readonly string[], wording: Wording): readonly string[] {
  return wording !== 'formal' && ids.length === 1 ? [] : ids;
}

/**
 * The main statements and parts that have a formal wording, or else those that a source
 * states in words or only names. Variants are left to the page.
 */
export function partsOf(
  problemId: string,
  data: Pick<Dataset, 'statements'>,
  versions: CurrentVersions,
): PackPart[] {
  const statements = data.statements
    .filter(
      (statement) =>
        statement.problem_id === problemId &&
        statement.lifecycle === 'active' &&
        (statement.role === 'main' || statement.role === 'part'),
    )
    .sort((a, b) => a.sort - b.sort || compareText(a.id, b.id));
  const withVersion = (find: (id: string) => StatementVersion | null) =>
    statements
      .flatMap((statement) => {
        const version = find(statement.id);
        return version ? [{ statement, version }] : [];
      })
      .slice(0, MAX_PARTS);
  const formal = withVersion((id) => versions.of(id));
  if (formal.length > 0) return formal;
  return withVersion((id) => {
    const version = versions.inWords(id) ?? versions.nameOnly(id);
    return version?.kind === 'natural' ? version : null;
  });
}

export function wordingOf(parts: readonly PackPart[]): Wording {
  if (parts.some(({ version }) => version.kind === 'formal')) return 'formal';
  return parts.length > 0 && parts.every(({ version }) => isPosed(version)) ? 'posed' : 'words';
}

/**
 * Links the sources give for a problem, as far as we can read them. Articles
 * come first, and the one named most like the problem leads, because it gets
 * the most room.
 */
export function linksOf(
  title: string,
  parts: readonly PackPart[],
  versions: CurrentVersions,
): string[] {
  const links = new Set<string>();
  for (const { version } of parts) {
    const record = versions.recordVersions.get(version.source_record_version_id ?? '');
    const references = record?.fields_json.references;
    if (!Array.isArray(references)) continue;
    for (const link of references) {
      if (typeof link === 'string' && isReadable(link)) links.add(link);
    }
  }
  const wanted = new Set(normalizeAlias(title).split(' '));
  const likeness = (link: string) => {
    const article = wikipediaTitle(link);
    if (article === null) return -1;
    const words = normalizeAlias(article).split(' ');
    return words.filter((word) => wanted.has(word)).length / words.length;
  };
  return [...links].sort((a, b) => likeness(b) - likeness(a));
}

export function isArticle(link: string): boolean {
  return wikipediaTitle(link) !== null;
}

export function shorten(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  return `${cut.slice(0, Math.max(cut.lastIndexOf('\n'), limit / 2))}\n[The rest is left out.]`;
}

/** The number of a question on MathOverflow. */
function askedId(url: string): string | null {
  return /^https:\/\/mathoverflow\.net\/questions\/(\d+)/.exec(url)?.[1] ?? null;
}

const factsSchema = z.array(
  z.object({ name: z.string(), value: z.string(), url: z.string().optional() }),
);

function textInWords({ statement, version }: PackPart): string {
  const facts = factsSchema.safeParse(version.context_json.facts).data ?? [];
  return [
    `Statement ${statement.id}: ${statement.label}`,
    ...(isPosed(version) ? [] : [version.body ?? 'The list gives only the title above.']),
    // Those with an address only say where to read more.
    ...facts
      .filter(({ url }) => !url)
      // The others count results and say how an answer is sent in.
      .filter(({ name }) => !isPosed(version) || name === 'Subject')
      .map(({ name, value }) => `${name}: ${value}`),
  ].join('\n');
}

export function textOf(part: PackPart, refuted: ReadonlySet<string>): string {
  if (part.version.kind !== 'formal') return textInWords(part);
  const { context_json: context, lean_name, body } = part.version;
  const variables = Array.isArray(context.variables) ? context.variables.map(String) : [];
  const not = meaningOfNot(part.statement, part.version, refuted);
  return [
    `Statement ${part.statement.id}: ${part.statement.label}`,
    ...variables.map((line) => `variable ${line}`),
    `${lean_name ?? ''} ${body ?? ''}`.trim(),
    ...(not ? [ABOUT_NOT[not]] : []),
  ].join('\n');
}

/** Statements from one page are one entry, so that a paragraph does not cite it three times. */
async function statementEntries(
  parts: readonly PackPart[],
  data: Pick<Dataset, 'sources' | 'source_records' | 'positions'>,
  versions: CurrentVersions,
  reader: PackReader,
  room: PackRoom,
  exact: boolean,
): Promise<(PackEntry & { text: string })[]> {
  const records = new Map(data.source_records.map((row) => [row.id, row]));
  const sources = new Map(data.sources.map((row) => [row.id, row]));
  const byUrl = new Map<string, { name: string; commit: string | null; parts: PackPart[] }>();
  for (const part of parts) {
    const version = versions.recordVersions.get(part.version.source_record_version_id ?? '');
    const record = records.get(version?.source_record_id ?? '');
    if (!record) throw new Error(`${part.version.id} has no source record to cite`);
    const { commit } = part.version.context_json;
    const group = byUrl.get(record.url) ?? {
      name: sources.get(record.source_id)?.name ?? record.source_id,
      commit: typeof commit === 'string' ? commit : null,
      parts: [],
    };
    group.parts.push(part);
    byUrl.set(record.url, group);
  }
  const refuted = refutedIn(data);
  const wording = wordingOf(parts);
  const kind = wording === 'formal' ? 'formal' : 'question';
  const entries: (PackEntry & { text: string })[] = [];
  for (const [url, group] of byUrl) {
    // The file holds the definitions, without which a line of Lean says little.
    const file = kind === 'formal' ? await reader.readSourceFile(url, group.commit) : null;
    const asked = kind === 'question' ? askedId(url) : null;
    const brief =
      wording === 'posed'
        ? await reader.readBrief?.(url)
        : asked && exact
          ? await reader.readAsked?.(asked)
          : undefined;
    const text = [
      group.parts.map((part) => textOf(part, refuted)).join('\n\n'),
      ...(file ? [`The whole file:\n${shorten(file, room.sourceFile)}`] : []),
      ...(brief ? [shorten(brief, room.sourceFile)] : []),
    ].join('\n\n');
    entries.push({
      id: numbered(kind, entries.length),
      kind: brief ? 'brief' : kind,
      title: group.name,
      url,
      revision: group.commit,
      sha256: sha256Hex(text),
      text,
    });
  }
  return entries;
}

function numbered(name: string, before: number): string {
  return before === 0 ? name : `${name}-${before + 1}`;
}

async function referenceEntries(
  links: readonly string[],
  reader: ReferenceReader,
  room: PackRoom,
): Promise<(PackEntry & { text: string })[]> {
  const entries: (PackEntry & { text: string })[] = [];
  for (const link of links) {
    if (entries.length === MAX_REFERENCES) break;
    const reference = await reader.read(link);
    // Two links can lead to one page, through redirects or different sections.
    if (!reference || entries.some((entry) => entry.url === reference.url)) continue;
    const text = shorten(reference.text, entries.length === 0 ? room.firstText : room.otherText);
    const before = entries.filter((entry) => entry.id.startsWith(reference.origin)).length;
    entries.push({
      id: numbered(reference.origin, before),
      kind: 'reference',
      title: reference.title,
      url: reference.url,
      revision: reference.revision,
      sha256: sha256Hex(text),
      text,
    });
  }
  return entries;
}

export async function buildPack(
  problem: Problem,
  data: Dataset,
  versions: CurrentVersions,
  extra: ExtraReading,
  reader: PackReader,
  room: PackRoom = EXPLANATION_ROOM,
  /** Problems whose text also states the full question. Posed ones always do. */
  exact: ReadonlySet<string> = new Set(),
): Promise<Pack> {
  const parts = partsOf(problem.id, data, versions);
  if (parts.length === 0) throw new Error(`${problem.id} has no statement to explain`);
  const names = data.aliases
    .filter((alias) => alias.problem_id === problem.id)
    .filter((alias) => alias.kind === 'name' || alias.kind === 'abbreviation')
    .map((alias) => alias.alias)
    .sort(compareText);
  const links = new Set([
    ...extra.linksFor(problem.id),
    ...linksOf(problem.title, parts, versions),
  ]);
  const isExact = exact.has(problem.id);
  const stated = await statementEntries(parts, data, versions, reader, room, isExact);
  // What a person links to in a question is the best guide to what it is about.
  for (const { kind, url } of stated) {
    const asked = kind === 'brief' ? askedId(url) : null;
    if (!asked) continue;
    for (const link of (await reader.linksIn?.(asked)) ?? []) links.add(link);
  }
  const entries = [...stated, ...(await referenceEntries([...links], reader, room))];
  const wording = wordingOf(parts);
  return {
    problem,
    wording,
    exact: wording === 'posed' || isExact,
    names,
    parts,
    entries,
    sha256: sha256Hex(canonicalJson(entries.map(({ id, url, sha256 }) => [id, url, sha256]))),
  };
}
