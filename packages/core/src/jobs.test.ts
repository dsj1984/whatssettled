import { expect, it } from 'vitest';
import { isKnownPage, isSameTitle, samePage } from './jobs.ts';

it('writes the addresses of one paper alike', () => {
  for (const same of [
    'abs/2206.15475',
    'pdf/2206.15475v3',
    'html/2206.15475v1',
    'pdf/2206.15475.pdf',
  ]) {
    expect(samePage(`https://arxiv.org/${same}`)).toBe('10.48550/arxiv.2206.15475');
  }
  expect(samePage('https://doi.org/10.48550/arXiv.2206.15475')).toBe('10.48550/arxiv.2206.15475');
  const copy = 'pmc.ncbi.nlm.nih.gov/articles/pmc12';
  expect(samePage('https://pmc.ncbi.nlm.nih.gov/articles/PMC12/pdf/#page=6')).toBe(copy);
  expect(samePage('https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12/')).toBe(copy);
});

it('knows every page of a website that it knows as a whole', () => {
  const known = new Set(['oqp.example/*', 'body.example', 'body.example/list']);
  expect(isKnownPage(known, 'https://oqp.example/solved-problems')).toBe(true);
  expect(isKnownPage(known, 'https://body.example/list/')).toBe(true);
  expect(isKnownPage(known, 'https://body.example/other')).toBe(false);
});

it('knows a title inside a longer one, but not one of a few common words', () => {
  const title = '23 unsolved problems in hydrology';
  expect(isSameTitle(title, 'The 23 Unsolved Problems in Hydrology: a community view')).toBe(true);
  expect(isSameTitle(title, '123 unsolved problems in hydrology')).toBe(false);
  expect(isSameTitle('Open problems in physics', 'Open problems in physics of sand')).toBe(false);
});
