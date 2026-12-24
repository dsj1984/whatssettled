import type { Dataset } from '@whatssettled/core';
import { DatasetBuilder } from './builder.ts';

// Seven real problems, read by hand on 2026-12-23. Each fact links to its source,
// and docs/design/data-source-audit.md records how it was checked. The IDs are
// examples. The site uses this until the pipeline produces a dataset.

export const SAMPLE_AS_OF = '2026-12-23T20:30:00Z';

const FC = 'https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures';
const LTS = 'https://lefttosolve.com/p';
const OPENAI = 'https://github.com/openai/math/blob/main/history.md';
const DREW = 'https://math.mit.edu/~drew';
const CLAY_BSD = 'https://www.claymath.org/millennium/birch-and-swinnerton-dyer-conjecture/';
const CLAY = 'https://www.claymath.org/millennium-problems/';
const CLAY_NEWS = 'https://www.claymath.org/news/millennium-prize-problems-update/';
const LEAN_RH = 'https://leanprover-community.github.io/blog/posts/riemann-hypothesis/';
const KCL = 'https://www.kcl.ac.uk/news/openais-navier-stokes-proof-called-into-question';
const WIKI = 'https://en.wikipedia.org/wiki';
const STANDARD_AXIOMS = ['propext', 'Classical.choice', 'Quot.sound'];

function addSharedRows(b: DatasetBuilder): void {
  b.source({
    id: 'formal-conjectures',
    name: 'Formal Conjectures',
    home_url: 'https://github.com/google-deepmind/formal-conjectures',
    kind: 'registry',
    license_spdx: 'Apache-2.0',
    attribution: 'Exact statements and their status',
    adapter_kind: 'git',
  });
  b.source({
    id: 'left-to-solve',
    name: 'Left to Solve',
    home_url: 'https://lefttosolve.com',
    kind: 'registry',
    upstream_id: 'formal-conjectures',
    license_note: 'Mixed. We store facts only',
    attribution: 'Status. Copies statements from Formal Conjectures',
    adapter_kind: 'json-api',
  });
  b.source({
    id: 'clay',
    name: 'Clay Mathematics Institute',
    home_url: CLAY,
    kind: 'prize_body',
    license_note: 'We store facts only',
    attribution: 'Prize status',
  });
  b.source({
    id: 'openai-math',
    name: 'openai/math',
    home_url: 'https://github.com/openai/math',
    kind: 'claimant',
    license_spdx: 'Apache-2.0',
    attribution: 'Claims and Lean proofs from one lab',
    adapter_kind: 'git',
  });
  b.actor('openai', 'OpenAI', 'organization', 'https://openai.com');
  b.actor('anthropic', 'Anthropic', 'organization', 'https://www.anthropic.com');
  b.actor('levent-alpoge', 'Levent Alpöge', 'person');
  b.actor('andrew-sutherland', 'Andrew Sutherland', 'person', `${DREW}/`);
  b.actor('lean-fro', 'The Lean FRO and Mathlib Initiative', 'organization', LEAN_RH);
  b.actor('preprint-authors', 'A preprint reported by King’s College London', 'organization', KCL);
  b.field('mathematics', 'Mathematics', null, null);
  b.field('mathematics/number-theory', 'Number theory', '11', 'mathematics');
  b.field('mathematics/algebraic-geometry', 'Algebraic geometry', '14', 'mathematics');
  b.field(
    'mathematics/partial-differential-equations',
    'Partial differential equations',
    '35',
    'mathematics',
  );
  b.field('mathematics/manifolds', 'Manifolds and cell complexes', '57', 'mathematics');
}

