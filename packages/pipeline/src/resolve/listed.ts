import {
  alsoByTitle,
  type IdLedger,
  MINOR_SOURCES,
  narrowedByTitle,
  normalizeAlias,
  type Row,
} from '@whatssettled/core';
import { pageNumber, withoutDuplicates } from './duplicates.ts';
import type { Entry } from './entries.ts';
import { joinByOtherNames } from './joins.ts';
import { ABOUT_TAKING, isAboutTaking } from './medical.ts';
import { mentionsAny, type Named } from './mentions.ts';
import type { Page } from './pages.ts';
import { plainMath } from './plain-math.ts';
import type { ResolvedProblems } from './problems.ts';
import { type IsOpen, isOpenField, moreClasses, placesOfCode } from './subjects.ts';

const PREFIX = 'page:';

/** What the ledgers know such a page by. */
export function pageKey(key: string): string {
  return PREFIX + key;
}

export interface ListedReport {
  readonly listed: number;
  /** Things without a page, by the reason. */
  readonly heldBack: Readonly<Record<string, number>>;
  /** Pages that joined one of another source because both ask the same. Keys, not numbers. */
  readonly joined: readonly (readonly [into: string, key: string])[];
  /** Titles of new pages kept back as probable duplicates. */
  readonly suspected: readonly string[];
}

/** Every problem that has a page, leaving out the pages made here. */
function problemsWithPages(
  rows: Pick<ResolvedProblems, 'problems' | 'aliases'>,
  ledger: IdLedger,
): Named[] {
  const ours = new Set(
    ledger.entries.filter((row) => row.issued_for.startsWith(PREFIX)).map((row) => row.id),
  );
  const aliasesOf = new Map<string, Row<'aliases'>[]>();
  for (const row of rows.aliases) {
    const known = aliasesOf.get(row.problem_id);
    if (known) known.push(row);
    else aliasesOf.set(row.problem_id, [row]);
  }
  return rows.problems
    .filter((row) => row.lifecycle === 'active' && !ours.has(row.id))
    .map(({ id, title }) => ({ id, title, aliases: aliasesOf.get(id) ?? [] }));
}

function takenNames(problems: readonly Named[]): Set<string> {
  return new Set(
    problems.flatMap(({ title, aliases }) => [
      normalizeAlias(title),
      ...aliases.filter(({ kind }) => kind === 'name').map(({ alias }) => normalizeAlias(alias)),
    ]),
  );
}

/** What a source that joined a page calls the thing, such as "Hilbert's tenth problem". */
function guestNames(
  opener: Entry,
  group: readonly Entry[],
  taken: ReadonlySet<string>,
): readonly string[] {
  return group.flatMap(({ facts: { page } }) =>
    page?.opens === 'alone' && page !== opener.facts.page
      ? [page.title, ...page.names].filter((name) => !taken.has(normalizeAlias(name)))
      : [],
  );
}

/**
 * The pages that sources ask for, one for each key, and the records about each. The key
 * is an identifier that a source wrote down, so nothing is matched by its words. Sources
 * that name one thing differently are joined first.
 */
