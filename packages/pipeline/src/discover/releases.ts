import type { Adapter, PaperInput } from '@whatssettled/adapter-kit';
import { claimsOnStatements, type Dataset, isOpenRule, shortHash } from '@whatssettled/core';
import { entryReader, isPublished } from '../resolve/entries.ts';
import { Matcher } from './match.ts';
import { type DiscoverState, type Lead, newLead } from './state.ts';
import { TitleMatcher } from './title-words.ts';

interface Release {
  readonly id: string;
  readonly sourceId: string;
  readonly paper: PaperInput;
}

interface Releases {
  readonly papers: readonly Release[];
  /** Titles of papers that their authors took back, by source. */
  readonly withdrawn: ReadonlySet<string>;
}

const titleKey = (sourceId: string, title: string) => `${sourceId} ${title}`;

function readReleases(data: Dataset, adapters: readonly Adapter[]): Releases {
  const claimants = adapters.filter(
    (adapter) => adapter.manifest.role === 'claimant' && isPublished(adapter),
  );
  const read = entryReader(data, claimants);
  const papers: Release[] = [];
  const withdrawn = new Set<string>();
  for (const row of data.source_records) {
    if (row.gone_at !== null) continue;
    const entry = read(row);
    if (!entry) continue;
    const { sourceId, facts } = entry;
    for (const paper of facts.papers) {
      papers.push({ id: `${sourceId}:${shortHash(paper.key)}`, sourceId, paper });
    }
    for (const { claim_key, value } of facts.assertions) {
      const claim = facts.claims.find((each) => each.key === claim_key);
      if (value === 'withdrawn' && claim) withdrawn.add(titleKey(sourceId, claim.title));
    }
  }
  return { papers, withdrawn };
}

/** Problems whose whole question a source already claims to settle, as `{source} {problem}`. */
function claimedBySource(data: Dataset): Set<string> {
  const sourceOf = new Map(
    data.claims.map((claim) => [claim.id, claim.source_record_id?.split(':')[0] ?? '']),
  );
  const { whole } = claimsOnStatements(data);
  const missing = new Set<string>();
  const claimed = new Set<string>();
  const sources = new Set(sourceOf.values());
  for (const { id, problem_id, role, lifecycle } of data.statements) {
    if (role !== 'main' || lifecycle !== 'active') continue;
    const by = new Set((whole.get(id) ?? []).map((claim) => sourceOf.get(claim.id)));
    for (const source of sources) {
      (by.has(source) ? claimed : missing).add(`${source} ${problem_id}`);
    }
  }
  return new Set([...claimed].filter((each) => !missing.has(each)));
}

/** Papers that left their source go too, unless it says that they were withdrawn. */
function dropMissing(data: Dataset, state: DiscoverState, releases: Releases): void {
  const listed = new Set(releases.papers.map((each) => each.id));
  const sources = new Set(releases.papers.map((each) => each.sourceId));
  const gone = new Set<string>();
  for (const paper of data.papers) {
    if (!sources.has(paper.source_id) || listed.has(paper.id)) continue;
    if (releases.withdrawn.has(titleKey(paper.source_id, paper.title))) paper.withdrawn = true;
    else gone.add(paper.id);
    state.leads = state.leads.filter((lead) => lead.paper_id !== paper.id);
  }
  data.papers = data.papers.filter((row) => !gone.has(row.id));
  data.paper_problems = data.paper_problems.filter((row) => !gone.has(row.paper_id));
}

/**
 * Looks for our problems in the papers that a claimant's own source lists, such as each
 * release of OpenAI. Most of its claims name no statement of ours, so without this nobody
 * would hear of them. A page that a paper names says so at once, and a reader then finds
 * out what the paper says about it.
 *
 * `wanted` holds the problems worth looking for. The rows of `data` are changed in place.
 */
export function takeReleases(
  data: Dataset,
  wanted: Dataset,
  state: DiscoverState,
  adapters: readonly Adapter[],
  at: string,
): void {
  const releases = readReleases(data, adapters);
  if (releases.papers.length === 0) return;
  dropMissing(data, state, releases);

  const matcher = new Matcher(wanted);
  const rules = new Map(data.statement_status.map((row) => [row.statement_id, row.headline_rule]));
  const open = new Set(
    data.statements
      .filter((row) => row.lifecycle === 'active' && isOpenRule(rules.get(row.id) ?? 'H13'))
      .map((row) => row.problem_id),
  );
  const titles = new TitleMatcher(wanted, open);
  const claimed = claimedBySource(data);
  const known = new Map(data.papers.map((row) => [row.id, row]));

  for (const { id, sourceId, paper } of releases.papers) {
    const { title, abstract, part_of } = paper;
    const text = { title, abstract, comments: part_of ? `Part of: ${part_of}` : '' };
    const matches = new Map<string, Lead['rule']>(
      titles.match(paper).map((problemId) => [problemId, 'title']),
    );
    for (const { problemId, rule } of matcher.match(text)) matches.set(problemId, rule);
    const hash = shortHash([title, abstract].join('\n'));
    const fresh = [...matches].filter(([problemId]) => {
      if (claimed.has(`${sourceId} ${problemId}`)) return false;
      if (state.seen[`${id} ${problemId}`] === hash) return false;
      // One on its way to the reader is judged first. The new edition comes after that.
      return !state.leads.some(
        (lead) => lead.paper_id === id && lead.problem_id === problemId && lead.batch_id !== null,
      );
    });
    const row = {
      id,
      source_id: sourceId,
      kind: 'paper' as const,
      title,
      authors_json: paper.authors,
      url: paper.url,
      version_date: paper.dated,
      withdrawn: false,
      found_at: known.get(id)?.found_at ?? at,
    };
    const before = known.get(id);
    if (before) Object.assign(before, row);
    else if (fresh.length > 0) data.papers.push(row);

    for (const [problemId, rule] of fresh) {
      state.seen[`${id} ${problemId}`] = hash;
      const isPair = (each: { paper_id: string; problem_id: string }) =>
        each.paper_id === id && each.problem_id === problemId;
      state.leads = state.leads.filter((lead) => !isPair(lead));
      state.leads.push(newLead(id, problemId, rule, text));
      // Words in common are too weak a sign to say anything about before it was read.
      if (rule === 'title' || data.paper_problems.some(isPair)) continue;
      data.paper_problems.push({
        paper_id: id,
        problem_id: problemId,
        match_rule: rule,
        says: null,
        conditional: false,
        statement_ids_json: [],
        quote: null,
        read_by: null,
        read_at: null,
      });
    }
  }
}
