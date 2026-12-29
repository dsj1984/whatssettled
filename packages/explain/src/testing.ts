import { type Dataset, emptyDataset } from '@whatssettled/core';
import type { QuestionReader } from './questions/writer.ts';
import type { Reference } from './references.ts';
import type { Draft } from './schema.ts';

// Shared by the tests. The draft is the text of the approved design mockup.

const AT = '2026-12-24T00:00:00Z';
const HASH = 'a'.repeat(64);
export const FILE_URL =
  'https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Millennium/BSD.lean';
export const WIKIPEDIA_URL = 'https://en.wikipedia.org/wiki/Birch_and_Swinnerton-Dyer_conjecture';

/** One wording of a statement, with the source record behind it. */
export function addVersion(data: Dataset, statementId: string, version: number): string {
  const record = `formal-conjectures:${statementId}`;
  const recordVersion = `${record}@${String(version).padStart(16, '0')}`;
  if (version === 1) {
    data.source_records.push({
      id: record,
      source_id: 'formal-conjectures',
      native_id: statementId,
      url: FILE_URL,
      first_seen: AT,
      last_seen: AT,
      gone_at: null,
    });
  }
  data.source_record_versions.push({
    id: recordVersion,
    source_record_id: record,
    content_hash: HASH,
    snapshot_sha256: null,
    run_id: '01MAJNNT4831CAEAMCP8HQWG02',
    title: null,
    fields_json: { references: [WIKIPEDIA_URL, 'https://www.claymath.org/'] },
    derived_from: null,
    derived_version: null,
    observed_at: AT,
  });
  const id = `${statementId}.v${version}`;
  data.statement_versions.push({
    id,
    statement_id: statementId,
    kind: 'formal',
    language: 'lean4',
    body: `: Claim${version} E`,
    norm_hash: HASH,
    lean_name: `BSD.${statementId}`,
    context_json: { commit: 'abc123', url: FILE_URL, variables: ['(E : Curve)'] },
    translates_id: null,
    source_record_version_id: recordVersion,
    license_spdx: 'Apache-2.0',
    created_at: AT,
  });
  return id;
}

/** Problems `P1` to `Pn`, each with statements `S<n>1` and `S<n>2`, featured in order. */
export function sampleData(problems = 1): Dataset {
  const data = emptyDataset();
  data.sources.push({
    id: 'formal-conjectures',
    name: 'Formal Conjectures',
    home_url: 'https://github.com/google-deepmind/formal-conjectures',
    license_spdx: 'Apache-2.0',
    license_note: null,
    attribution: 'The Formal Conjectures Authors',
    kind: 'registry',
    upstream_id: null,
    stale_after_h: 48,
    adapter_kind: 'git',
    mode: 'sweep',
    cadence: 'daily',
    state: 'live',
  });
  data.fields.push({
    id: 'mathematics',
    parent_id: null,
    name: 'Mathematics',
    scheme_code: null,
    openalex_id: null,
    tier: 'formal',
  });
  for (let n = 1; n <= problems; n += 1) {
    data.problem_fields.push({ problem_id: `P${n}`, field_id: 'mathematics' });
    data.problems.push({
      id: `P${n}`,
      slug: `problem-${n}`,
      title: `Problem ${n}`,
      lifecycle: 'active',
      successor_id: null,
      featured_rank: n,
      created_at: AT,
    });
    for (const [index, label] of ['Counting part', 'Full formula'].entries()) {
      const id = `S${n}${index + 1}`;
      data.statements.push({
        id,
        problem_id: `P${n}`,
        role: 'main',
        label,
        sort: index,
        lifecycle: 'active',
        successor_id: null,
      });
      addVersion(data, id, 1);
    }
  }
  return data;
}

