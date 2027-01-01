import {
  type Assertion,
  type Citation,
  type Claim,
  dimensionsFor,
  type Explanation,
  type ExplanationBody,
  factsOf,
  isQuoted,
  leanBeside,
  type News,
  NOT_MEDICAL_ADVICE,
  type Outcome,
  type Problem,
  problemPath,
  type Question,
  type Statement,
  type StatementFact,
  type StatementLean,
  statementPath,
  type Tier,
  wordsBeside,
  wordsOf,
} from '@whatssettled/core';
import type { VolunteerAnswer } from '@whatssettled/core/volunteer-answers';
import { SERIES, type SeriesSlug } from '../explore/series.ts';
import { collectionQuestion } from './collection-text.ts';
import { must, type SiteIndex } from './dataset.ts';
import {
  buildDifferNote,
  currentPositions,
  type DifferNote,
  groupRows,
  positionWord,
  speakerName,
} from './disagreements.ts';
import { buildFinding, evidenceNotice, type Finding, type Notice } from './finding.ts';
import { newestKnown } from './known-news.ts';
import { buildListed, type Listed } from './listed.ts';
import { type ListedAnswer, tellAnswer } from './listed-answer.ts';
import { mainPart, opensWithOpen } from './main-part.ts';
import { type PageDates, pageDates } from './page-dates.ts';
import { type PaperLine, paperLine, papersOf } from './papers.ts';
import { plainName } from './part-name.ts';
import { overviewSentence, resultWord } from './sentences.ts';
import { seriesOf } from './series.ts';
import { answerOf, headlineText } from './settled-answer.ts';
import {
  actorName,
  buildCell,
  buildGlance,
  type Cell,
  type GlanceItem,
  headlineOf,
  isOpen,
  leadStatements,
  type PartyRole,
  partyOf,
} from './status.ts';
import { statusOfRule } from './status-kinds.ts';
import { capitalize, formatDate, inlineToText, joinList, type Rich } from './text.ts';

export interface FormalText {
  versionId: string;
  body: string | null;
  leanName: string | null;
  license: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  recordedOn: string;
  /** The same as its authors wrote it for a reader, with formulas. */
  inWords: string | null;
}

export interface EvidenceLink {
  kind: string;
  url: string;
  version: string | null;
  attacks: boolean;
  /** What the publisher said about the paper after it came out. */
  notice: Notice | null;
}

export interface ClaimDetail {
  id: string;
  title: string;
  /** Null when the source names nobody. */
  who: string | null;
  withdrawn: boolean;
  matchRule: string;
  cells: Cell[];
  evidence: EvidenceLink[];
  axioms: string[];
  notShown: string | null;
  sourceUrl: string;
}

export interface PositionLine {
  source: string;
  url: string;
  says: string;
  original: string;
  when: string;
  notes: string;
}

export interface StatementDetail {
  id: string;
  label: string;
  /** What this part asks, in plain words. */
  plain: string | null;
  /** The label comes from code, and the plain words say more. */
  isCodeName: boolean;
  headline: string;
  /** Slug of the status group, which names its icon. */
  status: string;
  formal: FormalText[];
  claims: ClaimDetail[];
  positions: PositionLine[];
}

export interface TimelineEvent {
  at: string;
  date: string;
  text: Rich;
  struck: boolean;
}

export interface OverviewRow {
  label: string | null;
  /** What the part says, in place of a label that comes from code. */
  says: string | null;
  /** Slug of the status group, which names its icon. */
  status: string;
  text: Rich;
}

export interface NewsLine {
  at: string;
  text: string;
  source: string;
  url: string;
}

