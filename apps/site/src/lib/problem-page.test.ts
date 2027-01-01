import { describe, expect, it } from 'vitest';
import { SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { buildStates } from '../fixtures/states.ts';
import { indexDataset, must } from './dataset.ts';
import { buildProblemPage } from './problem-page.ts';
import { buildCell } from './status.ts';
import { pageOf, states } from './testing.ts';
import { richToText } from './text.ts';

const sentences = (rows: { text: Parameters<typeof richToText>[0] }[]) =>
  rows.map((row) => richToText(row.text));

describe('new papers', () => {
  const page = pageOf('P930');

  it('come with what they say, strongest first and withdrawn last', () => {
    expect(page.papers.map((paper) => paper.says)).toEqual([
      'Says it settles “The whole question”',
      'Says it settles “Variant: larger numbers”, if something else unproved is true',
      'Reports a proof or a disproof of “Variant: finite graphs”',
      'Gives the number of this problem. Not read yet',
      'Withdrawn by its authors',
    ]);
    expect(page.papers[0]).toMatchObject({
      by: 'Ada Example and Ben Example',
      date: 'Dec 20, 2026',
    });
    expect(page.papers.at(-1)?.quote).toBeNull();
  });

  it('leave the problem open, with a link to the paper', () => {
    expect(page.claimed).toEqual([]);
    expect(sentences(page.open)).toEqual([
      'Open. A paper says this is settled. We know of no check of it.',
    ]);
    expect(page.open[0]?.text[1]).toMatchObject({ href: 'https://arxiv.org/abs/2612.90002' });
    // Neither a withdrawn paper nor a conditional one changes a headline,
    // but the page does not say "no claimed proof" while one waits to be read.
    expect(page.statements[1]?.headline).toBe(
      'Open. A paper names this problem, and we have not read it yet.',
    );
    expect(page.statements[2]?.headline).toBe(
      'Open. A post says this is settled. We know of no check of it.',
    );
  });

  it('are left out when a claim already rests on them', () => {
    expect(pageOf('P921').papers).toEqual([]);
  });
});

describe('a question from a list that somebody claims to have answered', () => {
  const problem = must(states.problems, 'P921');
  const [statement] = states.statementsByProblem.get(problem.id) ?? [];
  const [version] = states.versionsByStatement.get(statement?.id ?? '') ?? [];
  if (!statement || !version) throw new Error('P921 has no wording');
  const facts = [{ name: 'Asked by', value: 'Ada Example, 1981' }];
  const askedAs = (row: Partial<typeof version>) =>
    buildProblemPage(
      {
        ...states,
        versionsByStatement: new Map(states.versionsByStatement).set(statement.id, [
          { ...version, ...row },
        ]),
      },
      problem,
    ).asked;

  it('is printed with what the list says about it', () => {
    const body = 'Is every example a sample?';
    expect(
      askedAs({ kind: 'natural', body, context_json: { our_words: true, facts } })?.facts,
    ).toEqual(facts);
    // Words that are not ours need a license and a credit, so only the facts are shown.
    expect(askedAs({ kind: 'natural', body, context_json: { facts } })).toEqual({
      text: null,
      facts,
    });
  });

  it('is left to the exact statement where there is one', () => {
    expect(askedAs({ kind: 'formal', context_json: { facts } })).toBeNull();
  });
});

describe('the first screen of a problem page', () => {
  it('separates the proved part of BSD from the open parts', () => {
    const page = pageOf('P7');
    expect(page.claimed.map((row) => row.label)).toEqual(['Counting part, for ordinary fractions']);
    expect(sentences(page.claimed)).toEqual([
      'OpenAI published a proof on Dec 19, 2026. Andrew Sutherland re-checked it by computer on Dec 20, 2026. We have found no named expert review.',
    ]);
    expect(page.open.map((row) => row.label)).toEqual([
      'Full formula, for ordinary fractions',
      'Counting part, for other number fields',
    ]);
  });

  it('knows when an open part has a partial claim', () => {
    expect(pageOf('P7').claimedPartly).toBe(true);
    const data = structuredClone(states.data);
    for (const row of data.statement_status) {
      if (row.headline_rule === 'H12') row.headline_rule = 'H13';
    }
    const index = indexDataset(data, { asOf: SAMPLE_AS_OF, sample: true });
    expect(pageOf('P7', index).claimedPartly).toBe(false);
  });

  it('opens with the group of the part that the page is about', () => {
    expect(pageOf('P7').openFirst).toBe(false);
    const data = structuredClone(states.data);
    const bsd = must(new Map(data.problems.map((p) => [p.id, p])), 'P7');
    const parts = data.statements.filter((s) => s.problem_id === 'P7');
    const page = () => pageOf('P7', indexDataset(data, { asOf: SAMPLE_AS_OF, sample: true }));
    // Nobody ordered the parts, and none has the name of the page.
    bsd.featured_rank = null;
    expect(page().openFirst).toBe(true);
    const open = parts.find((s) => s.label === 'Counting part, for other number fields');
    if (open) open.label = 'Birch swinnerton dyer';
    bsd.title = 'Birch–Swinnerton-Dyer conjecture';
    expect(page().open[0]?.label).toBe('Birch swinnerton dyer');
    expect(page().statements[0]?.id).toBe(open?.id);
  });

  it('says what a part is about where its name comes from code', () => {
    const data = structuredClone(states.data);
    const bsd = data.problems.find((p) => p.id === 'P7');
    const page = () => pageOf('P7', indexDataset(data, { asOf: SAMPLE_AS_OF, sample: true }));
    // A person named the parts of a featured problem.
    expect(page().claimed[0]?.says).toBeNull();
    if (bsd) bsd.featured_rank = null;
    const says = 'Counting remainders reveals how many independent solutions a curve has.';
    expect(page().claimed[0]?.says).toBe(says);
    expect(page().statements.find((s) => s.isCodeName)?.plain).toBe(says);
    expect(page().glance?.title).toContain(`for “${says.slice(0, -1)}”`);
  });

  it('links every sentence to a source', () => {
    for (const problem of states.data.problems.filter((p) => p.lifecycle === 'active')) {
      const page = pageOf(problem.id);
      for (const row of [...page.claimed, ...page.open]) {
        const links = row.text.filter((part) => typeof part !== 'string' && part.href);
        // A withdrawn claim is explained in the timeline, which has the link.
        if (problem.id !== 'P902') expect(links.length, problem.id).toBeGreaterThan(0);
      }
    }
  });

  it('says "checked" only when every part in the column was checked', () => {
    expect(pageOf('P7').claimedTitle).toBe('Claimed and checked');
    // Its proof is disputed.
    expect(pageOf('P5').claimedTitle).toBe('Claimed');
    // A computer checked only part of it.
    expect(pageOf('P906').claimedTitle).toBe('Claimed');
    // A source lists it as settled, and there is no claim on record.
    expect(pageOf('P905').claimedTitle).toBe('Listed as settled');
  });

  it('says disproof when the claim is one', () => {
    const page = pageOf('P8');
    expect(sentences(page.claimed)[0]).toContain('OpenAI published a disproof');
    expect(sentences(page.claimed)[0]).toContain('Other claims are listed below.');
    expect(page.glance?.title).toBe('The claimed disproof.');
  });

  it('shows both sides when checked claims conflict', () => {
    const page = pageOf('P900');
    const [text] = sentences(page.claimed);
    expect(text).toContain('Example Lab published a proof');
    expect(text).toContain('Other Lab claims a disproof');
    expect(page.contested).toBe(true);
  });

  it('does not call a check of one part a check of the proof', () => {
    const page = pageOf('P906');
    expect(sentences(page.claimed)[0]).toContain('Other Lab checked part of it by computer');
    expect(page.glance?.items.map((item) => item.detail)).toContain(
      'Other Lab, Nov 29, 2026 (only in part)',
    );
  });

  it('does not leave a gap where an author should be, or credit the registry', () => {
    const page = pageOf('P921');
    expect(richToText(page.claimed[0]?.text ?? [])).toMatch(
      /^A proof was published on Dec 4, 2026\. Other Lab checked it by computer/,
    );
    const cells = page.statements[0]?.claims[0]?.cells ?? [];
    const marks = Object.fromEntries(cells.map((c) => [c.dimension, c.mark]));
    expect(marks).toMatchObject({
      claimed: 'claimant',
      formalized: 'claimant',
      machine_checked: 'other',
    });
    expect(page.timeline.map((e) => richToText(e.text))).toContain('Claimed: A registered proof');
  });

  it('says who registered a proof without calling it theirs', () => {
    const opening = (id: string) => richToText(pageOf(id).claimed[0]?.text ?? []);
    expect(opening('P922')).toMatch(/^Ada Example submitted a Lean proof on Dec 4, 2026\./);
    expect(opening('P923')).toMatch(/^Ada Example wrote a Lean proof on Dec 4, 2026\./);
    const claimed = pageOf('P922').glance?.items[0];
    expect(claimed).toMatchObject({ mark: 'claimant', detail: 'Ada Example, Dec 4, 2026' });
  });

  it('leaves the marks out when there is no claim', () => {
    const page = pageOf('P903');
    expect(page.claimed).toEqual([]);
    expect(page.glance).toBeNull();
    expect(page.explanation).toBeNull();
  });
});

describe('status marks', () => {
  it('separates an outside check from the claimant’s own', () => {
    expect(buildCell(states, 'C340', 'machine_checked').mark).toBe('other');
    expect(buildCell(states, 'C900', 'machine_checked').mark).toBe('claimant');
    expect(buildCell(states, 'C340', 'human_reviewed').mark).toBe('none');
  });

  it('never lets a pass outvote a reported problem', () => {
    const cell = buildCell(states, 'C900', 'human_reviewed');
    expect(cell.mark).toBe('problem');
    expect(cell.note).toBe('1 of 2 reports a problem');
    expect(cell.entries).toHaveLength(2);
  });

  it('adds a seventh mark only when the claim is disputed', () => {
    expect(pageOf('P7').glance?.items).toHaveLength(6);
    expect(pageOf('P5').glance?.items.at(-1)).toMatchObject({
      label: 'Disputed',
      mark: 'problem',
      icon: 'alert',
    });
  });
});

describe('the rest of the page', () => {
  it('counts a copy as the same opinion', () => {
    const [note] = pageOf('P7').differ;
    expect(note?.title).toBe(
      'Two registries still list this as open: Counting part, for ordinary fractions',
    );
    expect(richToText(note?.paragraphs[0] ?? [])).toContain('one opinion and not two');
  });

  it('says once that a re-run passed, though it is recorded as two values', () => {
    const reruns = pageOf('P3').timeline.filter((e) => richToText(e.text).includes('Sutherland'));
    expect(reruns).toHaveLength(1);
  });

  it('keeps a withdrawn claim, struck out, with the withdrawal after it', () => {
    const { timeline, open } = pageOf('P902');
    expect(timeline.map((e) => e.struck)).toEqual([true, false]);
    expect(richToText(timeline[1]?.text ?? [])).toContain('withdrew it');
    expect(sentences(open)).toEqual(['Open. An earlier claim was withdrawn.']);
  });

  it('keeps the last answer of a source that stopped answering', () => {
    expect(pageOf('P903').unreachable).toEqual([
      'Example Registry has not answered since Dec 23, 2026. Its last known answer was “open”.',
    ]);
  });

  it('knows which problems were merged into it', () => {
    expect(pageOf('P903').mergedFrom).toEqual(['P904']);
  });

  it('shows a Lean statement without the colon that follows its name', () => {
    expect(pageOf('P920').statements[0]?.formal[0]?.body).toBe('1 < 2');
  });

  it('adds no note about who wrote a text that is up to date', () => {
    expect(pageOf('P7')).toMatchObject({ explanation: { note: null }, questionNote: null });
    expect(pageOf('P2')).toMatchObject({
      question: expect.stringContaining('prime numbers'),
      questionNote: null,
      explanation: null,
    });
    expect(pageOf('P3')).toMatchObject({ question: null, questionNote: null });
  });

  it('says when a text describes an earlier statement', () => {
    const explanations = new Map(
      [...states.explanationsByProblem].map(([id, rows]) => [
        id,
        rows.map((row) => ({ ...row, state: 'out_of_date' as const })),
      ]),
    );
    const question = must(states.questionByProblem, 'P2');
    const questionByProblem = new Map(states.questionByProblem).set('P2', {
      ...question,
      state: 'out_of_date',
    });
    const index = { ...states, explanationsByProblem: explanations, questionByProblem };
    const page = (id: string) => buildProblemPage(index, must(index.problems, id));
    expect(page('P7').explanation?.note).toContain('describes the earlier version');
    expect(page('P2').questionNote).toContain('describes the earlier version');
  });
});

describe('the answer to a settled question', () => {
  const page = (changes: { answered?: string[]; explanation_id?: string }) => {
    const explanation = must(states.explanationsByProblem, 'P7')[0];
    const row = {
      problem_id: 'P7',
      explanation_id: changes.explanation_id ?? explanation?.id ?? '',
      body_json: [{ text: 'Yes.', cites: ['w'] }],
      citations_json: [
        { id: 'w', title: 'Wikipedia: Heat', url: 'https://en.wikipedia.org/wiki/Heat' },
      ],
      based_on_json: [],
      state: 'ai_checked' as const,
      model: 'm',
      prompt_version: 'p',
      created_at: '2026-12-27T00:00:00Z',
    };
    const index = {
      ...states,
      answered: new Set(changes.answered ?? ['P7']),
      outcomeByProblem: new Map([['P7', row]]),
    };
    return buildProblemPage(index, must(index.problems, 'P7'));
  };

  it('shows with its sources', () => {
    expect(page({})).toMatchObject({
      outcome: { body: [{ text: 'Yes.' }] },
      credits: expect.stringContaining('Wikipedia: Heat'),
    });
  });

  it('takes the place of the short answer of a list', () => {
    const data = buildStates();
    const listed = [...states.answered].find((id) => pageOf(id).listed) ?? '';
    const statement = data.statements.find((row) => row.problem_id === listed);
    for (const row of data.statement_versions) {
      if (row.statement_id === statement?.id) {
        row.context_json = {
          ...row.context_json,
          facts: [
            { name: 'The answer', value: 'No' },
            { name: 'Year', value: '1539' },
          ],
        };
      }
    }
    const explanation = must(states.explanationsByProblem, 'P7')[0];
    if (!explanation) throw new Error('There is no explanation');
    data.explanations.push({ ...explanation, id: `${listed}.en.v1`, problem_id: listed });
    const built = () => pageOf(listed, indexDataset(data, { asOf: SAMPLE_AS_OF, sample: true }));
    const names = () => built().listed?.facts.map(({ name }) => name);
    expect(built().answer?.text).toBe('No');
    expect(names()).toEqual(['Year']);
    data.outcomes.push({
      problem_id: listed,
      explanation_id: `${listed}.en.v1`,
      body_json: [{ text: 'No.', cites: [] }],
      citations_json: [],
      based_on_json: [],
      state: 'ai_checked',
      model: 'm',
      prompt_version: 'p',
      created_at: '2026-12-27T00:00:00Z',
    });
    expect(built().answer).toBeNull();
    expect(names()).toEqual(['Year']);
  });

  it('goes when a source stops agreeing, or the text it belongs to is replaced', () => {
    expect(page({ answered: [] }).outcome).toBeNull();
    expect(page({ explanation_id: 'P7.en.v99' }).outcome).toBeNull();
  });
});

describe('the last news on a question', () => {
  const page = (id: string) => {
    const data = structuredClone(states.data);
    data.news.push({
      problem_id: id,
      dated: '2026-12-16',
      text: 'Somebody found a sign of it.',
      source_title: 'Nature',
      source_url: 'https://example.org/news',
      created_at: '2099-01-01T00:00:00Z',
    });
    return pageOf(id, indexDataset(data, { asOf: SAMPLE_AS_OF, sample: true }));
  };

  it('shows with its date and source, and changes no status', () => {
    const { news, dates, claimed, open } = page('P905');
    expect(news).toEqual({
      at: '2026-12-16',
      text: 'Somebody found a sign of it.',
      source: 'Nature',
      url: 'https://example.org/news',
    });
    expect(dates.lastChanged).toBe('2099-01-01T00:00:00.000Z');
    expect({ claimed, open }).toEqual({
      claimed: pageOf('P905').claimed,
      open: pageOf('P905').open,
    });
    expect(pageOf('P905').news).toBeNull();
  });

  it('may be a claimed proof, so the page does not say that we know of none', () => {
    const NONE = 'Open. We know of no claimed proof.';
    const headlines = (shown: ReturnType<typeof pageOf>) =>
      shown.statements.map(({ headline }) => headline);
    const ids = states.data.problems
      .filter(({ lifecycle }) => lifecycle === 'active')
      .map(({ id }) => id)
      .filter((id) => headlines(pageOf(id)).includes(NONE));
    expect(ids).not.toEqual([]);
    for (const id of ids) {
      expect(headlines(page(id))).toContain('Listed as open.');
      expect(headlines(page(id))).not.toContain(NONE);
    }
  });

  it('stays off pages about medicine', () => {
    expect(page('P949').news).toBeNull();
  });
});

describe('what volunteers agreed on', () => {
  const shared = { answers: 2, decided_at: '2099-01-01T00:00:00Z' };
  const page = (id: string) =>
    pageOf(
      id,
      indexDataset(states.data, {
        asOf: SAMPLE_AS_OF,
        sample: true,
        volunteers: [
          { ...shared, job: 'claim-mo-1', problem: id, kind: 'claim', verdict: 'part' },
          {
            ...shared,
            job: `year-${id}`,
            problem: id,
            kind: 'year',
            year: 1994,
            year_published: 1995,
            source_url: 'https://www.example.org/paper',
            is_quote_found: true,
          },
          {
            ...shared,
            job: `news-${id}`,
            problem: id,
            kind: 'news',
            found: true,
            date: '2026-11',
            source_url: 'https://example.org/unread',
            is_quote_found: false,
          },
        ],
      }),
    );

  it('shows with its source, and changes no status', () => {
    const { volunteers, dates, claimed, open } = page('P905');
    expect(volunteers).toEqual([
      {
        at: shared.decided_at,
        text: 'Volunteers’ AI agents compared a proof that Lean accepted with the question. They say that it answers a part of the question.',
        url: 'https://lefttosolve.com/problem/mo-1',
        source: 'lefttosolve.com',
      },
      {
        at: shared.decided_at,
        text: 'Volunteers’ AI agents found when it was first answered: 1994.',
        url: 'https://www.example.org/paper',
        source: 'example.org',
      },
    ]);
    expect(dates.lastChanged).toBe('2099-01-01T00:00:00.000Z');
    expect({ claimed, open }).toEqual({
      claimed: pageOf('P905').claimed,
      open: pageOf('P905').open,
    });
  });

  it('stays off pages about medicine', () => {
    expect(page('P949').volunteers).toEqual([]);
  });
});

describe('a page about medicine', () => {
  it('says that it is not medical advice, and shows no question that was written for lists', () => {
    expect(states.data.questions.some((row) => row.problem_id === 'P949')).toBe(true);
    expect(pageOf('P949')).toMatchObject({
      caution: expect.stringContaining('not medical advice'),
      question: null,
      questionNote: null,
      explanation: null,
    });
    expect(pageOf('P941').caution).toBeNull();
  });
});

describe('what only a source tells us', () => {
  it('links the headline to a source that says the same', () => {
    const page = pageOf('P905');
    const link = page.claimed[0]?.text.find((part) => typeof part !== 'string' && part.href);
    expect(link).toMatchObject({ text: 'Source: Formal Conjectures' });
  });

  it('does not say that nothing is open when a variant is', () => {
    expect(pageOf('P905')).toMatchObject({ open: [], openElsewhere: true });
    expect(pageOf('P903').openElsewhere).toBe(false);
  });

  it('knows when nothing outside the first screen is claimed', () => {
    const page = pageOf('P903');
    const parts = page.statements.length;
    expect(page.claimedElsewhere).toBe(parts > page.claimed.length + page.open.length);
  });
});

describe('a sentence for a part that only has a name from code', () => {
  const page = (sentences: Readonly<Record<string, string>>, id: string) => {
    const data = structuredClone(states.data);
    for (const [statement_id, text] of Object.entries(sentences)) {
      data.part_sentences.push({
        statement_id,
        text,
        based_on_json: [],
        state: 'ai_checked',
        model: 'm',
        prompt_version: 'p',
        created_at: '2026-12-28T00:00:00Z',
      });
    }
    return pageOf(id, indexDataset(data, { asOf: SAMPLE_AS_OF, sample: true }));
  };

  it('shows where no explanation describes the part, and never replaces one that does', () => {
    const [described] = must(states.explanationsByProblem, 'P7')[0]?.body_json.parts ?? [];
    if (!described) throw new Error('The explanation describes no part');
    const plainOf = (id: string, texts: Readonly<Record<string, string>>) =>
      page(texts, id).statements.map((each) => each.plain);
    expect(plainOf('P7', { [described.statement_id]: 'Other.' })).toContain(described.plain.text);
    const bare = [...states.statementsByProblem].find(
      ([id]) => !states.explanationsByProblem.has(id),
    );
    const [id, [statement] = []] = bare ?? [];
    if (!id || !statement) throw new Error('Every problem has an explanation');
    expect(plainOf(id, { [statement.id]: 'It is finite.' })).toContain('It is finite.');
  });
});
