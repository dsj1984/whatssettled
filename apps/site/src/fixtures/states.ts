import type { Dataset, JsonObject } from '@whatssettled/core';
import type { Check, DatasetBuilder, Repeat } from './builder.ts';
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
  b.run('example-registry', 'held');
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

  // A registry that lists a proof without naming its author, and two other
  // registries that have missed it.
  b.problem({
    id: 'P921',
    title: 'Example: a checked proof with no named author',
    fields: ['mathematics/number-theory'],
    statements: [
      { id: 'S930', label: 'Main statement' },
      { id: 'S931', label: 'Variant: larger numbers', role: 'variant' },
    ],
  });
  const unnamed = b.claim({
    id: 'C930',
    title: 'A registered proof',
    by: null,
    reportedBy: 'other-lab',
    on: '2026-12-04',
    url: `${EXAMPLE}/registered`,
    about: [
      { statement: 'S930', effect: 'proves' },
      { statement: 'S931', effect: 'proves' },
    ],
    evidence: [
      { kind: 'lean_proof', url: `${EXAMPLE}/registered.lean` },
      { kind: 'paper', url: 'https://arxiv.org/pdf/2612.90005v2' },
    ],
    checks: [
      ['formalized', 'full_proof', 'other-lab', `${EXAMPLE}/registered`, '2026-12-04'],
      ['machine_checked', 'passed', 'other-lab', `${EXAMPLE}/registered/log`, '2026-12-04'],
    ],
  });
  for (const statement of ['S930', 'S931']) {
    for (const [source, value, word] of [
      ['formal-conjectures', 'open', 'research open'],
      ['left-to-solve', 'claimed', 'open, claimed'],
    ] as const) {
      const missed = b.position({
        statement,
        source,
        value,
        word,
        url: `${EXAMPLE}/${source}/921`,
      });
      b.disagreement('evidence_ahead', statement, missed, unnamed, '2026-12-05');
    }
  }

  // People who registered or wrote down a proof, which may be somebody else's.
  for (const [n, role] of [
    [2, 'submitter'],
    [3, 'formalizer'],
  ] as const) {
    b.problem({
      id: `P92${n}`,
      title: `Example: a proof registered by a ${role}`,
      fields: ['mathematics/number-theory'],
      statements: [{ id: `S93${n}`, label: 'The whole question' }],
    });
    b.claim({
      id: `C93${n}`,
      title: 'A registered proof',
      by: 'example-expert',
      role,
      reportedBy: 'other-lab',
      on: '2026-12-04',
      url: `${EXAMPLE}/registered/${n}`,
      about: [{ statement: `S93${n}`, effect: 'proves' }],
      evidence: [{ kind: 'lean_proof', url: `${EXAMPLE}/registered/${n}.lean` }],
      checks: [
        ['formalized', 'full_proof', 'other-lab', `${EXAMPLE}/registered/${n}`, '2026-12-04'],
      ],
    });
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

  b.source({ id: 'arxiv', name: 'arXiv', home_url: 'https://arxiv.org', kind: 'index' });
  b.problem({
    id: 'P930',
    title: 'Example: new papers, and no claim on record',
    fields: ['mathematics/number-theory'],
    statements: [
      { id: 'S980', label: 'The whole question' },
      { id: 'S981', label: 'Variant: larger numbers', role: 'variant' },
      { id: 'S982', label: 'Variant: finite graphs', role: 'variant' },
    ],
  });
  const problem_id = 'P930';
  b.paper('2612.90001', 'A paper that gives the number', { problem_id, match_rule: 'number' });
  b.paper('2612.90002', 'A proof for $n \\ge 3$ -- and <b>more</b>', {
    problem_id,
    says: 'settles',
    statement_ids_json: ['S980'],
    quote: 'We prove the conjecture for $\\undefinedmacro{n}$.',
  });
  b.paper(
    '2612.90003',
    'A paper that was withdrawn',
    { problem_id, says: 'settles', statement_ids_json: ['S981'], quote: 'We prove it.' },
    { withdrawn: true },
  );
  b.paper('2612.90004', 'A proof under an assumption', {
    problem_id,
    says: 'settles',
    conditional: true,
    statement_ids_json: ['S981'],
    quote: 'Assuming more, we prove it.',
  });
  b.source({
    id: 'example-blog',
    name: 'Example blog',
    home_url: 'https://example.org/blog',
    kind: 'reference',
  });
  b.paper(
    '2612.90006',
    'What happened this week',
    { problem_id, says: 'settles', statement_ids_json: ['S982'], quote: 'They proved it.' },
    {
      kind: 'post',
      source_id: 'example-blog',
      authors_json: ['Example blog'],
      url: 'https://example.org/blog/this-week',
      version_date: '2026-12-18',
    },
  );
  // Already the evidence of a claim, so its page does not call it new.
  b.paper('2612.90005', 'An accepted proof', { problem_id: 'P921', says: 'about', quote: 'x' });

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

  addFindings(b);
  addViews(b);
  addListed(b);
  addQuestions(b);
  addApprovals(b);
  addResults(b);
  addSettled(b);
  addVerdicts(b);
  addTopic(b);
  addDiseases(b);
  addWaits(b);
  addShares(b);
  addAiAnswers(b);
  return b.build();
}