/** Saved as JSON for the Worker to render, so it holds no Map, Set or Date. */
export interface ProblemPage {
  id: string;
  path: string;
  title: string;
  fields: { id: string; name: string }[];
  /** Printed above everything else, on a page about medicine. */
  caution: string | null;
  question: string | null;
  /** Set when the question describes an earlier version of the statement. */
  questionNote: string | null;
  /** What every entry of its collection asks, where the title names only a thing. */
  sharedQuestion: string | null;
  /** Set for a finding of a study. The parts of the page about proofs then do not apply. */
  finding: Finding | null;
  /** Set for a page that rests on lists. Parts about proofs do not apply here either. */
  listed: Listed | null;
  /**
   * For a page about proofs whose question comes from a list: our wording, unless the page opens
   * with a question already, and what else the list says. Null for every other page.
   */
  asked: { text: string | null; facts: StatementFact[] } | null;
  /** What the source of a listed page answers. Null when our own text says it. */
  answer: ListedAnswer | null;
  claimedTitle: string;
  claimed: OverviewRow[];
  open: OverviewRow[];
  /** The group with the main part comes first. */
  openFirst: boolean;
  /** The guess was wrong, which leaves room for the question of what is true instead. */
  disproved: boolean;
  /** A variant or part that the first screen leaves out is open. */
  openElsewhere: boolean;
  /** The same, for one that somebody claims or a source lists as settled. */
  claimedElsewhere: boolean;
  /** Somebody claims a part of an answer, and the row of the open part says so. */
  claimedPartly: boolean;
  glance: { title: string; items: GlanceItem[] } | null;
  contested: boolean;
  differ: DifferNote[];
  explanation: {
    note: string | null;
    body: ExplanationBody;
    citations: readonly Citation[];
  } | null;
  /** The collection whose shared text the page shows, where it has no explanation of its own. */
  collection: SeriesSlug | null;
  /** What the answer to a settled question is. */
  outcome: { body: Outcome['body_json']; citations: readonly Citation[] } | null;
  /** The last important news about the question. */
  news: NewsLine | null;
  /** What volunteers' agents agreed on in small jobs. It stands apart from the status. */
  volunteers: NewsLine[];
  statements: StatementDetail[];
  /** The main statement as code, where its source states it in words only. */
  lean: StatementLean | null;
  /** Found by a computer and checked by nobody. */
  papers: PaperLine[];
  timeline: TimelineEvent[];
  related: Rich[];
  unreachable: string[];
  mergedFrom: string[];
  credits: string;
  dates: PageDates;
}

const EVIDENCE_WORDS: Record<string, string> = {
  paper: 'Paper',
  lean_proof: 'Lean proof',
  checker_log: 'Check log',
  computation: 'Computation',
  dataset: 'Dataset',
  web_page: 'Web page',
};

function currentExplanation(index: SiteIndex, problemId: string): Explanation | null {
  const usable = (index.explanationsByProblem.get(problemId) ?? [])
    .filter((e) => e.language === 'en' && !['draft', 'withdrawn'].includes(e.state))
    .toSorted((a, b) => b.version - a.version);
  return usable[0] ?? null;
}

export function explanationOf(index: SiteIndex, problemId: string): ExplanationBody | null {
  return currentExplanation(index, problemId)?.body_json ?? null;
}

/** Only while every source agrees that it is settled, and beside the text whose question it answers. */
function currentOutcome(index: SiteIndex, problemId: string): Outcome | null {
  const row = index.outcomeByProblem.get(problemId);
  const fits = row?.explanation_id === currentExplanation(index, problemId)?.id;
  return row && fits && index.answered.has(problemId) ? row : null;
}

const COMPARED = {
  full: 'They say that it answers the question in full.',
  part: 'They say that it answers a part of the question.',
  no: 'They say that it does not answer the question.',
};
/** The newest ones. More would hide where the question stands. */
const MOST_VOLUNTEER_LINES = 3;

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** Agents often know the month only. */
const monthOf = (date: string) => MONTH.format(new Date(date.slice(0, 7)));