export function pagesOfLists(
  entries: readonly Entry[],
  known: Pick<ResolvedProblems, 'problems' | 'aliases'>,
  ledger: IdLedger,
  isOpen: IsOpen = isOpenField,
): {
  readonly pages: readonly Page[];
  readonly members: ReadonlyMap<string, readonly Entry[]>;
  readonly report: ListedReport;
} {
  const elsewhere = problemsWithPages(known, ledger);
  const taken = takenNames(elsewhere);
  const heldBack: Record<string, number> = {};
  const hold = (why: string) => {
    heldBack[why] = (heldBack[why] ?? 0) + 1;
  };
  const asking = entries.filter((entry) => !entry.gone && entry.facts.page !== null);
  const { groups: named, unclear, contradicted, repeated } = joinByOtherNames(asking);
  const keysOf = (group: readonly Entry[]) =>
    group.map((entry) => pageKey(entry.facts.page?.key ?? ''));
  const { groups, repeats, joined, suspected } = withoutDuplicates(
    named,
    pageNumber(ledger, keysOf),
  );
  for (const _ of suspected) hold('probably the question of another page, from the same paper');
  for (const _ of unclear) hold('names that fit more than one page');
  for (const _ of contradicted) hold('another thing under the same name');
  for (const _ of repeated) hold('the exact measurement of another page');

  const pages: Page[] = [];
  const members = new Map<string, readonly Entry[]>();
  const openerOf = (group: readonly Entry[]) => group.find((entry) => entry.facts.page?.opens);
  const isMinor = (group: readonly Entry[]) => MINOR_SOURCES.has(openerOf(group)?.sourceId ?? '');
  // Little known questions come last, when every other page has its names.
  const inOrder = groups.toSorted((a, b) => Number(isMinor(a)) - Number(isMinor(b)));
  let mentions: ReturnType<typeof mentionsAny> | null = null;
  for (const group of inOrder) {
    const opener = openerOf(group);
    const page = opener?.facts.page;
    if (!opener || !page) {
      hold('nothing that opens a page');
      continue;
    }
    // A page keeps its number when a source with another name for the thing takes it over.
    const keys = keysOf([opener, ...group]);
    const key = keys.find((each) => ledger.find(each) !== null) ?? pageKey(page.key);
    const named = page.subfields
      .flatMap(placesOfCode)
      .map((place) => narrowedByTitle(place, page.title));
    const places = [...named, ...alsoByTitle(named, page.title), ...moreClasses(named, page.title)];
    const [{ tier, field } = { tier: null, field: '' }] = places;
    const wrong = [
      ...places.map((place) => place.tier),
      ...group.flatMap((entry) => entry.facts.positions.map((position) => position.tier)),
    ].find((each) => each !== tier);
    if (wrong) throw new Error(`${opener.id} is in the ${tier} tier, and ${key} also has ${wrong}`);
    if (!isOpen(field)) {
      hold('a field that is not open');
      continue;
    }
    if (
      isAboutTaking(
        places.flatMap(({ rows }) => rows),
        group,
      )
    ) {
      hold(ABOUT_TAKING);
      continue;
    }
    if (
      tier === 'formal' &&
      [page.title, ...page.names].map(normalizeAlias).some((name) => taken.has(name))
    ) {
      hold('the name of a problem we list');
      continue;
    }
    if (isMinor(group)) {
      if (group.every(({ facts }) => facts.positions.length === 0)) {
        hold('nothing that says where it stands');
        continue;
      }
      mentions ??= mentionsAny([
        ...elsewhere,
        ...pages
          .filter((each) => each.places[0]?.tier === 'formal')
          .map(({ key: id, title, names: aliases }) => ({ id, title, aliases })),
      ]);
      if (mentions(opener)) {
        hold('about a problem we list');
        continue;
      }
    }
    // Those that had a page of their own under their key or the one they still give their
    // statement, and those that a record says it replaces.
    const absorbs = [...group, ...(repeats.get(group) ?? [])]
      .flatMap(({ facts }) => [
        pageKey(facts.page?.key ?? ''),
        ...facts.statements.map((statement) => pageKey(statement.key)),
        ...(facts.page?.replaces ?? []).map(pageKey),
      ])
      .filter((each) => each !== key && ledger.find(each) !== null);
    pages.push({
      key,
      absorbs,
      // Elsewhere a dollar sign is money.
      title: tier === 'formal' ? plainMath(page.title) : page.title,
      label: page.label,
      names: [...page.names, ...(tier === 'formal' ? guestNames(opener, group, taken) : [])].map(
        (alias) => ({
          alias,
          // Readers search by DOI, and it is not another name for the paper.
          kind: /^10\.\d{4,}\//.test(alias) ? 'external_id' : 'name',
        }),
      ),
      places,
      wording: opener,
    });
    members.set(key, group);
  }
  return {
    pages,
    members,
    report: {
      listed: pages.length,
      heldBack,
      joined,
      suspected: suspected.flatMap(([opener]) => opener?.facts.page?.title ?? []),
    },
  };
}
