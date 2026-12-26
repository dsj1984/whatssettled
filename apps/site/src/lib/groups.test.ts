import { expect, it } from 'vitest';
import { LEAST_IN_GROUP, materialKeys, sortIntoGroups } from './groups.ts';

const times = (n: number, ...keys: string[]) => Array.from({ length: n }, () => keys);

it('sorts an entry by the narrowest key that enough others share', () => {
  const keys = [
    ...times(LEAST_IN_GROUP, 'cats', 'mammals'),
    ...times(LEAST_IN_GROUP - 1, 'dogs', 'mammals'),
    ...times(1, 'seals', 'mammals'),
  ];
  const groups = sortIntoGroups(keys);
  expect(groups.slice(0, LEAST_IN_GROUP)).toEqual(Array(LEAST_IN_GROUP).fill('cats'));
  expect(groups.slice(LEAST_IN_GROUP)).toEqual(Array(LEAST_IN_GROUP).fill('mammals'));
});

it('puts what is left into one group', () => {
  expect(sortIntoGroups([['a', 'b'], ['c'], []])).toEqual(['the rest', 'the rest', 'the rest']);
});

it('sorts predicted materials by lab, chemistry and the score they had before anyone tried them', () => {
  const keysOf = (source: string, fields: Record<string, string>) =>
    materialKeys({ source, id: '', text: (name) => fields[name] ?? '' }).filter(Boolean);
  expect(keysOf('alab', { formula: 'Ba6Na2Ta2V2O17' })).toEqual(['alab, O', 'alab']);
  expect(keysOf('arc-melting', { formula: 'ZrNiSn' })[0]).toBe('arc-melting, only metals');
  const scored = keysOf('high-entropy-borides', { formula: 'HfNbTaTiZrB10', efa: '120' });
  expect(scored).toHaveLength(3);
  expect(scored[0]).toMatch(/^high-entropy-borides, B, /);
});