/** States a problem in words only, as the sources of other fields do. */
export function putInWords(data: Dataset, problemId: string): void {
  const ids = new Set(
    data.statements.filter((row) => row.problem_id === problemId).map((row) => row.id),
  );
  for (const version of data.statement_versions) {
    if (!ids.has(version.statement_id)) continue;
    Object.assign(version, {
      kind: 'natural',
      language: 'en',
      body: `What is ${version.statement_id}?`,
      lean_name: null,
      context_json: {
        facts: [
          { name: 'Year', value: '1977' },
          { name: 'More about it', value: 'Wikipedia', url: WIKIPEDIA_URL },
        ],
      },
    });
  }
}

/** Known by title only, as the problems of the science lists of Left to Solve are. */
export function pose(data: Dataset, problemId: string): void {
  putInWords(data, problemId);
  const ids = new Set(
    data.statements.filter((row) => row.problem_id === problemId).map((row) => row.id),
  );
  for (const version of data.statement_versions) {
    if (!ids.has(version.statement_id)) continue;
    const old = version.source_record_version_id;
    const row = data.source_record_versions.find(({ id }) => id === old);
    const id = `left-to-solve-science:${version.statement_id}@1`;
    if (row) row.id = id;
    Object.assign(version, { body: null, source_record_version_id: id });
  }
}

export function goodDraft(problem = 1): Draft {
  const cites = ['wikipedia'];
  return {
    one_line: {
      text: 'Can simple counting tell you how many fraction solutions an equation like $y^2 = x^3 - x + 1$ has?',
      cites: ['formal'],
    },
    what_is_asked: [
      {
        text: 'Take the equation $y^2 = x^3 - x + 1$. The pair $x = 3$, $y = 5$ works, because 25 = 27 − 3 + 1. Mathematicians want every pair of whole numbers or fractions that works. Equations of this type are called elliptic curves. Some have finitely many such pairs and some have infinitely many.',
        cites: ['formal'],
      },
      {
        text: 'Finding the pairs directly is hard. Counting is easier: use remainders after dividing by 2, by 3, by 5 and so on, and count how many pairs work each time. In the early 1960s, Peter Swinnerton-Dyer did this on a Cambridge computer.',
        cites,
      },
      {
        text: 'The conjecture says the counts, combined into one function, reveal the size of the full set of solutions. The **counting part** says they reveal how many independent solutions generate all the rest.',
        cites,
      },
    ],
    why_it_matters: [
      {
        text: 'It links two things that look unrelated: solving an equation exactly, and counting remainders. It would also answer an old question about triangles. Which whole numbers can be the area of a right triangle whose sides are all fractions? The conjecture gives a quick test.',
        cites,
      },
      {
        text: 'The Clay Mathematics Institute named it one of seven Millennium Prize Problems in 2000, with a prize of 1 million US dollars.',
        cites,
      },
    ],
    real_world: {
      kind: 'indirect',
      text: [
        {
          text: 'Elliptic curves protect web traffic and Bitcoin. That protection rests on a different hard problem, so we know of no security system that this answer would break or improve. The value is in mathematics itself.',
          cites,
        },
      ],
    },
    parts: [
      {
        statement_id: `S${problem}1`,
        plain: {
          text: 'Counting remainders reveals how many independent solutions a curve has.',
          cites: ['formal'],
        },
      },
      {
        statement_id: `S${problem}2`,
        plain: {
          text: 'The counts also predict one exact number, built from other features of the curve.',
          cites: ['formal'],
        },
      },
    ],
    terms: [
      {
        term: 'Elliptic curve',
        meaning: 'An equation of the form $y^2 = x^3 + ax + b$, with a few exceptions.',
      },
    ],
  };
}

export const ARTICLE: Reference = {
  origin: 'wikipedia',
  title: 'Wikipedia: Birch and Swinnerton-Dyer conjecture',
  url: WIKIPEDIA_URL,
  revision: '1234',
  text: 'An article about elliptic curves.',
};

export function fakeReader(changes: Partial<QuestionReader> = {}): QuestionReader {
  return {
    read: async () => ARTICLE,
    readSourceFile: async () => 'def Claim1 := True',
    readArticle: async () => 'An article about elliptic curves.',
    readAsked: async () => 'Is every such curve modular?',
    linksIn: async () => [],
    readPosed: async () => 'Is every such curve modular?',
    ...changes,
  };
}