function volunteerLines(index: SiteIndex, problemId: string, newsUrl?: string): NewsLine[] {
  if (index.medical.has(problemId)) return [];
  // A find from the same month or earlier is most likely what the page tells already.
  const known = newestKnown(index, problemId)?.slice(0, 7);
  const line = (one: VolunteerAnswer): { text: string; url: string } => {
    if (one.kind === 'claim') {
      return {
        text: `Volunteers’ AI agents compared a proof that Lean accepted with the question. ${COMPARED[one.verdict]}`,
        url: `https://lefttosolve.com/problem/${one.job.replace(/^claim-/, '')}`,
      };
    }
    const url = one.source_url as string;
    if (one.kind === 'year') {
      const year = one.year as number;
      return {
        text: `Volunteers’ AI agents found when it was first answered: ${year < 0 ? `${-year} BC` : year}.`,
        url,
      };
    }
    return {
      text: `Volunteers’ AI agents found a new result from ${monthOf(one.date ?? '')}.`,
      url,
    };
  };
  return (index.volunteersByProblem.get(problemId) ?? [])
    .filter(
      (one) =>
        one.kind !== 'news' ||
        (one.source_url !== newsUrl && (one.date ?? '').slice(0, 7) > (known ?? '')),
    )
    .map((one) => {
      const { text, url } = line(one);
      return { at: one.decided_at, text, url, source: new URL(url).hostname.replace(/^www\./, '') };
    })
    .toSorted((a, b) => b.at.localeCompare(a.at))
    .slice(0, MOST_VOLUNTEER_LINES);
}

function newsOf(index: SiteIndex, problemId: string): News | null {
  if (index.medical.has(problemId)) return null;
  return index.newsByProblem.get(problemId) ?? null;
}

/** Lines for lists were not written under the rules for health, so medicine shows none of them. */
function writtenQuestion(index: SiteIndex, problemId: string): Question | null {
  if (index.medical.has(problemId)) return null;
  return index.questionByProblem.get(problemId) ?? null;
}

/** The opening line of the explanation, or the question written for lists. */
export function questionOf(index: SiteIndex, problemId: string): string | null {
  return (
    explanationOf(index, problemId)?.one_line.text ??
    writtenQuestion(index, problemId)?.text ??
    null
  );
}

/** Only a text that describes an earlier statement needs a note. The About page says who writes them. */
function explanationNote(index: SiteIndex, row: Explanation): string | null {
  if (row.state !== 'out_of_date') return null;
  const based = new Set(
    row.based_on_json.flatMap((id) => index.statementVersions.get(id)?.statement_id ?? []),
  );
  const changed = [...based]
    .flatMap((id) => index.versionsByStatement.get(id) ?? [])
    .filter((v) => v.kind === 'formal' && v.created_at > row.created_at)
    .map((v) => v.created_at)
    .toSorted()
    .at(-1);
  return changed
    ? `The statement changed on ${formatDate(changed)}. This text describes the earlier version.`
    : 'The statement has changed. This text describes the earlier version.';
}

/** Null when there is an explanation, whose own note covers its opening line. */
function questionNote(index: SiteIndex, problemId: string): string | null {
  const row = explanationOf(index, problemId) ? null : writtenQuestion(index, problemId);
  return row?.state === 'out_of_date'
    ? 'The statement has changed. This question describes the earlier version.'
    : null;
}

function formalTexts(index: SiteIndex, statement: Statement): FormalText[] {
  const versions = index.versionsByStatement.get(statement.id) ?? [];
  return versions
    .filter((v) => v.kind === 'formal')
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
    .map((v) => {
      const record = v.source_record_version_id
        ? index.recordVersions.get(v.source_record_version_id)
        : undefined;
      const sourceId = record?.source_record_id.split(':')[0];
      const url = v.context_json.url;
      return {
        versionId: v.id,
        // Lean separates a theorem's name from its statement with a colon.
        body: v.body?.replace(/^\s*:(?!=)\s*/, '') ?? null,
        leanName: v.lean_name,
        license: v.license_spdx,
        sourceName: sourceId ? (index.sources.get(sourceId)?.name ?? null) : null,
        sourceUrl: typeof url === 'string' ? url : null,
        recordedOn: formatDate(v.created_at),
        inWords:
          wordsBeside(v.context_json)?.text ??
          versions.find((w) => w.translates_id === v.id)?.body ??
          null,
      };
    });
}

function leanOf(index: SiteIndex, statements: readonly Statement[]): StatementLean | null {
  const versions = statements.flatMap(({ id }) => index.versionsByStatement.get(id) ?? []);
  return versions.map((version) => leanBeside(version.context_json)).find(Boolean) ?? null;
}

function isWithdrawn(index: SiteIndex, claimId: string): boolean {
  return must(index.evaluated, claimId).state === 'withdrawn';
}