function addBirchSwinnertonDyer(b: DatasetBuilder): void {
  const file = `${FC}/Millennium/BSD.lean`;
  b.problem({
    id: 'P7',
    title: 'Birch and Swinnerton-Dyer conjecture',
    fields: ['mathematics/number-theory', 'mathematics/algebraic-geometry'],
    featured: 1,
    aliases: [
      ['BSD', 'abbreviation'],
      ['weak BSD', 'name'],
      ['strong BSD', 'name'],
    ],
    statements: [
      {
        id: 'S21',
        label: 'Counting part, for ordinary fractions',
        lean: {
          name: 'WeierstrassCurve.Affine.Rat.weakBSD',
          file,
          body: `/-- The **weak Birch and Swinnerton-Dyer conjecture** over \`ℚ\`,
    a Clay Millennium Prize Problem. -/
@[category research open, AMS 11 14]
theorem weakBSD : NumberField.WeakBSD E := by
  sorry`,
          words:
            'For every elliptic curve over ℚ, the L-series continues to a meromorphic function whose order at $s = 1$ equals the rank of the group of rational points.',
        },
      },
      {
        id: 'S22',
        label: 'Full formula, for ordinary fractions',
        lean: {
          name: 'WeierstrassCurve.Affine.Rat.strongBSD',
          file,
          body: `/-- The **strong Birch and Swinnerton-Dyer conjecture** over \`ℚ\`. -/
@[category research open, AMS 11 14]
theorem strongBSD [Module.Finite ℤ E.Point] : NumberField.StrongBSD E := by
  sorry`,
        },
      },
      {
        id: 'S23',
        label: 'Counting part, for other number fields',
        lean: {
          name: 'WeierstrassCurve.Affine.NumberField.weakBSD',
          file,
          body: `/-- The **weak Birch and Swinnerton-Dyer conjecture** ([DD2010], Conjecture 2.1 (1); the order
statement on its own is [Tate1966], Conjecture (A)). -/
@[category research open, AMS 11 14]
theorem weakBSD [E.IsElliptic] : WeakBSD E := by
  sorry`,
        },
      },
      {
        id: 'S24',
        label: 'Finiteness of the Tate–Shafarevich group',
        role: 'part',
      },
    ],
  });
  const recheck = `${DREW}/openai-bsd/`;
  const rank = b.claim({
    id: 'C340',
    title: 'The rank part over ℚ',
    by: 'openai',
    on: '2026-12-19',
    url: OPENAI,
    about: [{ statement: 'S21', effect: 'proves' }],
    evidence: [
      { kind: 'paper', url: OPENAI },
      { kind: 'lean_proof', url: 'https://github.com/openai/math/blob/main/lean/docs/386.md' },
      { kind: 'checker_log', url: recheck },
    ],
    axioms: STANDARD_AXIOMS,
    notShown:
      'The leading coefficient in general. Whether the Lean proof and the paper say the same thing is a separate question that the check does not settle.',
    checks: [
      [
        'formalized',
        'full_proof',
        'openai',
        'https://github.com/openai/math/blob/main/lean/docs/386.md',
        '2026-12-19',
      ],
      ['machine_checked', 'passed', 'andrew-sutherland', recheck, '2026-12-20'],
      ['replicated', 'passed', 'andrew-sutherland', recheck, '2026-12-20'],
    ],
  });
  b.claim({
    id: 'C341',
    title: 'Finiteness of Tate–Shafarevich groups over number fields',
    by: 'openai',
    on: '2026-12-19',
    url: OPENAI,
    about: [{ statement: 'S24', effect: 'proves' }],
    evidence: [
      { kind: 'paper', url: OPENAI },
      { kind: 'lean_proof', url: 'https://github.com/openai/math/blob/main/lean/docs/386.md' },
    ],
    checks: [
      ['machine_checked', 'passed', 'andrew-sutherland', recheck, '2026-12-20'],
      ['replicated', 'passed', 'andrew-sutherland', recheck, '2026-12-20'],
    ],
  });
  b.claim({
    id: 'C339',
    title: 'The full formula in Selmer coranks 0 and 1',
    by: 'openai',
    on: '2026-10-07',
    url: OPENAI,
    about: [{ statement: 'S22', effect: 'partial' }],
    evidence: [{ kind: 'paper', url: OPENAI }],
  });

  const rankOpen = b.position({
    statement: 'S21',
    source: 'formal-conjectures',
    value: 'open',
    word: 'research open',
    url: file,
  });
  b.position({
    statement: 'S21',
    source: 'left-to-solve',
    value: 'open',
    word: 'open',
    url: `${LTS}/WeierstrassCurve.Affine.Rat.weakBSD`,
    copies: rankOpen,
    version: '9097e2f',
  });
  b.position({
    statement: 'S21',
    source: 'clay',
    value: 'prize_undecided',
    word: 'unsolved',
    url: CLAY_BSD,
  });
  const fullOpen = b.position({
    statement: 'S22',
    source: 'formal-conjectures',
    value: 'open',
    word: 'research open',
    url: file,
  });
  b.position({
    statement: 'S22',
    source: 'left-to-solve',
    value: 'open',
    word: 'open',
    url: `${LTS}/WeierstrassCurve.Affine.Rat.strongBSD`,
    copies: fullOpen,
    version: '9097e2f',
  });
  b.position({
    statement: 'S23',
    source: 'formal-conjectures',
    value: 'open',
    word: 'research open',
    url: file,
  });
  b.disagreement('evidence_ahead', 'S21', rankOpen, rank, '2026-12-20');
  b.data.relations.push({
    from_statement: 'S22',
    to_statement: 'S21',
    kind: 'implies',
    evidence_url: file,
    decided_by: 'curated',
    decided_at: SAMPLE_AS_OF,
  });
  b.data.prizes.push({
    id: 'millennium-bsd',
    statement_id: 'S21',
    name: 'Millennium Prize Problems',
    amount: 1_000_000,
    currency: 'USD',
    body_id: null,
    source_url: CLAY,
  });
  b.change('S21', '2026-12-23', 'The Clay Mathematics Institute commented on the claim', CLAY_NEWS);
  b.change('S21', '2026-12-20', 'An independent computer check passed', recheck);
  b.change('S21', '2026-12-19', 'OpenAI claimed a proof', OPENAI);

  b.data.explanations.push({
    id: 'P7.en.v1',
    problem_id: 'P7',
    language: 'en',
    version: 1,
    state: 'ai_checked',
    model: 'claude-opus-5-6',
    prompt_version: 'design-mockup',
    reviewer_id: null,
    created_at: SAMPLE_AS_OF,
    based_on_json: ['S21.v1', 'S22.v1'],
    citations_json: [
      { id: 'clay', title: 'Clay Mathematics Institute', url: CLAY_BSD },
      {
        id: 'wikipedia',
        title: 'Wikipedia',
        url: `${WIKI}/Birch_and_Swinnerton-Dyer_conjecture`,
      },
      {
        id: 'cryptography',
        title: 'Wikipedia on elliptic-curve cryptography',
        url: `${WIKI}/Elliptic-curve_cryptography`,
      },
    ],
    body_json: {
      one_line: {
        text: 'Can simple counting tell you how many fraction solutions an equation like $y^2 = x^3 - x + 1$ has?',
        cites: ['clay'],
      },
      what_is_asked: [
        {
          text: 'Take the equation $y^2 = x^3 - x + 1$. The pair $x = 3$, $y = 5$ works, because 25 = 27 − 3 + 1. Mathematicians want every pair of whole numbers or fractions that works. Equations of this type are called elliptic curves. Some have finitely many such pairs and some have infinitely many.',
          cites: ['clay'],
        },
        {
          text: 'Finding the pairs directly is hard. Counting is easier: use remainders after dividing by 2, by 3, by 5 and so on, and count how many pairs work each time. In the early 1960s, Peter Swinnerton-Dyer did this on a Cambridge computer.',
          cites: ['wikipedia'],
        },
        {
          text: 'The conjecture says the counts, combined into one function, reveal the size of the full set of solutions. The **counting part** says they reveal how many independent solutions generate all the rest. The **full formula** goes further and predicts an exact number built from other features of the curve.',
          cites: ['wikipedia'],
        },
      ],
      why_it_matters: [
        {
          text: 'It links two things that look unrelated: solving an equation exactly, and counting remainders. It would also answer an old question about triangles. Which whole numbers can be the area of a right triangle whose sides are all fractions? The conjecture gives a quick test.',
          cites: ['wikipedia'],
        },
        {
          text: 'The Clay Mathematics Institute named it one of seven Millennium Prize Problems in 2000, with a prize of $1 million.',
          cites: ['wikipedia'],
        },
      ],
      real_world: {
        kind: 'indirect',
        text: [
          {
            text: 'Elliptic curves protect web traffic and Bitcoin. That protection rests on a different hard problem, so we know of no security system that this answer would break or improve. The value is in mathematics itself.',
            cites: ['cryptography'],
          },
        ],
      },
      parts: [
        {
          statement_id: 'S21',
          plain: {
            text: 'Counting remainders reveals how many independent solutions a curve has.',
            cites: ['wikipedia'],
          },
        },
        {
          statement_id: 'S22',
          plain: {
            text: 'The counts also predict one exact number, built from other features of the curve.',
            cites: ['wikipedia'],
          },
        },
      ],
      terms: [
        {
          term: 'Elliptic curve',
          meaning: 'An equation of the form $y^2 = x^3 + ax + b$, with a few exceptions.',
        },
        {
          term: 'Number field',
          meaning:
            'The fractions, or a larger number system made by adding roots of equations, such as $\\sqrt{2}$.',
        },
        {
          term: 'Rank',
          meaning:
            'How many independent solutions are needed to generate the infinite part of the full set. Rank 0 means finitely many.',
        },
        {
          term: 'Lean',
          meaning:
            'A program that checks each logical step of a proof. It cannot tell whether the statement is the one people meant.',
        },
      ],
    },
  });
}

