import {
  defineAdapter,
  type FactsInput,
  type HttpClient,
  nameActor,
  type ParsedRecord,
  type RawItem,
  readStatus,
  stripTags,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const CHECKER = 'Andrew Sutherland';
const OPENAI = 'https://github.com/openai/math/tree';

const fieldsSchema = z.object({
  /** Family number in openai/math, whose scope document the page links to. */
  family: z.string(),
  challenge: z.string(),
  result: z.string(),
  updated: z.iso.date(),
  finished: z.boolean(),
  commit: z.string(),
  /** The declarations in Formal Conjectures whose text he found to be the same. */
  same_text: z.object({ file: z.string(), names: z.array(z.string()).min(1) }).nullable(),
});
type Fields = z.output<typeof fieldsSchema>;

/** Numbers and times are taken out before a result is looked up. */
const RESULTS = {
  'every check passes': 'passed',
  'all checks pass': 'passed',
} as const;

function text(html: string): string {
  return stripTags(html).replace(/\s+/g, ' ').trim();
}

/** The pages that the news on his home page calls a verification. */
export function checkPages(home: string): string[] {
  const slugs = new Set<string>();
  for (const [sentence] of home.matchAll(/Verification of[^\n]*/g)) {
    for (const [, slug = ''] of sentence.matchAll(/href="([a-z0-9-]+)\/?"/g)) slugs.add(slug);
  }
  return [...slugs];
}

async function* fetchPages(http: HttpClient): AsyncIterable<RawItem> {
  const { body } = await http.get(manifest.homeUrl);
  for (const slug of checkPages(body)) {
    const url = `${manifest.homeUrl}${slug}/`;
    yield { name: slug, url, body: (await http.get(url)).body, context: {} };
  }
}

/** "Matches Formal Conjectures" on the part of the page about one challenge. */
function sameText(section: string): Fields['same_text'] {
  const found =
    /<code>(FormalConjectures\/[^<]+\.lean)<\/code><\/a> \([^)]*\): ((?:<code class="name">[^<]+<\/code>(?:, )?)+)/.exec(
      section,
    );
  if (!found?.[1] || !found[2]) return null;
  const names = [...found[2].matchAll(/<code class="name">([^<]+)</g)].flatMap(([, name]) =>
    name ? [name] : [],
  );
  return { file: found[1], names };
}

function stampOf(html: string): { updated: string; finished: boolean } {
  const stamp = /Page last updated (\d{4}-\d{2}-\d{2})[^<]*/.exec(html);
  if (!stamp?.[1]) throw new Error('The page does not say when it was updated');
  return {
    updated: stamp[1],
    finished: /All checks have finished|All \d+ checks passed/.test(stamp[0]),
  };
}

function parsePage(item: RawItem): ParsedRecord[] {
  const html = item.body;
  const stamp = stampOf(html);
  const family = /openai\/math\/blob\/[0-9a-f]+\/lean\/docs\/(\d+)\.md/.exec(html)?.[1];
  const commit = /openai\/math\/tree\/([0-9a-f]{40})/.exec(html)?.[1];
  const table = /<table>\s*<tr><th>Challenge<\/th>.*?<\/table>/s.exec(html)?.[0];
  if (!family || !commit || !table) {
    // A page of its own design. Its checks are written down by hand, and this
    // record shows in the data when it appears or changes.
    const title = text(/<h1>(.*?)<\/h1>/s.exec(html)?.[1] ?? item.name);
    return [{ native_id: item.name, url: item.url, title, fields: stamp }];
  }

  const sections = new Map(
    html
      .split(/<h2 id="/)
      .slice(1)
      .map((part) => [part.slice(0, part.indexOf('"')), part]),
  );
  const headings = [...table.matchAll(/<th>(.*?)<\/th>/gs)].map(([, cell = '']) => text(cell));
  const resultColumn = headings.findIndex((heading) => /^(Result|Verdict)\b/.test(heading));
  return [...table.matchAll(/<tr>(<td>.*?)<\/tr>/gs)].flatMap(([, row = '']) => {
    const cells = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map(([, cell = '']) => cell);
    const [first = ''] = cells;
    // He also checks statements that he wrote himself, which are nobody's claim.
    if (text(first).includes('(ours')) return [];
    const challenge = text(first.replace(/<span[^>]*>.*?<\/span>/gs, '')).replace(/\.lean$/, '');
    const result = text(
      /<span class="ok">.*?<\/span>/s.exec(cells[resultColumn] ?? '')?.[0] ??
        cells[resultColumn] ??
        '',
    );
    const same_text = sameText(sections.get(challenge) ?? '');
    if (first.includes('matches Formal Conjectures') && !same_text) {
      throw new Error(`${item.name} does not say what ${challenge} matches`);
    }
    const fields: Fields = { family, challenge, result, ...stamp, commit, same_text };
    return [{ native_id: `${item.name}/${challenge}`, url: item.url, title: challenge, fields }];
  });
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  // The home page does not change when a page it links to does.
  probe: async () => null,
  fetch: ({ http }) => fetchPages(http),
  parse: parsePage,

  emit(record): FactsInput {
    const parsed = fieldsSchema.safeParse(record.fields);
    if (!parsed.success) {
      if (record.fields.challenge === undefined) return {};
      throw parsed.error;
    }
    const { family, challenge, result, updated, finished, commit, same_text } = parsed.data;
    const value = readStatus(RESULTS, result.replace(/ \d+ /g, ' '));
    const checker = nameActor(CHECKER);
    const key = 'check';
    const said = {
      claim_key: key,
      value,
      actor_id: checker.id,
      method: 'ran_checker',
      method_detail: `Comparator and several independent kernels, run with Claude Code, on openai/math at ${commit.slice(0, 8)}`,
      evidence_key: null,
      source_url: record.url,
      asserted_at: updated,
      date_moves: true,
    } as const;
    return {
      actors: [checker],
      claims: [
        {
          key,
          kind: 'result',
          title: challenge,
          claimed_at: null,
          not_shown: null,
          source_url: record.url,
          actor_ids: [checker.id],
          same_as: `openai-math:${family}#lean:${challenge}`,
          about: (same_text?.names ?? []).map((name) => ({
            lean_name: name,
            file: same_text?.file ?? null,
            effect: 'proves' as const,
          })),
        },
      ],
      evidence: [
        {
          key: 'source',
          claim_key: key,
          kind: 'checker_log',
          url: record.url,
          version_ref: commit,
          external_id: null,
          details_json: { proof: `${OPENAI}/${commit}/lean` },
          stance: 'supports',
        },
      ],
      assertions: finished
        ? [
            { ...said, dimension: 'machine_checked' },
            { ...said, dimension: 'replicated' },
          ]
        : [],
    };
  },

  shapeOf: (item) => parsePage(item).map((record) => record.fields),
  guards: { minRecords: 20, maxChangePct: 5, maxGonePct: 5 },
});