/** Invented studies, one for each headline a finding can have. */
function addFindings(b: DatasetBuilder): void {
  b.field('psychology', 'Psychology', null, null, 'empirical');
  b.field('psychology/social-psychology', 'Social psychology', null, 'psychology', 'empirical');
  b.field('medicine', 'Medicine', null, null, 'empirical', 'fields/27');
  const study = (by: string, result: Repeat['result'], more: Partial<Repeat> = {}): Repeat => ({
    repeat: 'replicated',
    by,
    title: `Another look, by ${by}`,
    result,
    shares_authors: false,
    ...more,
  });
  const same = { repeat: 'reproduced' } as const;
  const findings: { name: string; repeats: Repeat[]; checks?: Check[]; field?: string }[] = [
    {
      name: 'taken back by its publisher',
      repeats: [study('Lee (2021)', 'failed')],
      checks: [['retracted', 'retracted', 'example-journal', `${EXAMPLE}/notice`, '2022-05-01']],
    },
    {
      name: 'with repeats that differ',
      repeats: [study('Ito (2021)', 'passed'), study('Roy (2021)', 'failed')],
    },
    {
      name: 'that was not found again',
      repeats: [study('Diaz (2021)', 'failed', { title: 'No trace of the awe effect' })],
    },
    { name: 'that was found again', repeats: [study('Khan (2021)', 'passed')] },
    { name: 'found again in part', repeats: [study('Olsen (2021)', 'partial')] },
    { name: 'with problems in the data', repeats: [study('Novak (2021)', 'partial', same)] },
    { name: 'whose data holds up', repeats: [study('Silva (2021)', 'passed', same)] },
    {
      name: 'repeated by its own authors',
      repeats: [study('Example (2021)', 'passed', { shares_authors: true })],
    },
    {
      name: 'without a clear result',
      repeats: [study('Weber (2021)', null, { shares_authors: null })],
    },
    {
      name: 'about health',
      repeats: [study('Mori (2021)', 'failed')],
      field: 'medicine',
    },
    {
      name: 'whose repeat was retracted',
      repeats: [
        study('Vogel (2021)', 'failed', {
          notice: { value: 'retracted', on: '2024-03-04', url: `${EXAMPLE}/notice` },
        }),
      ],
    },
  ];
  findings.forEach(({ name, repeats, checks = [], field = 'psychology/social-psychology' }, i) => {
    const number = 940 + i;
    const author = `Example et al. (${2000 + i})`;
    b.actor(`study-${number}`, author, 'team');
    b.problem({
      id: `P${number}`,
      title: `Example: a finding ${name}`,
      fields: [field],
      aliases: [[author, 'name']],
      statements: [
        { id: `S${number}`, label: 'The finding', finding: `People do something ${name}.` },
      ],
    });
    b.claim({
      id: `C${number}`,
      title: `A finding ${name}`,
      by: `study-${number}`,
      on: String(2000 + i),
      url: `${EXAMPLE}/${number}`,
      about: [{ statement: `S${number}`, effect: 'reports' }],
      evidence: repeats.map((repeat, n) => ({
        kind: 'paper',
        url: `${EXAMPLE}/${number}/repeat-${n + 1}`,
        repeat,
      })),
      checks,
    });
  });
  // Nothing writes one for medicine. If something ever does, it must not show.
  b.data.questions.push({
    problem_id: 'P949',
    language: 'en',
    text: 'Does this treatment work?',
    based_on_json: ['S949.v1'],
    state: 'ai_checked',
    model: 'claude-opus-5-6',
    prompt_version: 'sample',
    created_at: '2026-12-23T05:17:00Z',
  });
}