function claimDetail(index: SiteIndex, claim: Claim, tier: Tier, matchRule: string): ClaimDetail {
  const evidence = index.evidenceByClaim.get(claim.id) ?? [];
  const axioms = evidence.flatMap((e) => {
    const listed = e.details_json.axioms;
    return Array.isArray(listed) ? listed.map(String) : [];
  });
  return {
    id: claim.id,
    title: claim.title,
    who: partyOf(index, claim.id)?.names ?? null,
    withdrawn: isWithdrawn(index, claim.id),
    matchRule,
    cells: dimensionsFor(tier).map((d) => buildCell(index, claim.id, d)),
    evidence: evidence.map((e) => ({
      kind: EVIDENCE_WORDS[e.kind] ?? e.kind,
      url: e.url,
      version: e.version_ref,
      attacks: e.stance === 'attacks',
      notice: evidenceNotice(e),
    })),
    axioms: [...new Set(axioms)],
    notShown: claim.not_shown,
    sourceUrl: claim.source_url,
  };
}

function positionLines(index: SiteIndex, statementId: string): PositionLine[] {
  return currentPositions(index, statementId).map((p) => {
    const record = p.source_record_version_id
      ? index.recordVersions.get(p.source_record_version_id)
      : undefined;
    const upstream = p.derived_from_position
      ? index.positions.get(p.derived_from_position)
      : undefined;
    const origin = upstream
      ? `Copied from ${must(index.sources, upstream.source_id).name}${record?.derived_version ? ` at version ${record.derived_version}` : ''}`
      : 'Independent';
    return {
      source: speakerName(index, p),
      url: p.source_url,
      says: capitalize(positionWord(p)),
      original: isQuoted(p.source_id)
        ? `In its words: “${p.original_word}”`
        : `In detail: ${p.original_word}`,
      when: p.asserted_at ? formatDate(p.asserted_at) : `Seen on ${formatDate(p.observed_at)}`,
      notes: `${origin}. ${p.asserted_at ? '' : 'The source gives no date. '}Matched by ${p.match_rule === 'curated' ? 'a person' : `rule ${p.match_rule}`}.`,
    };
  });
}

const EVENT_VERBS: Record<string, string> = {
  'machine_checked:passed': 'reports that a computer check passed',
  'machine_checked:partial': 'reports that a computer check passed in part',
  'machine_checked:failed': 'reports that a computer check failed',
  'replicated:passed': 're-ran the check, and it passed',
  'replicated:partial': 're-ran the check, and it passed in part',
  'replicated:failed': 're-ran the check, and it failed',
  'agent_reviewed:no_issue_found': 'reviewed it and found no issue',
  'agent_reviewed:issue_found': 'reviewed it and found an issue',
  'agent_reviewed:inconclusive': 'reviewed it without a clear result',
  'human_reviewed:no_issue_found': 'read it and found no issue',
  'human_reviewed:issue_found': 'read it and found an issue',
  'human_reviewed:inconclusive': 'read it without a clear result',
  'community_accepted:accepted': 'accepted it',
  'community_accepted:contested': 'contested it',
  'refuted:disputed': 'disputes it',
  'refuted:refuted': 'reports that it is refuted',
  'refuted:rebutted': 'answers the objection',
  'superseded:superseded': 'replaced it with a newer claim',
  'claimed:withdrawn': 'withdrew it',
};

const CLAIM_VERBS: Record<PartyRole, string> = {
  claimant: 'claims',
  formalizer: 'formalized',
  submitter: 'submitted',
};