function addRiemann(b: DatasetBuilder): void {
  const file = `${FC}/Millennium/RiemannHypothesis.lean`;
  b.problem({
    id: 'P2',
    title: 'Riemann hypothesis',
    fields: ['mathematics/number-theory'],
    featured: 2,
    aliases: [['RH', 'abbreviation']],
    statements: [
      {
        id: 'S2',
        label: 'The hypothesis',
        lean: {
          name: 'RiemannHypothesis.riemannHypothesis',
          file,
          body: `theorem riemannHypothesis : RiemannHypothesis := by
  sorry`,
        },
      },
    ],
  });
  const claim = b.claim({
    id: 'C2',
    title: 'The Riemann hypothesis',
    by: 'levent-alpoge',
    on: '2026-11-20',
    url: LEAN_RH,
    about: [{ statement: 'S2', effect: 'proves' }],
    evidence: [
      { kind: 'lean_proof', url: 'https://github.com/leanprover-community/riemann-hypothesis' },
    ],
    checks: [
      ['machine_checked', 'passed', 'lean-fro', LEAN_RH, '2026-11-21'],
      ['replicated', 'passed', 'lean-fro', LEAN_RH, '2026-11-21'],
    ],
  });
  b.position({
    statement: 'S2',
    source: 'formal-conjectures',
    value: 'solved_unspecified',
    word: 'research solved',
    url: file,
  });
  const clay = b.position({
    statement: 'S2',
    source: 'clay',
    value: 'prize_undecided',
    word: 'active',
    url: CLAY,
  });
  b.disagreement('prize_lag', 'S2', clay, claim, '2026-11-21');
  b.data.prizes.push({
    id: 'millennium-rh',
    statement_id: 'S2',
    name: 'Millennium Prize Problems',
    amount: 1_000_000,
    currency: 'USD',
    body_id: null,
    source_url: CLAY,
  });
  b.data.questions.push({
    problem_id: 'P2',
    language: 'en',
    text: 'How closely do the prime numbers follow the smooth pattern that describes their average spacing?',
    based_on_json: ['S2.v1'],
    state: 'ai_checked',
    model: 'claude-opus-5-6',
    prompt_version: 'sample',
    created_at: SAMPLE_AS_OF,
  });
}

