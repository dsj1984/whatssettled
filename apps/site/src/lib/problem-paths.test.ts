import type { Problem } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { problemPaths } from './problem-paths.ts';

const problem = (id: string, mergedInto: string | null = null): Problem => ({
  id,
  slug: `slug-${id.toLowerCase()}`,
  title: id,
  lifecycle: mergedInto === null ? 'active' : 'merged',
  successor_id: mergedInto,
  featured_rank: null,
  created_at: '2026-12-23T05:17:00Z',
});

it('follows merges to the end', () => {
  expect(problemPaths([problem('P1'), problem('P2', 'P1'), problem('P3', 'P2')])).toEqual({
    P1: '/p/P1-slug-p1',
    P2: '/p/P1-slug-p1#from-P2',
    P3: '/p/P1-slug-p1#from-P3',
  });
});

it('fails the build on a merge that leads nowhere', () => {
  expect(() => problemPaths([problem('P2', 'P1')])).toThrow('P2');
  expect(() => problemPaths([problem('P1', 'P2'), problem('P2', 'P1')])).toThrow('itself');
});
