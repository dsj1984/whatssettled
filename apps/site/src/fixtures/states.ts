import type { Dataset } from '@whatssettled/core';
import type { Check } from './builder.ts';
import { sampleBuilder } from './sample.ts';

// Invented problems, one for each state that the real sample does not reach.
// Tests use them. They are never published.

const EXAMPLE = 'https://example.org';

export function buildStates(): Dataset {
  const b = sampleBuilder();
  b.source({
    id: 'example-registry',
    name: 'Example Registry',
    home_url: EXAMPLE,
    kind: 'registry',
    state: 'degraded',
  });
  b.actor('example-lab', 'Example Lab', 'organization');
  b.actor('other-lab', 'Other Lab', 'organization');
  b.actor('example-expert', 'Ada Example', 'person');
  b.actor('example-journal', 'Example Journal', 'organization');

  b.problem({
    id: 'P900',
    title: 'Example: two checked claims with opposite results',
    fields: ['mathematics/number-theory'],
    statements: [
      {
        id: 'S900',
        label: 'The whole question',
      },
    ],
  });
  b.claim({
    id: 'C900',
    title: 'An example proof',
    by: 'example-lab',
    on: '2026-11-01',
    url: `${EXAMPLE}/proof`,
    about: [{ statement: 'S900', effect: 'proves' }],
    evidence: [{ kind: 'lean_proof', url: `${EXAMPLE}/proof.lean` }],
    checks: [
      ['machine_checked', 'passed', 'example-lab', `${EXAMPLE}/log`, '2026-11-01'],
      ['human_reviewed', 'no_issue_found', 'example-expert', `${EXAMPLE}/review`, '2026-11-09'],
      ['human_reviewed', 'issue_found', 'other-lab', `${EXAMPLE}/objection`, '2026-11-10'],
    ],
  });
  b.claim({
    id: 'C901',
    title: 'An example disproof',
    by: 'other-lab',
    on: '2026-11-02',
    url: `${EXAMPLE}/disproof`,
    about: [{ statement: 'S900', effect: 'disproves' }],
    checks: [['machine_checked', 'passed', 'other-lab', `${EXAMPLE}/log-2`, '2026-11-02']],
  });

  b.problem({
    id: 'P901',
    title: 'Example: accepted by a journal, with a name like Erdős',
    fields: ['mathematics/number-theory'],
    statements: [
      {
        id: 'S901',
        label: 'The whole question',
      },
    ],
  });
  b.claim({
    id: 'C902',
    title: 'An accepted proof',
    by: 'example-lab',
    on: '2026-10-01',
    url: `${EXAMPLE}/accepted`,
    about: [{ statement: 'S901', effect: 'proves' }],
    evidence: [{ kind: 'paper', url: `${EXAMPLE}/accepted.pdf` }],
    checks: [
      ['community_accepted', 'accepted', 'example-journal', `${EXAMPLE}/issue`, '2026-12-01'],
    ],
  });

  b.problem({
    id: 'P902',
    title: 'Example: a claim that was withdrawn',
    fields: ['mathematics/number-theory'],
    statements: [
      {
        id: 'S902',
        label: 'The whole question',
      },
    ],
  });
  b.claim({
    id: 'C903',
    title: 'A withdrawn proof',
    by: 'example-lab',
    on: '2026-09-01',
    url: `${EXAMPLE}/withdrawn`,
    about: [{ statement: 'S902', effect: 'proves' }],
    checks: [['claimed', 'withdrawn', 'example-lab', `${EXAMPLE}/notice`, '2026-09-20']],
  });

  b.problem({
    id: 'P903',
    title: 'Example: no claims, a source that stopped answering, and <b>odd</b> characters',
    fields: ['mathematics/number-theory'],
    statements: [
      {
        id: 'S903',
        label: 'The whole question',
        lean: { name: 'Example.unclaimed', file: `${EXAMPLE}/a.lean`, body: 'theorem x : 1 < 2' },
      },
    ],
  });
  b.position({
    statement: 'S903',
    source: 'example-registry',
    value: 'open',
    word: 'open',
    url: `${EXAMPLE}/903`,
  });
  b.problem({
    id: 'P904',
    title: 'Example: a duplicate of the problem above',
    fields: ['mathematics/number-theory'],
    mergedInto: 'P903',
    statements: [],
  });

  b.problem({
    id: 'P906',
    title: 'Example: a proof that somebody else checked only in part',
    fields: ['mathematics/number-theory'],
    statements: [{ id: 'S907', label: 'The whole question' }],
  });
  b.claim({
    id: 'C906',
    title: 'A proof with a checked core',
    by: 'example-lab',
    on: '2026-11-20',
    url: `${EXAMPLE}/core`,
    about: [{ statement: 'S907', effect: 'proves' }],
    evidence: [{ kind: 'lean_proof', url: `${EXAMPLE}/core.lean` }],
    checks: [['machine_checked', 'partial', 'other-lab', `${EXAMPLE}/check`, '2026-11-29']],
  });

  b.problem({
    id: 'P905',
    title: 'Example: a proof that one source counts and another has yet to read',
    fields: ['mathematics/number-theory'],
    statements: [
      { id: 'S905', label: 'The whole question' },
      { id: 'S906', label: 'Variant: larger numbers', role: 'variant' },
    ],
  });
  const unread = b.position({
    statement: 'S905',
    source: 'example-registry',
    value: 'claimed',
    word: 'open (Lean)',
    url: `${EXAMPLE}/905`,
  });
  const counted = b.position({
    statement: 'S905',
    source: 'formal-conjectures',
    value: 'proved',
    word: 'research solved',
    url: `${EXAMPLE}/fc/905`,
  });
  b.disagreement('review_pending', 'S905', unread, counted, '2026-12-02');
  b.position({
    statement: 'S906',
    source: 'example-registry',
    value: 'claimed',
    word: 'open (Lean)',
    url: `${EXAMPLE}/906`,
  });

  // Two sources that agree with each other against a third, and more parts than
  // fit on the first screen.
  b.problem({
    id: 'P920',
    title: 'Example: many parts, and two sources against one',
    fields: ['mathematics/number-theory'],
    statements: Array.from({ length: 7 }, (_, i) => ({
      id: `S92${i}`,
      label: `Case ${i + 1}`,
      lean: { name: `Example.case${i}`, file: `${EXAMPLE}/cases.lean`, body: ' : 1 < 2' },
    })),
  });
  for (let i = 1; i < 7; i += 1) {
    b.position({
      statement: `S92${i}`,
      source: 'formal-conjectures',
      value: 'open',
      word: 'open',
      url: `${EXAMPLE}/cases`,
    });
  }
  const [registry, formal, solved] = [
    ['example-registry', 'open'] as const,
    ['formal-conjectures', 'open'] as const,
    ['left-to-solve', 'solved_unspecified'] as const,
  ].map(([source, value]) =>
    b.position({
      statement: 'S920',
      source,
      value,
      word: value === 'open' ? 'open' : 'solved',
      url: `${EXAMPLE}/${source}/920`,
    }),
  );
  if (registry && formal && solved) {
    b.disagreement('position_conflict', 'S920', registry, solved, '2026-12-04');
    b.disagreement('position_conflict', 'S920', formal, solved, '2026-12-03');
  }

  // One claim for each step of evidence that the examples above leave out.
  const log = `${EXAMPLE}/log`;
  const outside: Check[] = [['replicated', 'passed', 'other-lab', log, '2026-11-02']];
  const own: Check[] = [['machine_checked', 'passed', 'example-lab', log, '2026-11-01']];
  const read: Check[] = [
    ['human_reviewed', 'no_issue_found', 'example-expert', `${EXAMPLE}/review`, '2026-11-09'],
  ];
  const steps: { name: string; checks: Check[]; isPublic: boolean }[] = [
    { name: 'checked and read', checks: [...outside, ...read], isPublic: true },
    { name: 'read by an expert', checks: read, isPublic: true },
    { name: 'checked by its authors', checks: own, isPublic: true },
    { name: 'public and unchecked', checks: [], isPublic: true },
    { name: 'not public', checks: [], isPublic: false },
  ];
  steps.forEach(({ name, checks, isPublic }, i) => {
    b.problem({
      id: `P${910 + i}`,
      title: `Example: ${name}`,
      fields: ['mathematics/number-theory'],
      statements: [{ id: `S${910 + i}`, label: 'The whole question' }],
    });
    b.claim({
      id: `C${910 + i}`,
      title: `A proof that is ${name}`,
      by: 'example-lab',
      on: '2026-11-01',
      url: `${EXAMPLE}/${910 + i}`,
      about: [{ statement: `S${910 + i}`, effect: 'proves' }],
      evidence: isPublic ? [{ kind: 'paper', url: `${EXAMPLE}/${910 + i}.pdf` }] : [],
      checks,
    });
  });

  // Enough stale copies to be folded into one line, and enough problems for two pages.
  for (let i = 0; i < 60; i += 1) {
    const statement = `S${1000 + i}`;
    b.problem({
      id: `P${1000 + i}`,
      title: `Example: numbered problem ${i + 1}`,
      fields: ['mathematics/number-theory'],
      statements: [
        {
          id: statement,
          label: 'The whole question',
        },
      ],
    });
    const upstream = b.position({
      statement,
      source: 'formal-conjectures',
      value: 'proved',
      word: 'research solved',
      url: `${EXAMPLE}/fc/${i}`,
    });
    if (i >= 55) continue;
    const copy = b.position({
      statement,
      source: 'left-to-solve',
      value: 'open',
      word: 'open',
      url: `${EXAMPLE}/lts/${i}`,
      copies: upstream,
      version: 'abc1234',
    });
    b.disagreement('stale_copy', statement, copy, upstream, '2026-12-01');
  }

  return b.build();
}