/** Invented schemes and periods, one for each headline that rests on what sources say. */
function addViews(b: DatasetBuilder): void {
  b.field('cryptography', 'Cryptography', null, null, 'security');
  b.field('archeology', 'Archeology', null, null, 'interpretive');
  const sources = {
    zoo: 'Example attack list',
    lab: 'Example lab',
    north: 'Northern agency',
    south: 'Southern agency',
    first: 'Example (1998)',
    second: 'Sample (2011)',
  };
  for (const [id, name] of Object.entries(sources)) {
    b.source({ id: `example-${id}`, name, home_url: `${EXAMPLE}/${id}`, kind: 'index' });
  }
  type View = [source: keyof typeof sources, value: string, word: string];
  const schemes: [name: string, ...View[]][] = [
    ['that is broken', ['zoo', 'broken', 'broken'], ['lab', 'no_attack_listed', 'no finding']],
    ['broken in part', ['zoo', 'partly_broken', 'broken for 2 of 6 parameter sets']],
    ['with a weakness', ['lab', 'attack_reported', '1 confirmed design finding']],
    ['from before quantum computers', ['zoo', 'quantum_broken', 'not safe']],
    [
      'on which agencies differ',
      ['north', 'approved', 'approved'],
      ['south', 'not_approved', 'no'],
    ],
    ['that agencies approve', ['north', 'approved', 'approved'], ['south', 'approved', 'yes']],
    ['with mistakes in its code', ['lab', 'flaws_reported', '3 findings']],
    ['without a known attack', ['zoo', 'no_attack_listed', 'no security flag']],
  ];
  const periods: [name: string, ...View[]][] = [
    [
      'dated in two ways',
      ['first', 'argued', '2670 BC to 2181 BC'],
      ['second', 'argued', '2575 BC to 2134 BC'],
    ],
    [
      'dated in one way',
      ['first', 'argued', 'AD 265 to AD 316'],
      ['second', 'argued', 'AD 265 to AD 316'],
    ],
    ['that one source dates', ['first', 'argued', '1450 BC to 1400 BC']],
    ['with a view and no dates', ['first', 'argued', 'trade and not conquest']],
  ];
  const questions: [name: string, ...View[]][] = [
    ['about ciphers that a paper asks', ['zoo', 'stated_open', 'an open problem']],
  ];
  const pages = [
    ...schemes.map((entry) => ['cryptography', 'a scheme', entry] as const),
    ...periods.map((entry) => ['archeology', 'a period', entry] as const),
    ...questions.map((entry) => ['cryptography', 'a question', entry] as const),
  ];
  pages.forEach(([field, kind, [name, ...views]], i) => {
    const id = 1100 + i;
    b.problem({
      id: `P${id}`,
      title: `Example: ${kind} ${name}`,
      fields: [field],
      statements: [{ id: `S${id}`, label: 'The question', finding: `About ${kind} ${name}.` }],
    });
    for (const [source, value, word] of views) {
      const url = `${EXAMPLE}/${source}/${id}`;
      b.position({ statement: `S${id}`, source: `example-${source}`, value, word, url });
    }
  });
}

