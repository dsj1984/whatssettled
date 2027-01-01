import type { HttpClient } from '@whatssettled/adapter-kit';
import { reviewPapersSchema } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { findReviews, passagesOf, reviewOf, searchOf, shortAuthors } from './index.ts';

const OPEN = 'Whether people hear a machine as a person remains an open question.';
const xmlOf = (body: string) =>
  `<article><license href="https://creativecommons.org/licenses/by/4.0/"/>
   <abstract><title>Abstract</title><p>We review voices.</p></abstract>
   <body><sec><title>Voices</title>${body}</sec></body></article>`;
const FOUND = {
  pmcid: 'PMC1',
  doi: '10.1000/a',
  title: 'Voices of machines.',
  authorString: 'Wu H, Cai ZG.',
  firstPublicationDate: '2026-04-14',
};

it('copies what calls something open with the sentences around it, and nothing else', () => {
  const before = 'One is far. Two is near. Three is next.';
  const body = `<p>${before} ${OPEN} After it. And again. Too far.</p><p>All is known.</p>`;
  expect(passagesOf(xmlOf(body))).toEqual([
    `Two is near. Three is next. ${OPEN} After it. And again.`,
  ]);
});

it('leaves tables, footnotes and illness out, and puts the surest first', () => {
  const unclear = 'It remains unclear why voices differ.';
  const body = `<p>${unclear}</p><p>Why depression lasts is an open question.</p>
    <table-wrap><p>This is unclear.</p></table-wrap><p>${OPEN}<sup>12</sup></p>`;
  expect(passagesOf(xmlOf(body))).toEqual([OPEN, unclear]);
});

it('keeps a paper only if it may be copied', () => {
  const xml = xmlOf(`<p>${OPEN}</p>`);
  const paper = reviewOf(FOUND, xml);
  expect(reviewPapersSchema.parse({ field: 'psychology', papers: [paper] }).papers).toMatchObject([
    { title: 'Voices of machines', authors: 'Wu and Cai', license: 'CC-BY-4.0' },
  ]);
  expect(paper?.summary).toBe('We review voices.');
  expect(reviewOf(FOUND, xml.replace('/by/', '/by-nc/'))).toBeNull();
  expect(reviewOf({ ...FOUND, title: 'Therapy for depression' }, xml)).toBeNull();
});

it('names one, two or more authors', () => {
  expect(shortAuthors('George B.')).toBe('George');
  expect(shortAuthors('Lange E, von Stockhausen L.')).toBe('Lange and von Stockhausen');
  expect(shortAuthors('Roembke TC, Simonetti ME, Koch I.')).toBe('Roembke et al.');
});

it('reads on until it has enough, and skips what we have', async () => {
  const asked: string[] = [];
  const result = ['PMC1', 'PMC2', 'PMC3'].map((pmcid) => ({ ...FOUND, pmcid }));
  const search: HttpClient = {
    get: async () => ({
      status: 200,
      body: JSON.stringify({ nextCursorMark: 'next', resultList: { result } }),
      etag: null,
    }),
  };
  const texts: HttpClient = {
    get: async (url) => {
      asked.push(url);
      return { status: 200, body: xmlOf(`<p>${OPEN}</p>`), etag: null };
    },
  };
  const tools = { search, texts, log: () => undefined };
  const papers = await findReviews(tools, 'psychology', new Set(['PMC1']), 1, 2027);
  expect(papers.map(({ id }) => id)).toEqual(['PMC2']);
  expect(asked).toHaveLength(1);
  await expect(findReviews(tools, 'botany', new Set(), 1, 2027)).rejects.toThrow('journals');
  expect(searchOf(['A', 'B'], 2027)).toContain('(JOURNAL:"A" OR JOURNAL:"B")');
});