function timeline(index: SiteIndex, problem: Problem, claims: readonly Claim[]): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  const add = (at: string, text: Rich, struck = false) =>
    events.push({ at, date: formatDate(at), text, struck });

  for (const claim of claims) {
    const party = partyOf(index, claim.id);
    if (claim.claimed_at) {
      add(
        claim.claimed_at,
        [
          party ? `${party.names} ${CLAIM_VERBS[party.role]}: ` : 'Claimed: ',
          { text: claim.title, href: claim.source_url },
        ],
        isWithdrawn(index, claim.id),
      );
    }
    const dated = (index.assertionsByClaim.get(claim.id) ?? []).filter(
      (a): a is Assertion & { asserted_at: string } => a.asserted_at !== null,
    );
    for (const a of dated) {
      const verb = EVENT_VERBS[`${a.dimension}:${a.value}`];
      // A re-run is recorded both as a check and as a replication. Say it once.
      const twin =
        a.dimension === 'machine_checked' &&
        dated.some(
          (b) =>
            b.dimension === 'replicated' &&
            b.value === a.value &&
            b.actor_id === a.actor_id &&
            b.source_url === a.source_url,
        );
      if (!verb || twin) continue;
      add(a.asserted_at, [
        `${claim.title}: ${actorName(index, a.actor_id)} `,
        { text: verb, href: a.source_url },
        a.method_detail && a.dimension === 'claimed' ? `. ${a.method_detail}` : '',
      ]);
    }
  }

  const subjects = [
    problem.id,
    ...(index.statementsByProblem.get(problem.id) ?? []).map((s) => s.id),
  ];
  for (const c of subjects.flatMap((id) => index.correctionsBySubject.get(id) ?? [])) {
    const link = c.reported_url ? [' ', { text: 'Report', href: c.reported_url }] : [];
    add(c.corrected_at, [`We corrected this page. ${c.what_was_wrong} ${c.what_changed}`, ...link]);
  }
  return events.toSorted((a, b) => a.at.localeCompare(b.at));
}

const RELATION_WORDS: Record<string, [forward: string, backward: string]> = {
  equivalent: ['is equivalent to', 'is equivalent to'],
  implies: ['implies', 'follows from'],
  special_case_of: ['is a special case of', 'includes, as a special case,'],
  generalizes: ['generalizes', 'is a special case of'],
  variant_of: ['is a variant of', 'has the variant'],
  negation_of: ['is the opposite of', 'is the opposite of'],
  split_from: ['was split from', 'was split into'],
};

function relatedStatements(index: SiteIndex, problem: Problem): Rich[] {
  const seen = new Set<unknown>();
  return (index.statementsByProblem.get(problem.id) ?? []).flatMap((statement) =>
    (index.relationsByStatement.get(statement.id) ?? []).flatMap(({ relation }) => {
      if (seen.has(relation)) return [];
      seen.add(relation);
      const forward = relation.from_statement === statement.id;
      const other = must(
        index.statements,
        forward ? relation.to_statement : relation.from_statement,
      );
      const otherProblem = must(index.problems, other.problem_id);
      const [ahead, back] = RELATION_WORDS[relation.kind] ?? [relation.kind, relation.kind];
      const inside = otherProblem.id === problem.id;
      const oneWay = relation.kind === 'implies' ? ' The reverse does not follow.' : '';
      return [
        [
          { text: statement.label, strong: true },
          ` ${forward ? ahead : back} `,
          {
            text: inside ? other.label : `${otherProblem.title}: ${other.label}`,
            href: inside ? `#${other.id}` : statementPath(otherProblem, other.id),
          },
          '.',
          oneWay,
          ...(relation.evidence_url
            ? [' ', { text: 'Evidence', href: relation.evidence_url }]
            : []),
        ],
      ];
    }),
  );
}

/** Sources that stopped answering. Their last answer stays on the page, with this note. */
function unreachableSources(index: SiteIndex, statements: readonly Statement[]): string[] {
  const notes = new Map<string, string>();
  for (const p of statements.flatMap((s) => currentPositions(index, s.id))) {
    const source = must(index.sources, p.source_id);
    if (source.state !== 'degraded' || notes.has(source.id)) continue;
    const lastGood = (index.runsBySource.get(source.id) ?? []).find((r) =>
      ['ok', 'unchanged'].includes(r.outcome),
    );
    const since = formatDate(lastGood?.started_at ?? p.observed_at);
    notes.set(
      source.id,
      `${source.name} has not answered since ${since}. Its last known answer was ${wordsOf(p.source_id, p.original_word)}.`,
    );
  }
  return [...notes.values()];
}

/** Computer check, expert reading or acceptance on record, and no open objection. */
const CHECKED = ['H1', 'H3', 'H4', 'H5', 'H6', 'H7'];
/** A source lists it as settled, and we hold no claim. */
const LISTED = ['H10', 'H16'];

