import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter, checkPages } from './index.ts';

const DIR = path.join(import.meta.dirname, 'fixtures');
const read = (name: string) => readFileSync(path.join(DIR, `${name}.html`), 'utf8');
const page = (name: string, body = read(name)) => ({
  name,
  url: `${adapter.manifest.homeUrl}${name}/`,
  body,
  context: {},
});
const items = readdirSync(DIR)
  .map((file) => path.basename(file, '.html'))
  .filter((name) => name !== 'home')
  .map((name) => page(name));

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: page('beal', read('beal').replace('every check passes', 'one check failed')),
});

const factsOf = (name: string, challenge: string, body?: string) => {
  const records = readItem(adapter, page(name, body));
  const record = records.find((each) => each.title === challenge);
  if (!record) throw new Error(`${name} has no ${challenge}`);
  return emitFacts(adapter, record);
};

describe('sutherland', () => {
  it('finds the verification pages in the news, and nothing else', async () => {
    expect(checkPages(read('home'))).toEqual(
      'openai-bsd abc-lean beal alpoge-anon-claude abc leopoldt schanuel vojta zilber-pink erh exotic4sphere shortgrh grh flt'.split(
        ' ',
      ),
    );
    const asked: string[] = [];
    const http = {
      get: async (url: string) => {
        asked.push(url);
        return { status: 200, body: read('home'), etag: null };
      },
    };
    for await (const _ of adapter.fetch({ http, repoRoot: '', known: () => [], asked: () => [] }));
    expect(asked).toHaveLength(15);
    expect(asked[1]).toBe('https://math.mit.edu/~drew/openai-bsd/');
  });

  it('adds his check to the claim by OpenAI, about the statements with the same text', () => {
    const file = 'FormalConjectures/Wikipedia/ABC.lean';
    expect(factsOf('abc', 'ClassicalABC')).toMatchObject({
      claims: [
        {
          same_as: 'openai-math:383#lean:ClassicalABC',
          about: [
            { lean_name: 'abc', file, effect: 'proves' },
            { lean_name: 'abc.variants.lt_constant_mul', file },
            { lean_name: 'abc.variants.quality', file },
          ],
        },
      ],
      assertions: [
        { dimension: 'machine_checked', value: 'passed', asserted_at: '2026-12-15' },
        { dimension: 'replicated', value: 'passed', actor_id: 'andrew-sutherland' },
      ],
    });
  });

  it('reads the page on BSD, which has another table, without his own statement', () => {
    const titles = readItem(adapter, page('openai-bsd')).map((record) => record.title);
    expect(titles).toHaveLength(5);
    expect(titles).not.toContain('EllipticRH');
    expect(factsOf('openai-bsd', 'BSD').claims[0]?.same_as).toBe('openai-math:386#lean:BSD');
  });

  it('says nothing while the checks are still running', () => {
    const body = read('beal').replace('All checks have finished.', 'Checks are running.');
    expect(factsOf('beal', 'Beal', body).assertions).toEqual([]);
  });

  it('stops when a page no longer says what a challenge matches', () => {
    const body = read('beal').replace('<h2 id="Beal">', '<h2 id="renamed">');
    expect(() => readItem(adapter, page('beal', body))).toThrow('what Beal matches');
  });

  it('keeps a page of another design as a record without facts', () => {
    const [record] = readItem(adapter, page('grh'));
    expect(record).toMatchObject({ native_id: 'grh', fields: { updated: '2026-11-27' } });
    expect(record && emitFacts(adapter, record).claims).toEqual([]);
  });
});
