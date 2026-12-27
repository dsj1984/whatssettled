import { expect, it } from 'vitest';
import { feedPath, feeds, feedXml } from './feeds.ts';
import { recentChanges } from './lists.ts';
import { states } from './testing.ts';

const all = feeds(states);
const xmlOf = (slug: string) => {
  const feed = all.find((each) => each.slug === slug);
  if (!feed) throw new Error(`There is no feed ${slug}`);
  return feedXml(states, feed);
};

it('has one feed for everything, each area and each whole field, with addresses of their own', () => {
  const slugs = all.map(({ slug }) => slug);
  expect(slugs).toEqual(expect.arrayContaining(['all', 'life', 'mathematics']));
  expect(new Set(slugs.map(feedPath)).size).toBe(slugs.length);
  expect(slugs.some((slug) => slug.includes('/'))).toBe(false);
});

it('gives each change an ID that lasts, what happened and how well it is checked', () => {
  const xml = xmlOf('all');
  const { items } = recentChanges(states, 50);
  expect(items.length).toBeGreaterThan(0);
  expect(xml.match(/<entry>/g)).toHaveLength(items.length);
  for (const { id, state } of items) {
    expect(xml).toContain(`<id>tag:whatssettled.com,2026:change/${id}</id>`);
    expect(xml).toContain(`Status now: ${state.text}.`);
  }
  expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;)/);
});

it('is a feed without entries where nothing moved', () => {
  const xml = xmlOf('life');
  expect(xml).not.toContain('<entry>');
  expect(xml).toContain(`<updated>${states.asOf}</updated>`);
});

it('leaves out control characters, which XML does not allow', () => {
  const [first] = recentChanges(states, 1).items;
  const problem = states.data.problems.find(({ id }) => first?.path.includes(id));
  if (!problem) throw new Error('The sample has no change');
  const { title } = problem;
  problem.title = `A\u0002B\u000bC ${title}`;
  try {
    // A copy, because lists are kept for each index.
    expect(feedXml({ ...states }, { slug: 'all', name: 'All', page: '/' })).toContain(
      '<title>ABC ',
    );
  } finally {
    problem.title = title;
  }
});