/** Invented planets, one for each headline that rests on what lists say. */
function addListed(b: DatasetBuilder): void {
  b.field('physics', 'Physics', null, null, 'empirical');
  for (const [id, name] of [
    ['list-one', 'Example list one'],
    ['list-two', 'Example list two'],
  ] as const) {
    b.source({ id, name, home_url: `${EXAMPLE}/${id}`, kind: 'registry' });
  }
  b.actor('sky-group', 'Example sky group', 'team');
  type Said = [source: 'list-one' | 'list-two', value: string, word: string, saidBy?: string];
  const things: { name: string; said: Said[] }[] = [
    {
      name: 'that two lists see differently',
      said: [
        ['list-one', 'confirmed', 'Confirmed planet'],
        ['list-two', 'refuted', 'False positive', 'sky-group'],
      ],
    },
    { name: 'that a list confirms', said: [['list-one', 'confirmed', 'Confirmed planet']] },
    { name: 'that was refuted', said: [['list-one', 'refuted', 'False positive']] },
    { name: 'that was taken back', said: [['list-one', 'retracted', 'Withdrawn']] },
    { name: 'nobody could find again', said: [['list-one', 'not_replicated', 'Not recovered']] },
    { name: 'in dispute', said: [['list-one', 'disputed', 'Controversial']] },
    { name: 'rated by experts', said: [['list-one', 'assessed_high', 'very high confidence']] },
    { name: 'that waits for a check', said: [['list-one', 'candidate', 'Candidate']] },
  ];
  things.forEach(({ name, said }, i) => {
    const number = 1200 + i;
    b.problem({
      id: `P${number}`,
      title: `Example: a planet ${name}`,
      fields: ['physics'],
      statements: [
        {
          id: `S${number}`,
          label: 'The planet',
          finding: `A planet ${name} goes around an example star.`,
          facts: [
            { name: 'Days in its year', value: '9.64' },
            { name: 'First paper', value: 'Example et al. (2004)', url: `${EXAMPLE}/${number}` },
          ],
        },
      ],
    });
    const positions = said.map(([source, value, word, saidBy]) =>
      b.position({
        statement: `S${number}`,
        source,
        value,
        word,
        url: `${EXAMPLE}/${source}/${number}`,
        ...(saidBy ? { saidBy, on: '2024-05-06' } : {}),
      }),
    );
    if (said.some(([, value]) => value === 'retracted')) {
      b.claim({
        id: `C${number}`,
        title: `A paper about a planet ${name}`,
        by: 'sky-group',
        on: '2004',
        url: `${EXAMPLE}/${number}`,
        about: [{ statement: `S${number}`, effect: 'reports' }],
        checks: [['retracted', 'retracted', 'example-journal', `${EXAMPLE}/notice`, '2022-05-01']],
      });
    }
    const [left, right] = positions;
    if (left && right) {
      b.disagreement('position_conflict', `S${number}`, left, right, '2026-12-23');
    }
  });
}

/** A page about a whole family of animals, with the names in doubt listed on it. */
function addTopic(b: DatasetBuilder): void {
  b.problem({
    id: 'P1400',
    title: 'Example: which species of an example family are settled?',
    fields: ['physics'],
    statements: [
      {
        id: 'S1400',
        label: 'The species',
        finding: null,
        facts: [{ name: 'Accepted species', value: '40' }],
        topic: {
          title: 'Names in doubt',
          note: 'The accepted species are not listed here.',
          base: `${EXAMPLE}/species/`,
          findable: true,
          lists: [
            {
              name: 'Nobody can tell what it is: 2 names',
              entries: [
                { name: 'Exemplum primum', at: '1' },
                { name: 'Exemplum secundum', text: 'Described from one tooth.', at: '2' },
              ],
            },
            { name: 'Under study: 1 name', entries: [{ name: 'Exemplum tertium' }] },
          ],
        },
      },
    ],
  });
  b.position({
    statement: 'S1400',
    source: 'list-one',
    value: 'partly_settled',
    word: '40 species accepted, 3 names in doubt',
    url: `${EXAMPLE}/list-one/1400`,
  });

  // The same, where a proof would settle each entry.
  b.problem({
    id: 'P1401',
    title: 'Example: do the programs of an example collection always stop?',
    fields: ['mathematics/number-theory'],
    statements: [
      {
        id: 'S1401',
        label: 'The question',
        finding: null,
        topic: {
          title: 'The answer for each program',
          lists: [
            { name: 'Always stop: 1', entries: [{ name: 'countdown' }] },
            { name: 'No answer: 1', entries: [{ name: 'collatz' }] },
          ],
        },
      },
    ],
  });
  b.position({
    statement: 'S1401',
    source: 'list-one',
    value: 'partly_settled',
    word: '1 of 2 answered with a checked proof',
    url: `${EXAMPLE}/list-one/1401`,
  });
}

