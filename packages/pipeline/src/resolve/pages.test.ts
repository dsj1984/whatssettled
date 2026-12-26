import type { Row } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { usedFields } from './pages.ts';

const field = (id: string, parent_id: string | null = null): Row<'fields'> => ({
  id,
  parent_id,
  name: id,
  scheme_code: null,
  openalex_id: null,
  tier: 'empirical',
});

it('keeps a field while it, or a part of it, has a problem', () => {
  const fields = [
    field('ecology'),
    field('ecology/birds', 'ecology'),
    field('zoology'),
    field('zoology/birds', 'zoology'),
  ];
  const problem_fields = [{ problem_id: 'P1', field_id: 'zoology/birds' }];
  expect(usedFields({ fields, problem_fields }).map(({ id }) => id)).toEqual([
    'zoology',
    'zoology/birds',
  ]);
});
