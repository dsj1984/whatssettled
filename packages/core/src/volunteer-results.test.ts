import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ID_PATTERNS } from './ids.ts';
import { resultsBy, resultsOn, VOLUNTEER_RESULTS } from './volunteer-results.ts';

const PUBLIC = new URL('../../../apps/site/public', import.meta.url);

describe('results of volunteers', () => {
  it.each(VOLUNTEER_RESULTS)('$problem is complete, and its files are there', (result) => {
    expect(result.problem).toMatch(ID_PATTERNS.problem);
    expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.person.account).toMatch(/^(?:github|google):\d+$/);
    expect(result.files.length).toBeGreaterThan(0);
    for (const { path } of result.files) expect(existsSync(`${PUBLIC.pathname}${path}`)).toBe(true);
    if (result.state !== 'claimed') expect(result.reason).toBeDefined();
  });

  it('finds them by problem and by person', () => {
    const [first] = VOLUNTEER_RESULTS;
    expect(resultsOn('P29456')).toContain(first);
    expect(resultsOn('P1')).toEqual([]);
    expect(resultsBy(['google:1', 'github:20933070'])).toContain(first);
    expect(resultsBy(['github:2093307'])).toEqual([]);
  });
});