/** What a health agency says about invented diseases, and whether one has a medicine. */
function addDiseases(b: DatasetBuilder): void {
  for (const [id, name] of [
    ['medlineplus', 'Example health agency'],
    ['orphanet', 'Example list of rare diseases'],
  ] as const) {
    b.source({ id, name, home_url: `${EXAMPLE}/${id}`, kind: 'registry' });
  }
  const diseases = [
    ['that nobody catches any more', 'medlineplus', 'solved_unspecified', 'Eradicated in 1980.'],
    ['with a cure', 'medlineplus', 'confirmed', 'Example medicine can cure it.'],
    ['with a cure for some', 'medlineplus', 'mixed', 'It can be cured when it is found early.'],
    ['without a cure', 'medlineplus', 'stated_open', 'There is no cure.'],
    ['that goes away', 'medlineplus', 'candidate', 'Most people get better in a week.'],
    ['with a treatment', 'medlineplus', 'reported', 'Treatment is with example medicine.'],
    ['with an approved medicine', 'orphanet', 'confirmed', 'Approved'],
    ['without an approved medicine', 'orphanet', 'stated_open', 'None found'],
  ] as const;
  diseases.forEach(([name, source, value, word], i) => {
    const id = `S${1410 + i}`;
    const url = `${EXAMPLE}/${id}`;
    const from = { source: 'Example health agency', url };
    b.problem({
      id: `P${1410 + i}`,
      title: `Example: a disease ${name}`,
      fields: ['physics'],
      statements: [
        {
          id,
          label: 'The cure',
          finding: null,
          answers: [
            { question: 'Is the cause known?', kind: 'yes', answer: 'Yes.', ...from },
            { question: 'Can it be prevented?', kind: 'no', answer: 'No.', ...from },
            { question: 'Can it be treated?', kind: 'partly', answer: 'In part.', ...from },
            {
              question: 'Can it be cured?',
              kind: 'unknown',
              answer: 'See above.',
              quote: word,
              ...from,
            },
          ],
        },
      ],
    });
    b.position({ statement: id, source, value, word, url });
  });
}

/** What reviews, panels and offices say. The rules know them by the IDs of real sources. */
function addVerdicts(b: DatasetBuilder): void {
  for (const [id, name] of [
    ['policy-reviews', 'Example review'],
    ['community-guide', 'Example panel'],
    ['crypto-status', 'Example office'],
    ['earth-answers', 'Example survey'],
  ] as const) {
    b.source({ id, name, home_url: `${EXAMPLE}/${id}`, kind: 'registry' });
  }
  const verdicts = [
    ['that a review supports', 'policy-reviews', 'confirmed', 'effective'],
    ['with weak support', 'policy-reviews', 'candidate', 'moderate evidence'],
    ['with too few studies', 'policy-reviews', 'stated_open', 'very uncertain'],
    ['that a panel recommends', 'community-guide', 'confirmed', 'Recommended'],
    ['that a panel advises against', 'community-guide', 'not_replicated', 'Recommended against'],
    ['that an office approved', 'crypto-status', 'confirmed', 'authorised'],
    ['that an office rejected', 'crypto-status', 'refuted', 'non-authorised'],
    ['that a panel weakly recommends', 'community-guide', 'candidate', 'Weak for'],
    ['that a panel weakly advises against', 'community-guide', 'disputed', 'Weak against'],
    ['that a review doubts', 'policy-reviews', 'unlikely', 'unlikely to help'],
    ['without a clear effect', 'policy-reviews', 'inconclusive', 'no significant effect'],
    ['that a survey denies', 'earth-answers', 'not_replicated', 'No'],
  ] as const;
  verdicts.forEach(([name, source, value, word], i) => {
    const id = `S${1280 + i}`;
    b.problem({
      id: `P${1280 + i}`,
      title: `Example: a measure ${name}`,
      fields: ['physics'],
      statements: [{ id, label: 'The question', finding: `Does a measure ${name} work?` }],
    });
    b.position({ statement: id, source, value, word, url: `${EXAMPLE}/${id}` });
  });
}

