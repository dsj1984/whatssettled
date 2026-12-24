import { describe, expect, it } from 'vitest';
import { compareShapes, shapeOfValues } from './drift.ts';
import { factsSchema } from './facts.ts';
import { checkGuards } from './guards.ts';
import { defineManifest, type SourceManifestInput } from './manifest.ts';
import { keepStored, readStatus, UnknownStatusWordError } from './record.ts';
import { refFromUrl } from './refs.ts';

const many = (value: unknown, count = 30) => Array.from({ length: count }, () => value);

describe('drift', () => {
  const before = shapeOfValues(many({ id: 'a', status: { state: 'open' }, prize: null }));

  it('finds nothing when only values differ', () => {
    const now = shapeOfValues(many({ id: 'b', status: { state: 'closed' }, prize: null }));
    expect(compareShapes(before, now)).toEqual({ added: [], breaking: [] });
  });

  it('logs a new field, and a value where there was only null', () => {
    const now = shapeOfValues(many({ id: 'a', status: { state: 'open' }, prize: '$5', new: 1 }));
    expect(compareShapes(before, now)).toEqual({ added: ['prize: string', 'new'], breaking: [] });
  });

  it('stops at a missing field and at a changed type', () => {
    const now = shapeOfValues(many({ id: 7, status: {}, prize: null }));
    expect(compareShapes(before, now).breaking).toEqual([
      'id was string and is now also number',
      'status.state is missing',
    ]);
  });

  it('lets a rare field come and go', () => {
    const rare = shapeOfValues([...many({ id: 'a' }), { id: 'a', note: 'x' }]);
    expect(compareShapes(rare, shapeOfValues(many({ id: 'a' }))).breaking).toEqual([]);
  });
});

describe('guards', () => {
  const guards = { minRecords: 100, maxChangePct: 5, maxGonePct: 2 };
  const calm = { records: 1000, known: 1000, statusChanged: 50, missing: 20 };

  it('passes up to the limits', () => {
    expect(checkGuards(guards, calm)).toEqual([]);
  });

  it.each([
    [{ records: 99 }, '99 records'],
    [{ statusChanged: 51 }, '51 of 1000 statuses changed'],
    [{ missing: 21 }, '21 of 1000 records are missing'],
  ])('holds on %o', (change, reason) => {
    expect(checkGuards(guards, { ...calm, ...change })).toEqual([expect.stringContaining(reason)]);
  });

  it('allows a few changes in a small source', () => {
    const small = { records: 33, known: 33, statusChanged: 4, missing: 0 };
    expect(checkGuards({ ...guards, minRecords: 30 }, small)).toEqual([]);
  });
});

describe('records', () => {
  it('drops every field the manifest does not list', () => {
    const parsed = {
      native_id: '1',
      url: 'https://a.example/1',
      title: 'T',
      fields: { status: 'open', prose: 'theirs' },
    };
    expect(keepStored(['status'], parsed)).toMatchObject({
      title: null,
      fields: { status: 'open' },
    });
  });

  it('never guesses a status word, even one that names an object method', () => {
    expect(readStatus({ open: 1 }, 'open')).toBe(1);
    expect(() => readStatus({ open: 1 }, 'toString')).toThrow(UnknownStatusWordError);
  });

  it('rejects facts that point at nothing', () => {
    const position = {
      statement_key: 'missing',
      tier: 'formal',
      value: 'maybe',
      original_word: 'maybe',
      source_url: 'https://a.example',
      asserted_at: null,
    } as const;
    const messages = factsSchema
      .safeParse({ positions: [position] })
      .error?.issues.map((issue) => issue.message);
    expect(messages).toEqual([
      'no statement has the key missing',
      'maybe is not a formal position',
    ]);
  });
});

it.each([
  [
    'https://palomar-registry.org/entry.html?id=PALOMAR-2026-10-05-000002&version=1',
    'palomar',
    'PALOMAR-2026-10-05-000002',
  ],
  ['https://doi.org/10.1515/CRLL.1965.218.79', 'doi', '10.1515/crll.1965.218.79'],
  ['https://arxiv.org/abs/2007.03528v2', 'arxiv', '2007.03528'],
  ['https://arxiv.org/pdf/math.NT/0608009', 'arxiv', 'math.NT/0608009'],
  ['https://oeis.org/A000045', 'oeis', 'A000045'],
  ['https://www.erdosproblems.com/3', 'erdos', '3'],
  ['https://example.org/x', 'url', 'https://example.org/x'],
])('refFromUrl reads %s', (url, scheme, value) => {
  expect(refFromUrl(url, 'cites')).toEqual({ scheme, value, relation: 'cites' });
});

it('defineManifest rejects unknown keys, plain http and sources that forbid robots', () => {
  const manifest: SourceManifestInput = {
    id: 'a',
    name: 'A',
    homeUrl: 'https://a.example',
    role: 'registry',
    kind: 'file',
    file: { url: 'https://a.example/x.json' },
    state: 'shadow',
    cadence: 'daily',
    minIntervalMs: 0,
    staleAfterHours: 1,
    upstream: null,
    tiers: ['formal'],
    license: { spdx: null, note: null, checkedAt: '2026-12-23' },
    access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-23' },
    attribution: 'A',
    stores: ['title'],
  };
  expect(defineManifest(manifest).mode).toBe('sweep');
  expect(() => defineManifest({ ...manifest, extra: 1 } as never)).toThrow();
  expect(() => defineManifest({ ...manifest, homeUrl: 'http://a.example' })).toThrow();
  const refused = { ...manifest, access: { ...manifest.access, robotsAllowed: false } };
  expect(() => defineManifest(refused as never)).toThrow('gets no adapter');
});