/** Says "checked" only when that holds for every part in the column. */
function claimedTitle(rules: string[]): string {
  if (rules.every((rule) => CHECKED.includes(rule))) return 'Claimed and checked';
  const isListed = (rule: string) => LISTED.includes(rule);
  if (rules.every(isListed)) return 'Listed as settled';
  return rules.some(isListed) ? 'Claimed or listed as settled' : 'Claimed';
}

/** The page tells the answer once. Our own text says more than the line of a list. */
function withAnswer(
  index: SiteIndex,
  problem: Problem,
  isTold: boolean,
): Pick<ProblemPage, 'listed' | 'answer'> {
  const listed = buildListed(index, problem);
  if (!listed) return { listed, answer: null };
  if (isTold) {
    const facts = listed.facts.filter(({ name }) => name !== 'The answer');
    return { listed: { ...listed, facts }, answer: null };
  }
  const [statement] = index.statementsByProblem.get(problem.id) ?? [];
  const [position] = index.positionsByStatement.get(statement?.id ?? '') ?? [];
  const { answer, facts } = tellAnswer(listed, position?.source_id);
  return { listed: { ...listed, facts }, answer };
}

function collectionOf(index: SiteIndex, problem: Problem): SeriesSlug | null {
  return SERIES[seriesOf(index, problem) - 1]?.slug ?? null;
}

function askedOf(index: SiteIndex, main: Statement | null, hasQuestion: boolean) {
  const wording = (index.versionsByStatement.get(main?.id ?? '') ?? []).at(-1);
  if (!wording || wording.kind === 'formal') return null;
  const text = wording.context_json.our_words && !hasQuestion ? wording.body : null;
  const facts = factsOf(wording.context_json);
  return text || facts.length > 0 ? { text, facts } : null;
}