/** Invented questions outside mathematics that a reference work calls settled or open, or a prize honors. */
function addSettled(b: DatasetBuilder): void {
  const questions = [
    ['physics', 'a puzzle that was solved', 'solved_unspecified', 'solved, 1968–2001'],
    ['physics', 'a theory that was given up', 'discarded', 'discarded'],
    ['computer-science', 'a solved game', 'solved_unspecified', 'strongly solved, 1995'],
    ['archeology', 'a script that was read', 'solved_unspecified', 'deciphered, 1952'],
    ['physics', 'a discovery with a prize', 'awarded', 'for the discovery of an example'],
    ['physics', 'an unsolved puzzle', 'stated_open', 'unsolved'],
    ['computer-science', 'a game nobody has solved', 'stated_open', 'unsolved'],
    ['archeology', 'a script that nobody can read', 'stated_open', 'undeciphered'],
  ] as const;
  questions.forEach(([field, name, value, word], i) => {
    const id = `S${1260 + i}`;
    b.problem({
      id: `P${1260 + i}`,
      title: `Example: ${name}`,
      fields: [field],
      statements: [{ id, label: 'The question', finding: `About ${name}.` }],
    });
    b.position({ statement: id, source: 'list-one', value, word, url: `${EXAMPLE}/${id}` });
  });
}

/** Invented drugs, one for each thing a regulator can say about an early approval. */
function addApprovals(b: DatasetBuilder): void {
  b.source({
    id: 'regulator',
    name: 'Example regulator',
    home_url: `${EXAMPLE}/drugs`,
    kind: 'registry',
  });
  const drugs = [
    ['approved_early', 'Ongoing', 'Planned end of the required trials', '2029-06-30'],
    ['benefit_verified', 'Verified', 'Full approval', '2024-03-01'],
    ['approval_withdrawn', 'Withdrawn', 'Withdrawn', '2024-03-01'],
  ] as const;
  drugs.forEach(([value, word, name, date], i) => {
    const number = 1220 + i;
    b.problem({
      id: `P${number}`,
      title: `Exampline ${i + 1}, approved early in 2021: “an example disease”`,
      fields: ['medicine'],
      statements: [
        {
          id: `S${number}`,
          label: 'The approval',
          finding: `The regulator approved Exampline ${i + 1} early for this use: “an example disease in adults”`,
          facts: [
            { name: 'Early approval', value: '2021-02-03' },
            { name, value: date },
          ],
        },
      ],
    });
    b.position({
      statement: `S${number}`,
      source: 'regulator',
      value,
      word,
      url: `${EXAMPLE}/drugs/${number}`,
      on: value === 'approved_early' ? '2021-02-03' : date,
    });
  });
}

/** Invented questions from lists that open a page of their own, with formulas and without. */
function addQuestions(b: DatasetBuilder): void {
  const questions = [
    {
      number: 1240,
      name: 'a question with formulas',
      finding:
        'Is every $x \\in \\mathbb{R}$ the root of an example? Let\n\n \\begin{equation}\n \\mathcal N(x) := \\sum_{n\\ge1} \\frac{\\sqrt{x}}{n^2}.\n\\tag{1}\n\\end{equation} \nEq. (1) is where to start.',
    },
    { number: 1241, name: 'a question that we may not copy', finding: null },
  ];
  for (const { number, name, finding } of questions) {
    b.problem({
      id: `P${number}`,
      title: `Example: ${name}`,
      fields: ['mathematics/number-theory'],
      statements: [
        {
          id: `S${number}`,
          label: 'The question',
          finding,
          facts: [{ name: 'Last edited there', value: '2026-12-01' }],
        },
      ],
    });
    b.position({
      statement: `S${number}`,
      source: 'list-one',
      value: number === 1240 ? 'claimed' : 'stated_open',
      word: number === 1240 ? 'Claimed solved' : 'Open',
      url: `${EXAMPLE}/list-one/${number}`,
      ownPage: true,
    });
  }
}

