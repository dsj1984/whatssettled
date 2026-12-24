import { type HttpClient, HttpError } from '@whatssettled/adapter-kit';
import { describe, expect, it } from 'vitest';
import {
  arxivId,
  createReferenceReader,
  ReferenceUnavailable,
  wikipediaTitle,
} from './references.ts';

function http(body: string | Error): HttpClient & { urls: string[] } {
  const urls: string[] = [];
  return {
    urls,
    async get(url) {
      urls.push(url);
      if (body instanceof Error) throw body;
      return { status: 200, body, etag: null };
    },
  };
}

const page = (fields: object) =>
  JSON.stringify({
    query: {
      pages: [{ title: 'Beal conjecture', extract: 'Text.', revisions: [{ revid: 7 }], ...fields }],
    },
  });
const paper = (descriptions: object[]) =>
  JSON.stringify({
    data: { attributes: { titles: [{ title: "Roth's\n  theorem" }], descriptions, version: '2' } },
  });
const LINK = 'https://en.wikipedia.org/wiki/Beal_conjecture#History';

describe('links', () => {
  it.each([
    [LINK, 'Beal conjecture'],
    ['https://en.wikipedia.org/wiki/Artin%27s_conjecture', "Artin's conjecture"],
    [
      'https://en.wikipedia.org/wiki/Hadwiger_conjecture_(graph_theory',
      'Hadwiger conjecture (graph theory)',
    ],
    ['https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_mathematics', null],
    ['https://de.wikipedia.org/wiki/Zahl', null],
    ['https://en.wikipedia.org.example.com/wiki/Zahl', null],
    ['not a link', null],
  ])('%s names %s', (link, title) => {
    expect(wikipediaTitle(link)).toBe(title);
  });

  it.each([
    ['https://arxiv.org/abs/2007.03528', '2007.03528'],
    ['https://arxiv.org/pdf/math/0211159v1.pdf', 'math/0211159v1'],
    ['https://example.com/abs/2007.03528', null],
  ])('%s is paper %s', (link, id) => {
    expect(arxivId(link)).toBe(id);
  });
});

describe('createReferenceReader', () => {
  it('reads an article and notes its revision', async () => {
    expect(await createReferenceReader(http(page({}))).read(LINK)).toEqual({
      origin: 'wikipedia',
      title: 'Wikipedia: Beal conjecture',
      url: 'https://en.wikipedia.org/wiki/Beal_conjecture',
      revision: '7',
      text: 'Text.',
    });
  });

  it('skips pages that are missing or only point elsewhere', async () => {
    const missing = page({ missing: true, extract: undefined });
    expect(await createReferenceReader(http(missing)).read(LINK)).toBeNull();
    const fork = page({ pageprops: { disambiguation: '' } });
    expect(await createReferenceReader(http(fork)).read(LINK)).toBeNull();
  });

  it('reads the abstract and version of a paper, from DataCite and not from arXiv', async () => {
    const client = http(
      paper([
        { description: '27 pages', descriptionType: 'Other' },
        { description: 'We show\n  $c>0$.', descriptionType: 'Abstract' },
      ]),
    );
    expect(await createReferenceReader(client).read('https://arxiv.org/abs/2007.03528v1')).toEqual({
      origin: 'arxiv',
      title: "arXiv: Roth's theorem",
      url: 'https://arxiv.org/abs/2007.03528v2',
      revision: '2007.03528v2',
      text: 'We show $c>0$.',
    });
    expect(client.urls).toEqual(['https://api.datacite.org/dois/10.48550%2Farxiv.2007.03528']);
  });

  it('finds a paper with an old number, and skips one without an abstract', async () => {
    const client = http(paper([]));
    const read = createReferenceReader(client).read('https://arxiv.org/abs/math.DG/0211159');
    expect(await read).toBeNull();
    expect(client.urls).toEqual(['https://api.datacite.org/dois/10.48550%2Farxiv.math%2F0211159']);
  });

  it('tells a page that is gone from a site that is down', async () => {
    const reader = (status: number) => createReferenceReader(http(new HttpError(status, LINK)));
    expect(await reader(404).read(LINK)).toBeNull();
    await expect(reader(429).read(LINK)).rejects.toThrow(ReferenceUnavailable);
  });

  it('reads a source file at the commit that was recorded', async () => {
    const client = http('theorem');
    const reader = createReferenceReader(client);
    expect(await reader.readSourceFile('https://github.com/a/b/blob/main/c/D.lean', 'abc')).toBe(
      'theorem',
    );
    expect(client.urls).toEqual(['https://raw.githubusercontent.com/a/b/abc/c/D.lean']);
    expect(await reader.readSourceFile('https://lefttosolve.com/p/x', null)).toBeNull();
  });
});
