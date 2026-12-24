import { defineAdapter, nameActor, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const feedSchema = z.object({
  sources: z.array(
    z.object({
      id: z.string(),
      publisher: z.string(),
      title: z.string(),
      published: z.iso.date(),
      url: z.url(),
    }),
  ),
  algorithms: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      functions: z.array(z.string()).min(1),
      quantumVulnerable: z.boolean(),
      aliases: z.array(z.string()).default([]),
      positions: z.array(
        z.object({
          source: z.string(),
          status: z.string(),
          scope: z.string().optional(),
          start: z.iso.date().optional(),
        }),
      ),
    }),
  ),
});

const positionSchema = z.object({
  status: z.string(),
  /** The use it is about, when the document narrows it. */
  scope: z.string().nullable(),
  /** The first day it applies. Null when it applies since the document came out. */
  start: z.iso.date().nullable(),
  document: z.string(),
  published: z.iso.date(),
  url: z.url(),
});
type Position = z.output<typeof positionSchema>;

const fieldsSchema = z.object({
  algorithm: z.string(),
  aliases: z.array(z.string()),
  use: z.string(),
  publisher: z.string(),
  positions: z.array(positionSchema).min(1),
  quantum_vulnerable: z.boolean(),
});

/**
 * How each word of the feed counts, from its schema guide. A flag asks people to list
 * where an algorithm is used. It is no verdict, and the same agency gives one elsewhere.
 */
const WEIGHTS = {
  approved: 'yes',
  restricted: 'some',
  interim: 'ending',
  deprecated: 'ending',
  'not-approved': 'no',
  disallowed: 'no',
  flagged: null,
  'not-flagged': null,
} as const;

/** What one agency says about an algorithm, over all its documents and all uses. */
export function verdict(positions: readonly Pick<Position, 'status' | 'start'>[]) {
  const weights = (each: typeof positions) =>
    new Set(
      each.map(({ status }) => readStatus(WEIGHTS, status)).filter((weight) => weight !== null),
    );
  const now = weights(positions.filter(({ start }) => start === null));
  const later = weights(positions.filter(({ start }) => start !== null));
  const ends = later.has('no') || later.has('ending');
  if (now.size === 0)
    return ends ? 'being_retired' : later.size > 0 ? 'approved_with_limits' : null;
  if (now.size === 1 && now.has('no')) return 'not_approved';
  if (now.has('yes') || now.has('some')) {
    if (now.size === 1 && now.has('yes')) return ends ? 'being_retired' : 'approved';
    return 'approved_with_limits';
  }
  return 'being_retired';
}

/** Every status with what it is limited to, each once: "approved (SSH), not-approved from 2031-01-01". */
function wordsOf(positions: readonly Position[]): string {
  const words = positions.map(({ status, scope, start }) =>
    [status, scope && `(${scope})`, start && `from ${start}`].filter(Boolean).join(' '),
  );
  return [...new Set(words)].join(', ');
}

/** The feed writes some names without their short form. */
const SHORT_NAMES: Readonly<Record<string, string>> = {
  'U.S. National Institute of Standards and Technology': 'NIST (United States)',
  'U.S. National Security Agency': 'NSA (United States)',
  'NIS Cooperation Group PQC work stream (EU Member States, supported by the European Commission)':
    'NIS Cooperation Group (European Union)',
};

/** "Federal Office for Information Security (BSI), Germany" becomes "BSI (Germany)". */
function shortName(publisher: string): string {
  const [, short, country] = /\(([^()]+)\), ([^,()]+)$/.exec(publisher) ?? [];
  return SHORT_NAMES[publisher] ?? (short ? `${short} (${country})` : publisher);
}

const USES: Readonly<Record<string, string>> = {
  encryption: 'encryption',
  signature: 'digital signatures',
  'key-establishment': 'key exchange',
  hashing: 'hashing',
};

function parseFeed(item: RawItem) {
  const feed = feedSchema.parse(JSON.parse(item.body));
  const documents = new Map(feed.sources.map((source) => [source.id, source]));
  return feed.algorithms.flatMap((algorithm) => {
    const byPublisher = new Map<string, Position[]>();
    for (const { source, status, scope, start } of algorithm.positions) {
      const document = documents.get(source);
      if (!document) throw new Error(`${algorithm.id} cites ${source}, which the feed lacks`);
      const said = byPublisher.get(document.publisher) ?? [];
      said.push({
        status,
        scope: scope ?? null,
        start: start ?? null,
        document: document.title,
        published: document.published,
        url: document.url,
      });
      byPublisher.set(document.publisher, said);
    }
    return [...byPublisher].map(([publisher, positions]) => ({
      native_id: `${algorithm.id}/${nameActor(shortName(publisher), 'organization').id}`,
      url: `${manifest.homeUrl}/blob/main/algorithms/${algorithm.id}.json`,
      title: algorithm.name,
      fields: {
        algorithm: algorithm.id,
        aliases: algorithm.aliases,
        use: algorithm.functions.map((name) => readStatus(USES, name)).join(' and '),
        publisher,
        positions: positions.sort((a, b) => (a.published < b.published ? 1 : -1)),
        quantum_vulnerable: algorithm.quantumVulnerable,
      },
    }));
  });
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  parse: parseFeed,

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const value = verdict(fields.positions);
    const agency = nameActor(shortName(fields.publisher), 'organization');
    const [newest] = fields.positions;
    const title = record.title ?? fields.algorithm;
    const key = `scheme:${fields.algorithm}`;
    return {
      page: {
        key,
        title,
        names: fields.aliases,
        subfields: ['own:cryptography'],
        opens: true,
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'What the agencies say',
          kind: 'natural',
          language: 'en',
          body: `Is ${title} still approved for ${fields.use}?`,
          identity_text: key,
          lean_name: null,
          context_json: {
            our_words: true,
            facts: [
              { name: 'Used for', value: fields.use },
              {
                name: 'A large quantum computer',
                value: fields.quantum_vulnerable ? 'would break it' : 'is not known to break it',
              },
            ],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      actors: [agency],
      positions:
        value === null || !newest
          ? []
          : [
              {
                statement_key: key,
                tier: 'security',
                value,
                original_word: wordsOf(fields.positions),
                source_url: newest.url,
                asserted_at: newest.published,
                said_by: agency.id,
              },
            ],
    };
  },

  shapeOf: (item) => feedSchema.parse(JSON.parse(item.body)).algorithms,

  guards: { minRecords: 150, maxChangePct: 15, maxGonePct: 5 },
});