/** Invented scores and papers, one for each headline that a computed result can have. */
function addResults(b: DatasetBuilder): void {
  b.field('computer-science', 'Computer science', null, null, 'computational');
  const check = (by: string, result: Repeat['result'], more: Partial<Repeat> = {}): Repeat => ({
    repeat: 'reproduced',
    by,
    title: `A run by ${by}`,
    result,
    shares_authors: false,
    ...more,
  });
  const results: { name: string; repeats: Repeat[]; checks?: Check[] }[] = [
    {
      name: 'in a paper that was retracted',
      repeats: [],
      checks: [['retracted', 'retracted', 'example-journal', `${EXAMPLE}/taken-back`, null]],
    },
    {
      name: 'with checks that differ',
      repeats: [check('Test lab one', 'passed'), check('Test lab two', 'failed')],
    },
    {
      name: 'that came out lower',
      repeats: [
        check('Test lab three', 'failed', { got: 'Scored 61.2%. Reported: 70.3%.', isOurs: true }),
      ],
    },
    {
      name: 'that others rebuilt',
      repeats: [check('Moreau (2021)', 'passed', { repeat: 'replicated' })],
    },
    { name: 'that others ran again', repeats: [check('A review committee', 'passed')] },
    { name: 'that came out in part', repeats: [check('Tanaka (2021)', 'partial')] },
    {
      name: 'checked by its own lab',
      repeats: [check('Results lab again', 'passed', { shares_authors: true })],
    },
    { name: 'that nobody checked', repeats: [] },
  ];
  b.actor('results-lab', 'Results lab', 'organization');
  results.forEach(({ name, repeats, checks = [] }, i) => {
    const number = 960 + i;
    b.problem({
      id: `P${number}`,
      title: `Example: a result ${name}`,
      fields: ['computer-science'],
      statements: [
        { id: `S${number}`, label: 'The result', finding: `A program scores high, ${name}.` },
      ],
    });
    b.claim({
      id: `C${number}`,
      title: `A result ${name}`,
      by: 'results-lab',
      on: '2026-02-03',
      url: `${EXAMPLE}/${number}`,
      about: [{ statement: `S${number}`, effect: 'reports' }],
      evidence: repeats.map((repeat, n) => ({
        kind: 'computation',
        url: `${EXAMPLE}/${number}/run-${n + 1}`,
        repeat,
      })),
      checks,
    });
  });
}

/** Invented records under the names of the sources that `waits.ts` reads. */
function addWaits(b: DatasetBuilder): void {
  const lists = { 'solved-physics': 'physics', kourovka: 'mathematics/number-theory' } as const;
  for (const id of Object.keys(lists)) {
    b.source({ id, name: `Example of ${id}`, home_url: `${EXAMPLE}/${id}`, kind: 'registry' });
  }
  let number = 1300;
  const add = (source: string, field: string, title: string, value: string, fields: JsonObject) => {
    const id = `S${number}`;
    b.problem({
      id: `P${number}`,
      title: `Example: ${title}`,
      fields: [field],
      statements: [{ id, label: 'The question', finding: `About ${title}.` }],
    });
    b.position({ statement: id, source, value, word: value, url: `${EXAMPLE}/${id}`, fields });
    number += 1;
  };
  for (const years of ['1916–2016', '1968–2001', '1960s–2005', null]) {
    add('solved-physics', lists['solved-physics'], `a puzzle of ${years}`, 'solved_unspecified', {
      years,
    });
  }
  // Enough for a chart. The first answer is older than its question, and the last has no year.
  for (let i = -1; i < 24; i++) {
    const solution = i === 23 ? null : `A. Example, Example J., ${1965 + i * 2}`;
    add('kourovka', lists.kourovka, `notebook problem ${i + 2}`, 'solved_unspecified', {
      posed_in: 1965,
      solution,
    });
  }
}