function addAbc(b: DatasetBuilder): void {
  const file = `${FC}/Wikipedia/ABC.lean`;
  b.problem({
    id: 'P3',
    title: 'abc conjecture',
    fields: ['mathematics/number-theory'],
    featured: 4,
    aliases: [['Oesterlé–Masser conjecture', 'name']],
    statements: [
      {
        id: 'S3',
        label: 'The conjecture',
        lean: {
          name: 'ABC.abc',
          file,
          body: `@[category research open, AMS 11]
theorem abc (ε : ℝ) (hε : 0 < ε) :
    {(a, b, c) : ℕ × ℕ × ℕ | 0 < a ∧ 0 < b ∧ 0 < c ∧ ({a, b, c} : Set ℕ).Pairwise Nat.Coprime ∧
    a + b = c ∧ (radical <| a * b * c : ℝ)^(1 + ε) < c}.Finite := by
  sorry`,
        },
      },
    ],
  });
  const claim = b.claim({
    id: 'C3',
    title: 'The abc conjecture over the integers',
    by: 'openai',
    on: '2026-12-12',
    url: OPENAI,
    about: [{ statement: 'S3', effect: 'proves' }],
    evidence: [
      { kind: 'paper', url: OPENAI },
      { kind: 'lean_proof', url: 'https://github.com/openai/math' },
      { kind: 'checker_log', url: `${DREW}/abc/` },
    ],
    axioms: STANDARD_AXIOMS,
    checks: [
      ['machine_checked', 'passed', 'andrew-sutherland', `${DREW}/abc/`, '2026-12-15'],
      ['replicated', 'passed', 'andrew-sutherland', `${DREW}/abc/`, '2026-12-15'],
    ],
  });
  const open = b.position({
    statement: 'S3',
    source: 'formal-conjectures',
    value: 'open',
    word: 'research open',
    url: file,
  });
  b.disagreement('evidence_ahead', 'S3', open, claim, '2026-12-15');
  b.change('S3', '2026-12-15', 'An independent computer check was completed', `${DREW}/abc/`);
}

