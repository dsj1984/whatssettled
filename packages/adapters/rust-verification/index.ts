import {
  defineAdapter,
  htmlToText,
  listedFacts,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { QUESTIONS } from './names.ts';

/** An expired challenge has no prize any more, and still no proof. */
const STATUSES = { Resolved: 'proved', Open: 'open', Expired: 'open' } as const;

const fieldsSchema = z.object({
  status: z.string(),
  started_on: z.iso.date(),
  reward: z.string().nullable(),
  solved_by: z.string().nullable(),
});

const CHALLENGE = /<h1 id="(challenge-(\d+)-[^"]*)">(.*?)<\/h1>\s*<ul>(.*?)<\/ul>/gs;

interface Challenge {
  id: string;
  number: string;
  name: string;
  /** Such as "Status" and "Open". */
  about: ReadonlyMap<string, string>;
}

/** "Status: Open" */
function entryOf(html: string): readonly [string, string] {
  const [name = '', ...value] = htmlToText(html).split(':');
  return [name.trim(), value.join(':').trim()];
}

function challengesIn(item: RawItem): Challenge[] {
  return [...item.body.matchAll(CHALLENGE)].map(
    ([, id = '', number = '', title = '', list = '']) => ({
      id,
      number,
      name: htmlToText(title).replace(/^Challenge \d+: /, ''),
      about: new Map(
        [...list.matchAll(/<li>(.*?)<\/li>/gs)].map(([, entry = '']) => entryOf(entry)),
      ),
    }),
  );
}

/** "10,000 USD", or "10000 USD". Some challenges have no prize yet. */
function dollars(reward: string): string | null {
  if (!/^[\d,]+ USD$/.test(reward)) return null;
  return `$${Number.parseInt(reward.replaceAll(',', ''), 10).toLocaleString('en-US')}`;
}

/** Pieces of a library that nearly every Rust program uses. Each waits for a proof by computer. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    challengesIn(item).map(({ id, number, name, about }) => ({
      native_id: number,
      url: `${manifest.homeUrl}print.html#${id}`,
      title: name,
      fields: {
        status: about.get('Status') ?? '',
        started_on: (about.get('Start date') ?? '').replaceAll('/', '-'),
        reward: dollars(about.get('Reward') ?? ''),
        solved_by: about.get('Contributors') || null,
      },
    })),

  emit(record) {
    const { status, started_on, reward, solved_by } = fieldsSchema.parse(record.fields);
    const value = readStatus(STATUSES, status);
    const name = record.title ?? '';
    return listedFacts({
      key: `rust-verification:${record.native_id}`,
      title:
        QUESTIONS[Number(record.native_id)] ??
        `Can this be proved of Rust’s standard library: “${name}”?`,
      names: [name],
      label: 'The question',
      question:
        'The Rust language keeps programs from misusing memory. Its standard library contains code that the language itself cannot check. A proof that a computer has checked would show that this part can never misuse memory either.',
      subfield: 'own:software-verification',
      tier: 'formal',
      value,
      word: status,
      url: record.url,
      article: record.url.split('#')[0] ?? record.url,
      facts: [
        { name: 'The challenge', value: name },
        { name: 'Set on', value: started_on },
        ...(reward ? [{ name: 'Prize', value: reward }] : []),
        ...(value === 'proved' && solved_by ? [{ name: 'Proved by', value: solved_by }] : []),
      ],
    });
  },

  shapeOf: (item) => challengesIn(item).map(({ about }) => Object.fromEntries(about)),
  guards: { minRecords: 28, maxChangePct: 20, maxGonePct: 5 },
});