/** Invented answers under the names of the sources that `ai-answers.ts` reads. */
function addAiAnswers(b: DatasetBuilder): void {
  const list = 'vibemathed';
  b.source({
    id: list,
    name: `Example of ${list}`,
    home_url: `${EXAMPLE}/${list}`,
    kind: 'registry',
  });
  const answers = [
    ['lean-verified', '2025-10-04', 1950, 'Number theory', null],
    ['expert-verified', '2025-12-20', 2020, 'Combinatorics', null],
    ['site-confirmed', '2025-12', null, 'Combinatorics', null],
    ['lean-verified', '2025', 2001, 'Number theory', null],
    // Another list still calls it open, so it does not count.
    ['expert-verified', '2025-11-02', 1859, 'Number theory', 'open'],
    ['lean-verified', '2025-12-09', 1980, 'Number theory', 'solved_unspecified'],
  ] as const;
  answers.forEach(([checked, settled_on, asked_in, group, erdos], i) => {
    const id = `S${1430 + i}`;
    b.problem({
      id: `P${1430 + i}`,
      title: `Example: a question that AI helped answer, ${i + 1}`,
      fields: ['mathematics/number-theory'],
      statements: [{ id, label: 'The question' }],
    });
    const url = `${EXAMPLE}/${id}`;
    const fields = { checked, settled_on, asked_in, group, model: 'Example model', people: [] };
    b.position({ statement: id, source: list, value: 'proved', word: 'resolved', url, fields });
    if (erdos) {
      b.position({
        statement: id,
        source: 'erdos-db',
        value: erdos,
        word: erdos,
        url: `${url}/list`,
        on: '2025-12-10',
      });
    }
  });
  const claims = [
    ['unreviewed', '2025-11-30', 'openai-math-2026-10'],
    ['lean-checked', '2025-12-01', null],
    // Checked, and still not accepted by the list of the problem.
    ['lean-verified', '2025-12', null],
  ] as const;
  for (const [i, [checked, claimed_on, release]] of claims.entries()) {
    const fields = { checked, claimed_on, group: 'Number theory', release };
    b.record(list, `claim-${i}:claim`, `${EXAMPLE}/claim-${i}`, fields);
  }
  const releases: Record<string, JsonObject[]> = {
    'openai-math': [{ manuscripts: [{}, {}] }, { kind: 'withdrawn' }],
    'left-to-solve': [
      { collection: 'OEIS conjectures (not formalized)', kind: 'open', solved: true },
      { collection: 'MathOverflow (not formalized)', kind: 'open', solved: true },
      { collection: 'MathOverflow (not formalized)', kind: 'known', solved: true },
      { collection: 'Erdős Problems', kind: 'open', solved: true },
    ],
  };
  // The sample has these two sources.
  for (const [id, records] of Object.entries(releases)) {
    for (const [i, fields] of records.entries()) b.record(id, `${i}`, `${EXAMPLE}/${i}`, fields);
  }
}

/** Two lists that keep their open entries, for the rings on the home page. */
function addShares(b: DatasetBuilder): void {
  const list = 'erdos-db';
  b.source({
    id: list,
    name: `Example of ${list}`,
    home_url: `${EXAMPLE}/${list}`,
    kind: 'registry',
  });
  const values = ['proved', 'solved_unspecified', 'disproved', 'claimed', 'open', 'open', 'open'];
  values.forEach((value, i) => {
    const id = `S${1350 + i}`;
    b.problem({
      id: `P${1350 + i}`,
      title: `Example: problem ${i + 1} of a list that keeps its open ones`,
      fields: ['mathematics/number-theory'],
      statements: [{ id, label: 'The question' }],
    });
    b.position({ statement: id, source: list, value, word: value, url: `${EXAMPLE}/${id}` });
  });
}