function addBeal(b: DatasetBuilder): void {
  const file = `${FC}/Wikipedia/BealConjecture.lean`;
  b.problem({
    id: 'P4',
    title: 'Beal’s conjecture',
    fields: ['mathematics/number-theory'],
    featured: 5,
    aliases: [['Beal conjecture', 'name']],
    statements: [
      {
        id: 'S4',
        label: 'The conjecture',
        lean: {
          name: 'BealConjecture.beal_conjecture',
          file,
          body: `@[category research open, AMS 11]
theorem beal_conjecture : bealConjecture := by
  sorry`,
        },
      },
    ],
  });
  const claim = b.claim({
    id: 'C4',
    title: 'Beal’s conjecture',
    by: 'openai',
    on: '2026-12-14',
    url: OPENAI,
    about: [{ statement: 'S4', effect: 'proves' }],
    evidence: [
      { kind: 'paper', url: OPENAI },
      { kind: 'lean_proof', url: 'https://github.com/openai/math' },
      { kind: 'checker_log', url: `${DREW}/beal/` },
    ],
    axioms: STANDARD_AXIOMS,
    checks: [
      ['machine_checked', 'passed', 'andrew-sutherland', `${DREW}/beal/`, '2026-12-15'],
      ['replicated', 'passed', 'andrew-sutherland', `${DREW}/beal/`, '2026-12-15'],
    ],
  });
  const open = b.position({
    statement: 'S4',
    source: 'formal-conjectures',
    value: 'open',
    word: 'research open',
    url: file,
  });
  b.position({
    statement: 'S4',
    source: 'left-to-solve',
    value: 'open',
    word: 'open',
    url: `${LTS}/BealConjecture.beal_conjecture`,
    copies: open,
    version: '9097e2f',
  });
  b.disagreement('evidence_ahead', 'S4', open, claim, '2026-12-15');
  b.change(
    'S4',
    '2026-12-19',
    'A port of the proof was registered at Palomar',
    'https://data.palomar-registry.org/entries/PALOMAR-2026-12-19-000279-v1.json',
  );
}

