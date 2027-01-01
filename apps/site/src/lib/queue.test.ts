import type { AgentJob } from '@whatssettled/core/at-work';
import { describe, expect, it } from 'vitest';
import { jobsFile } from '../jobs/build.ts';
import { queueFile, ringJobs } from '../jobs/queue.ts';
import { dotAt, drawRings, pathOf, placesOf, SIZE, sizeOf } from './queue.ts';
import { states } from './testing.ts';

const rings = [{ math: 40, life: 20, any: 2 }, { math: 200, society: 100 }, { math: 500 }, {}];
const drawn = drawRings(rings);
const job = (question: string, kind: AgentJob['kind'] = 'news'): AgentJob => ({
  kind,
  is_review: false,
  problem: 'P1',
  question,
  field: 'physics',
});

it('counts every job once, by priority and area', () => {
  const { jobs } = jobsFile(states);
  const file = queueFile(states, jobs);
  expect(file.rings).toHaveLength(4);
  expect(file.rings.reduce((sum, ring) => sum + sizeOf(ring), 0)).toBe(jobs.length);
  expect(file.fields.mathematics).toEqual({ name: 'Mathematics', area: 'math' });
});

describe('the drawing of the queue', () => {
  it('has a dot for each job, inside the picture and further out in each ring', () => {
    expect(drawn.map(({ dots }) => dots.length)).toEqual([62, 300, 500, 0]);
    const far = drawn.map(({ dots }) =>
      dots.map(({ x, y }) => Math.hypot(x - SIZE / 2, y - SIZE / 2)),
    );
    expect(Math.max(...far.flat())).toBeLessThan(SIZE / 2);
    expect(Math.max(...(far[0] ?? []))).toBeLessThan(Math.min(...(far[1] ?? [])));
    expect(drawn[0]?.dots.filter(({ area }) => area === 'life')).toHaveLength(20);
    expect(pathOf([{ x: 1, y: 2, area: 'math' }])).toBe('M1.0 2.0h0');
  });

  it('is empty without jobs', () => {
    expect(drawRings([{}, {}, {}, {}])).toEqual([]);
  });
});

it('finds the dot at a point, with its place in its area, and nothing outside', () => {
  const [first] = drawn;
  const life = first?.dots.filter(({ area }) => area === 'life') ?? [];
  for (const [nth, dot] of life.entries())
    expect(dotAt(drawn, dot.x, dot.y)).toEqual({ ...dot, ring: 0, nth });
  expect(dotAt(drawn, 0, 0)).toBeNull();
});

it('has a job for every dot', () => {
  const { jobs } = jobsFile(states);
  const { rings } = queueFile(states, jobs);
  const sizes = ringJobs(jobs).map((ring) =>
    Object.fromEntries(Object.entries(ring).map(([area, list]) => [area, list.length])),
  );
  expect(sizes).toEqual(rings);
});

describe('the dots of jobs that agents have', () => {
  it('stand in the ring of their kind and the color of their area, and stay there', () => {
    const [news] = placesOf([job('A')], drawn, () => 'life');
    expect(drawn[0]?.dots).toContainEqual({ x: news?.x, y: news?.y, area: 'life' });
    const [proof] = placesOf([job('A', 'claim')], drawn, () => 'society');
    expect(drawn[1]?.dots).toContainEqual({ x: proof?.x, y: proof?.y, area: 'society' });
    expect(placesOf([job('B'), job('A')], drawn, () => 'life')).toContainEqual(news);
  });

  it('leave no job out, because that would tell which ones are tests', () => {
    const many = Array.from({ length: 24 }, (_, i) => job(`Question ${i}`));
    expect(placesOf(many, drawn, () => 'engineering')).toHaveLength(24);
  });
});
