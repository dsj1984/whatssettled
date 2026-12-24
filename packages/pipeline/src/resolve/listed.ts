import { type IdLedger, normalizeAlias } from '@whatssettled/core';
import type { Entry } from './entries.ts';
import { joinByOtherNames } from './joins.ts';
import { ABOUT_TAKING, isAboutTaking } from './medical.ts';
import type { Page } from './pages.ts';
import { plainMath } from './plain-math.ts';
import type { ResolvedProblems } from './problems.ts';
import { type IsOpen, isOpenField, placeOfCode } from './subjects.ts';

const PREFIX = 'page:';

/** What the ledgers know such a page by. */
export function pageKey(key: string): string {
  return PREFIX + key;
}

export interface ListedReport {
  readonly listed: number;
  /** Things without a page, by the reason. */
  readonly heldBack: Readonly<Record<string, number>>;
}

/** The names of every problem that has a page, leaving out the pages made here. */
function takenNames(
  rows: Pick<ResolvedProblems, 'problems' | 'aliases'>,
  ledger: IdLedger,
): Set<string> {
  const ours = new Set(
    ledger.entries.filter((row) => row.issued_for.startsWith(PREFIX)).map((row) => row.id),
  );
  const active = new Set(
    rows.problems
      .filter((row) => row.lifecycle === 'active' && !ours.has(row.id))
      .map((row) => row.id),
  );
  return new Set([
    ...rows.problems.filter((row) => active.has(row.id)).map((row) => normalizeAlias(row.title)),
    ...rows.aliases
      .filter((row) => row.kind === 'name' && active.has(row.problem_id))
      .map((row) => row.norm),
  ]);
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
  const taken = takenNames(known, ledger);
  const heldBack: Record<string, number> = {};
  const hold = (why: string) => {
    heldBack[why] = (heldBack[why] ?? 0) + 1;
  };
  const asking = entries.filter((entry) => !entry.gone && entry.facts.page !== null);
  const { groups, unclear, contradicted } = joinByOtherNames(asking);
  for (const _ of unclear) hold('names that fit more than one page');
  for (const _ of contradicted) hold('another thing under the same name');

  const pages: Page[] = [];
  const members = new Map<string, readonly Entry[]>();
  for (const group of groups) {
    const opener = group.find((entry) => entry.facts.page?.opens);
    const page = opener?.facts.page;
    if (!opener || !page) {
      hold('nothing that opens a page');
      continue;
    }
    // A page keeps its number when a source with another name for the thing takes it over.
    const keys = [opener, ...group].flatMap((entry) => pageKey(entry.facts.page?.key ?? ''));
    const key = keys.find((each) => ledger.find(each) !== null) ?? pageKey(page.key);
    const places = page.subfields.map(placeOfCode);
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
    pages.push({
      key,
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
  return { pages, members, report: { listed: pages.length, heldBack } };
}
