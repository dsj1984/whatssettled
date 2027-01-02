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

const page = (body: string, name = 'Beal_conjecture') =>
  `<script>RLCONF={"wgPageName":${JSON.stringify(name)},"wgRevisionId":7};</script>${body}`;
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
  it('reads the page of an article, not the closed API, and notes its revision', async () => {
    const client = http(page('<p>Text.</p>'));
    expect(await createReferenceReader(client).read(LINK)).toEqual({
      origin: 'wikipedia',
      title: 'Wikipedia: Beal conjecture',
      url: 'https://en.wikipedia.org/wiki/Beal_conjecture',
      revision: '7',
      text: 'Text.',
    });
    expect(client.urls).toEqual(['https://en.wikipedia.org/wiki/Beal_conjecture']);
  });

  it('names the article that a redirect leads to', async () => {
    const client = http(page('<p>Text.</p>', 'Artin"s_law,_new'));
    expect(await createReferenceReader(client).read(LINK)).toMatchObject({
      title: 'Wikipedia: Artin"s law, new',
      url: 'https://en.wikipedia.org/wiki/Artin%22s_law,_new',
    });
  });

  it('moves the section that a link names up behind the opening', async () => {
    const long = `<p>${'a'.repeat(5000)}</p><h2 id="Early">Early</h2><p>b</p><h2 id="History">History</h2><p>c</p>`;
    const read = async (link: string) =>
      (await createReferenceReader(http(page(long))).read(link))?.text;
    expect(await read(LINK)).toBe(`${'a'.repeat(3000)}\n[…]\n# History\nc`);
    for (const link of [
      LINK.replace('History', 'Gone'),
      LINK.replace('History', '%'),
      LINK.split('#')[0] ?? '',
    ]) {
      expect(await read(link)).toBe(`${'a'.repeat(5000)}\n# Early\nb\n# History\nc`);
    }
  });

  it('skips pages without text or that only point elsewhere', async () => {
    const read = (body: string) => createReferenceReader(http(page(body))).read(LINK);
    expect(await read('<div>Nothing</div>')).toBeNull();
    expect(await read('<p>May refer to:</p><table class="dmbox-disambig"></table>')).toBeNull();
  });

  it('tries again later when a page does not say its revision', async () => {
    const read = createReferenceReader(http('<p>Text.</p>')).read(LINK);
    await expect(read).rejects.toThrow(ReferenceUnavailable);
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
    expect(await reader.readSourceFile('https://github.com/a/b/blob/main/c/D.lean#L3', 'abc')).toBe(
      'theorem',
    );
    expect(client.urls).toEqual(['https://raw.githubusercontent.com/a/b/abc/c/D.lean']);
    expect(await reader.readSourceFile('https://lefttosolve.com/p/x', null)).toBeNull();
  });
});
