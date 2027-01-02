import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter, deviceOf } from './index.ts';

// 55 of the recalls and a few that say nothing of the cause, as they were on 2027-01-02.
const item = {
  name: 'recalls.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/recalls.json'), 'utf8'),
  context: {},
};

/** What a fetch asks for, with an answer for each address. */
async function fetchWith(answer: (url: string) => string) {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    return { status: 200, body: answer(url), etag: null };
  };
  const items = [];
  const context = { http: { get }, repoRoot: '', known: () => [], asked: () => [] };
  for await (const each of adapter.fetch(context)) items.push(each);
  return { asked, items };
}

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Device Design"', '"Bad luck"') },
});

const entry = {
  cfres_id: '1',
  res_event_number: '9',
  recalling_firm: 'Acme',
  recall_status: 'Terminated',
  event_date_initiated: '2020-02-03',
  event_date_terminated: '2021-04-05',
  openfda: { device_name: 'Pump, Infusion' },
};
const read = (...causes: string[]) => {
  const entries = causes.map((root_cause_description) => ({ ...entry, root_cause_description }));
  return readItem(adapter, { ...item, body: JSON.stringify({ entries }) }).map((record) =>
    emitFacts(adapter, record),
  );
};

it('names the device as people do', () => {
  expect(deviceOf('Pump, Infusion')).toBe('infusion pump');
  expect(deviceOf('Prosthesis, Hip, Semi-Constrained, Uncemented')).toBe('hip prosthesis');
  expect(deviceOf('System, X-Ray, Fluoroscopic')).toBe('X-ray system');
  expect(deviceOf('Continuous, Ventilator, Home Use')).toBe('continuous ventilator');
  expect(deviceOf(undefined)).toBeNull();
});

it('gives the causes that were found', () => {
  expect(read('Device Design', 'Packaging')).toMatchObject([
    {
      page: {
        title: 'What went wrong with the infusion pump that Acme recalled on February 3, 2020?',
      },
      positions: [{ value: 'solved_unspecified', asserted_at: '2021-04-05' }],
      statements: [
        {
          context_json: {
            facts: expect.arrayContaining([
              { name: 'The answer', value: 'The design of the device, and the packaging' },
            ]),
          },
        },
      ],
    },
  ]);
});

it('is open when nobody found the cause, and silent when the list does not say', () => {
  expect(read('Unknown/Undetermined by firm')).toMatchObject([
    { positions: [{ value: 'stated_open' }] },
  ]);
  expect(read('Other')).toEqual([]);
  // The recall is over, and the list was never brought up to date.
  expect(read('Under Investigation by firm')).toEqual([]);
});

it('asks for the recalls of each year, and then for what they say', async () => {
  const { asked, items } = await fetchWith((url) =>
    JSON.stringify(
      url.includes('enforcement')
        ? { results: [{ term: 9 }] }
        : { meta: { results: { total: 1 } }, results: [entry] },
    ),
  );
  expect(items).toHaveLength(1);
  expect(asked.at(-1)).toContain('recall.json?search=res_event_number:("9")');
  expect(asked.filter((url) => url.includes('recall.json'))).toHaveLength(1);
});