function addNavierStokes(b: DatasetBuilder): void {
  const file = `${FC}/Millennium/NavierStokes.lean`;
  b.problem({
    id: 'P5',
    title: 'Navier–Stokes existence and smoothness',
    fields: ['mathematics/partial-differential-equations'],
    featured: 3,
    aliases: [['Navier–Stokes', 'name']],
    statements: [
      {
        id: 'S51',
        label: 'Breakdown, with an outside force',
        lean: {
          name: 'NavierStokes.navier_stokes_breakdown_R3',
          file,
          body: `theorem navier_stokes_breakdown_R3 (nu : ℝ) (hnu : nu > 0) :
    ∃ (u₀ : ℝ³ → ℝ³) (f : ℝ³ → ℝ → ℝ³),
    InitialVelocityConditionDecay u₀ ∧ ForceConditionDecay f ∧
    ¬ (∃ v p, NavierStokesExistenceAndSmoothnessRn nu u₀ f v p) := by
  sorry`,
        },
      },
      {
        id: 'S50',
        label: 'Smooth solutions, without an outside force',
        lean: {
          name: 'NavierStokes.navier_stokes_existence_and_smoothness_R3',
          file,
          body: `/-- (A) Existence and smoothness of (unforced) Navier–Stokes solutions on ℝ³. -/
@[category research open, AMS 35]
theorem navier_stokes_existence_and_smoothness_R3 (nu : ℝ) (hnu : nu > 0)
    (u₀ : ℝ³ → ℝ³) (hu₀ : InitialVelocityConditionDecay u₀) :
    ∃ v p, NavierStokesExistenceAndSmoothnessRn nu u₀ (f := 0) v p := by
  sorry`,
        },
      },
    ],
  });
  const claim = b.claim({
    id: 'C5',
    title: 'Breakdown of forced Navier–Stokes solutions',
    by: 'openai',
    on: null,
    url: 'https://github.com/openai/NavierStokesAndEuler/commit/8937a8f4cbc7abaab5e9e97d1cc7f5d2319d9538',
    about: [{ statement: 'S51', effect: 'proves' }],
    evidence: [
      {
        kind: 'lean_proof',
        url: 'https://github.com/openai/NavierStokesAndEuler/commit/8937a8f4cbc7abaab5e9e97d1cc7f5d2319d9538',
      },
    ],
    notShown: 'Anything about the version without an outside force.',
    checks: [['refuted', 'disputed', 'preprint-authors', KCL, '2026-10-27']],
  });
  b.position({
    statement: 'S51',
    source: 'formal-conjectures',
    value: 'solved_unspecified',
    word: 'research solved',
    url: file,
  });
  const unforced = b.position({
    statement: 'S50',
    source: 'formal-conjectures',
    value: 'open',
    word: 'research open',
    url: file,
  });
  const attached = b.position({
    statement: 'S50',
    source: 'left-to-solve',
    value: 'claimed',
    word: 'open, claimed',
    url: `${LTS}/NavierStokes.navier_stokes_existence_and_smoothness_R3`,
    copies: unforced,
    version: '9097e2f',
  });
  b.disagreement('variant_mismatch', 'S50', attached, claim, '2026-10-27');
  b.disagreement('claim_disputed', 'S51', null, claim, '2026-10-27');
  b.data.prizes.push({
    id: 'millennium-ns',
    statement_id: 'S50',
    name: 'Millennium Prize Problems',
    amount: 1_000_000,
    currency: 'USD',
    body_id: null,
    source_url: CLAY,
  });
}

function addJacobian(b: DatasetBuilder): void {
  const file = `${FC}/Wikipedia/JacobianConjecture.lean`;
  b.problem({
    id: 'P6',
    title: 'Jacobian conjecture',
    fields: ['mathematics/algebraic-geometry'],
    statements: [
      {
        id: 'S60',
        label: 'In general',
        lean: {
          name: 'JacobianConjecture.jacobian_conjecture',
          file,
          body: `@[category research solved, question, AMS 14]
theorem jacobian_conjecture {k : Type} [CommRing k] [Nontrivial k] :
    ¬ ∀ {σ : Type} [Fintype σ] [DecidableEq σ], JacobianConjectureProp k σ`,
        },
      },
      {
        id: 'S61',
        label: 'For two variables',
        lean: {
          name: 'JacobianConjecture.jacobian_conjecture_two_variables',
          file,
          body: `/-- Does the Jacobian conjecture hold in the two variable case? -/
@[category research open, question, AMS 14]
theorem jacobian_conjecture_two_variables :
    ∀ {k : Type} [Field k] [CharZero k], JacobianConjectureProp k (Fin 2) := by
  sorry`,
        },
      },
    ],
  });
  b.position({
    statement: 'S60',
    source: 'formal-conjectures',
    value: 'disproved',
    word: 'research solved',
    url: file,
  });
  const open = b.position({
    statement: 'S61',
    source: 'formal-conjectures',
    value: 'open',
    word: 'research open',
    url: file,
  });
  b.position({
    statement: 'S61',
    source: 'left-to-solve',
    value: 'open',
    word: 'open',
    url: `${LTS}/JacobianConjecture.jacobian_conjecture_two_variables`,
    copies: open,
    version: '9097e2f',
  });
}

