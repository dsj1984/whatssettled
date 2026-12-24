import type { Problem } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { survivorOf } from './problem-paths.ts';

const problem = (id: string, mergedInto: string | null = null): Problem => ({
  id,
  slug: `slug-${id.toLowerCase()}`,
  title: id,
  lifecycle: mergedInto === null ? 'active' : 'merged',
  successor_id: mergedInto,
  featured_rank: null,
  created_at: '2026-12-23T05:17:00Z',
});

const byId = (rows: Problem[]) => new Map(rows.map((row) => [row.id, row]));

it('follows merges to the end', () => {
  const rows = [problem('P1'), problem('P2', 'P1'), problem('P3', 'P2')];
  expect(rows.map((row) => survivorOf(row, byId(rows)).id)).toEqual(['P1', 'P1', 'P1']);
});

it('fails the build on a merge that leads nowhere', () => {
  const lost = problem('P2', 'P1');
  expect(() => survivorOf(lost, byId([lost]))).toThrow('P2');
  const circle = [problem('P1', 'P2'), problem('P2', 'P1')];
  expect(() => survivorOf(circle[0] as Problem, byId(circle))).toThrow('itself');
});