export function buildProblemPage(index: SiteIndex, problem: Problem): ProblemPage {
  const main = mainPart(index, problem);
  const mainFirst = (parts: readonly Statement[]) =>
    parts.toSorted((a, b) => Number(b === main) - Number(a === main));
  const statements = mainFirst(index.statementsByProblem.get(problem.id) ?? []);
  const lead = mainFirst(leadStatements(index, problem.id));
  const fields = (index.fieldsByProblem.get(problem.id) ?? []).map((f) =>
    must(index.fields, f.field_id),
  );
  const tier = fields[0]?.tier ?? 'formal';
  const labelled = statements.length > 1;
  const explanation = currentExplanation(index, problem.id);
  const outcome = currentOutcome(index, problem.id);
  const sentences = statements.flatMap((s) => index.sentenceByStatement.get(s.id) ?? []);
  const plain = new Map([
    ...sentences.map((row) => [row.statement_id, row.text] as const),
    // Last, so that a sentence of the explanation comes before one that stands alone.
    ...(explanation?.body_json.parts ?? []).map((p) => [p.statement_id, p.plain.text] as const),
  ]);

  const saysOf = (s: Statement) => (labelled ? plainName(problem, s, main, plain) : null);
  const groupOf = (s: Statement) => statusOfRule(headlineOf(index, s).headline_rule).slug;
  const column = (open: boolean) =>
    lead
      .filter((s) => isOpen(headlineOf(index, s).headline_rule) === open)
      .map((s) => ({
        label: labelled ? s.label : null,
        says: saysOf(s),
        status: groupOf(s),
        text: overviewSentence(index, s),
      }));

  const partName = (s: Statement) => inlineToText(saysOf(s) ?? s.label).replace(/\.$/, '');
  const shown = lead.find((s) => {
    const status = headlineOf(index, s);
    return status.best_claim_id !== null && !isOpen(status.headline_rule);
  });
  const shownClaim = shown
    ? must(index.claims, headlineOf(index, shown).best_claim_id ?? '')
    : null;

  const discrepancies = statements.flatMap(
    (s) => index.openDiscrepanciesByStatement.get(s.id) ?? [],
  );
  const claims = new Map<string, Claim>();
  const details = statements.map((s): StatementDetail => {
    const links = index.claimLinksByStatement.get(s.id) ?? [];
    return {
      id: s.id,
      label: s.label,
      plain: plain.get(s.id) ?? null,
      isCodeName: saysOf(s) !== null,
      headline: headlineText(index, s),
      status: groupOf(s),
      formal: formalTexts(index, s),
      claims: links.map((l) => {
        const claim = must(index.claims, l.claim_id);
        claims.set(claim.id, claim);
        return claimDetail(index, claim, tier, l.match_rule);
      }),
      positions: positionLines(index, s.id),
    };
  });

  const credits = new Set<string>();
  for (const p of statements.flatMap((s) => currentPositions(index, s.id))) {
    credits.add(must(index.sources, p.source_id).name);
    credits.add(speakerName(index, p));
  }
  for (const claim of claims.values()) {
    for (const a of index.assertionsByClaim.get(claim.id) ?? []) {
      credits.add(actorName(index, a.actor_id));
    }
  }
  for (const c of [...(explanation?.citations_json ?? []), ...(outcome?.citations_json ?? [])]) {
    credits.add(c.title);
  }

  const papers = papersOf(index, problem.id);
  const news = newsOf(index, problem.id);
  const volunteers = volunteerLines(index, problem.id, news?.source_url);
  const written = [explanation ?? writtenQuestion(index, problem.id), outcome, news, ...sentences]
    .flatMap((row) => row?.created_at ?? [])
    .concat(volunteers.map(({ at }) => at));
  const { listed, answer } = withAnswer(index, problem, outcome !== null);
  if (listed?.says?.source) credits.add(listed.says.source);
  const question = questionOf(index, problem.id);
  const finding = listed ? null : buildFinding(index, problem);
  return {
    id: problem.id,
    path: problemPath(problem),
    title: problem.title,
    fields: fields.map((f) => ({ id: f.id, name: f.name })),
    caution: index.medical.has(problem.id) ? NOT_MEDICAL_ADVICE : null,
    question,
    questionNote: questionNote(index, problem.id),
    sharedQuestion: collectionQuestion(collectionOf(index, problem), problem.title),
    finding,
    listed,
    asked: listed || finding ? null : askedOf(index, main, question !== null),
    answer,
    claimedTitle: claimedTitle(
      lead.map((s) => headlineOf(index, s).headline_rule).filter((rule) => !isOpen(rule)),
    ),
    claimed: column(false),
    open: column(true),
    openFirst: opensWithOpen(index, problem),
    disproved: main !== null && answerOf(index, main) === 'disproved',
    openElsewhere: statements.some(
      (s) => !lead.includes(s) && isOpen(headlineOf(index, s).headline_rule),
    ),
    claimedElsewhere: statements.some(
      (s) => !lead.includes(s) && !isOpen(headlineOf(index, s).headline_rule),
    ),
    claimedPartly: lead.some((s) => headlineOf(index, s).headline_rule === 'H12'),
    glance:
      shown && shownClaim
        ? {
            title: `The claimed ${resultWord(index, shownClaim.id, shown.id)}${labelled ? `, for “${partName(shown)}”` : ''}.`,
            items: buildGlance(index, shownClaim),
          }
        : null,
    contested: statements.some((s) => ['H1', 'H2'].includes(headlineOf(index, s).headline_rule)),
    // The table of what each source says shows it already.
    differ: listed
      ? []
      : groupRows(index, discrepancies).map((rows) => buildDifferNote(index, rows)),
    explanation: explanation
      ? {
          note: explanationNote(index, explanation),
          body: explanation.body_json,
          citations: explanation.citations_json,
        }
      : null,
    collection: explanation ? null : collectionOf(index, problem),
    outcome: outcome ? { body: outcome.body_json, citations: outcome.citations_json } : null,
    news: news
      ? { at: news.dated, text: news.text, source: news.source_title, url: news.source_url }
      : null,
    volunteers,
    statements: details,
    lean: leanOf(index, statements),
    papers: papers.map((found) => paperLine(index, found)),
    timeline: timeline(index, problem, [...claims.values()]),
    related: relatedStatements(index, problem),
    unreachable: unreachableSources(index, statements),
    mergedFrom: (index.mergedInto.get(problem.id) ?? []).map((p) => p.id),
    credits: joinList([...credits]),
    dates: pageDates(index, problem, statements, claims.values(), papers, written),
  };
}