function addPoincare(b: DatasetBuilder): void {
  const file = `${FC}/Millennium/Poincare.lean`;
  b.problem({
    id: 'P8',
    title: 'Smooth Poincaré conjecture in dimension four',
    fields: ['mathematics/manifolds'],
    featured: 6,
    aliases: [['SPC4', 'abbreviation']],
    statements: [
      {
        id: 'S8',
        label: 'The conjecture',
        lean: {
          name: 'PoincareConjecture.poincare_conjecture.variants.smooth_dimension_four',
          file,
          body: `theorem poincare_conjecture.variants.smooth_dimension_four : ¬ SmoothConjectureFor 4 := by
  sorry`,
        },
      },
    ],
  });
  const recheck = `${DREW}/exotic4sphere/`;
  b.claim({
    id: 'C8',
    title: 'A smooth four-dimensional sphere that is not the standard one',
    by: 'openai',
    on: '2026-12-04',
    url: OPENAI,
    about: [{ statement: 'S8', effect: 'disproves' }],
    evidence: [
      { kind: 'paper', url: OPENAI },
      {
        kind: 'lean_proof',
        url: 'https://github.com/openai/math/blob/231fff3d84657fd4e36282e32c099d048bbe6b68/lean/OAI/Geometry/SmoothPoincare.lean#L71',
      },
      { kind: 'checker_log', url: recheck },
    ],
    axioms: STANDARD_AXIOMS,
    checks: [
      ['machine_checked', 'passed', 'andrew-sutherland', recheck, '2026-12-08'],
      ['replicated', 'passed', 'andrew-sutherland', recheck, '2026-12-08'],
    ],
  });
  b.claim({
    id: 'C9',
    title: 'A compact exotic four-sphere, by separate code',
    by: 'anthropic',
    on: '2026-12-07',
    url: 'https://github.com/manolesc/ExoticFourSphere',
    about: [{ statement: 'S8', effect: 'disproves' }],
    evidence: [
      { kind: 'lean_proof', url: 'https://github.com/manolesc/ExoticFourSphere' },
      { kind: 'checker_log', url: recheck },
    ],
    axioms: STANDARD_AXIOMS,
    checks: [
      ['machine_checked', 'passed', 'andrew-sutherland', recheck, '2026-12-08'],
      ['replicated', 'passed', 'andrew-sutherland', recheck, '2026-12-08'],
    ],
  });
  const upstream = b.position({
    statement: 'S8',
    source: 'formal-conjectures',
    value: 'disproved',
    word: 'research solved',
    url: file,
  });
  const stale = b.position({
    statement: 'S8',
    source: 'left-to-solve',
    value: 'open',
    word: 'open',
    url: `${LTS}/PoincareConjecture.poincare_conjecture.variants.smooth_dimension_four`,
    copies: upstream,
    version: '9097e2f',
  });
  b.disagreement('stale_copy', 'S8', stale, upstream, '2026-12-08');
  b.change('S8', '2026-12-08', 'Two separate disproofs were checked', recheck);
}

export function sampleBuilder(): DatasetBuilder {
  const b = new DatasetBuilder(SAMPLE_AS_OF);
  addSharedRows(b);
  addBirchSwinnertonDyer(b);
  addRiemann(b);
  addAbc(b);
  addBeal(b);
  addNavierStokes(b);
  addJacobian(b);
  addPoincare(b);
  return b;
}

export function buildSample(): Dataset {
  return sampleBuilder().build();
}
