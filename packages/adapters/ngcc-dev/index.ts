import {
  defineAdapter,
  type HttpClient,
  type ParsedRecord,
  type RawItem,
  readStatus,
  stripTags,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** Two lists of one project: China's competition, and the third round of NIST's signatures. */
const PAGES = ['https://ngcc.dev/reports/index.html', 'https://ngcc.dev/nist/on-ramp.html'];

const findingSchema = z.object({
  id: z.string(),
  severity: z.string(),
  status: z.string(),
  scope: z.string(),
  date: z.iso.date(),
});
type Finding = z.output<typeof findingSchema>;

const fieldsSchema = z.object({
  /** "kem-17" in China's competition, and the name of the scheme in NIST's. */
  candidate: z.string(),
  primitive: z.string(),
  family: z.string(),
  findings: z.array(findingSchema),
});

const PRIMITIVES = {
  sign: 'signature scheme',
  kem: 'key encapsulation scheme',
  kex: 'key exchange scheme',
  hash: 'hash function',
} as const;

/** Whether a finding of this severity means that an attack beats what the design promises. */
const SEVERITIES = { critical: true, high: true, medium: false, low: false, info: false } as const;
/** Whether the finding is shown, or only argued for. A withdrawn one no longer counts. */
const STATUSES = {
  confirmed: true,
  probable: false,
  lead: false,
  'proof-gap': false,
  withdrawn: null,
} as const;
/** Whether it is about the design. A mistake in the submitted code can be repaired. */
const SCOPES = {
  design: true,
  implementation: false,
  'side-channel': false,
  evaluation: false,
} as const;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#x27': "'",
};

function text(html: string): string {
  return stripTags(html)
    .replace(/&(#?\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole)
    .replace(/\s+/g, ' ')
    .trim();
}

function first(pattern: RegExp, row: string): string | null {
  return pattern.exec(row)?.[1] ?? null;
}

/** The first row of a candidate names it, and the rows below hold only findings. */
function candidateOf(row: string) {
  const family = text(first(/class="family">(.*?)<\/td>/s, row) ?? '');
  const number = first(/class="report-id"><a href="[^"]*\/([a-z]+-\d+)\.html"/, row);
  if (number) {
    const name = text(
      first(/<td[^>]*><a href="[^"]*">([^<]+)<\/a> <a class="pdf-link"/, row) ?? '',
    );
    return {
      native_id: number,
      url: `https://ngcc.dev/reports/${number}.html`,
      title: name,
      primitive: number.split('-')[0] ?? '',
      family,
    };
  }
  const name = first(/class="candidate"[^>]*><strong>([^<]+)</, row);
  if (!name) return null;
  return { native_id: name, url: PAGES[1] as string, title: text(name), primitive: 'sign', family };
}

function findingOf(row: string): Finding | null {
  const severity = first(/class="sev sev-([a-z]+)"/, row);
  const id = first(/<code>([^<]+)<\/code> /, row);
  if (!severity || severity === 'none' || !id) return null;
  return {
    id,
    severity,
    status: first(/class="issue-status status-([a-z-]+)"/, row) ?? '',
    scope: first(/class="(?:scope|layer)">([^<]*)</, row) ?? '',
    date: first(/<time datetime="([^"]+)"/, row) ?? '',
  };
}

function parsePage(item: RawItem): ParsedRecord[] {
  const records = new Map<string, ParsedRecord & { findings: Finding[] }>();
  let current: string | null = null;
  // The page also explains its words in tables, which name no candidate.
  for (const [, row = ''] of item.body.matchAll(/<tr>(<td.*?)<\/tr>/gs)) {
    const candidate = candidateOf(row);
    if (candidate) {
      const { native_id, url, title, primitive, family } = candidate;
      const findings: Finding[] = [];
      const fields = { candidate: native_id, primitive, family, findings };
      records.set(native_id, { native_id, url, title, fields, findings });
      current = native_id;
    }
    const finding = findingOf(row);
    if (finding && current) records.get(current)?.findings.push(finding);
  }
  if (records.size === 0) throw new Error(`${item.url} lists no candidates`);
  return [...records.values()].map(({ findings: _, ...record }) => record);
}

async function* fetchPages(http: HttpClient): AsyncIterable<RawItem> {
  for (const url of PAGES) {
    const { body } = await http.get(url);
    yield { name: url.split('/').slice(3).join('/'), url, body, context: {} };
  }
}

function read(findings: readonly Finding[]) {
  const counted = findings
    .map((finding) => ({
      ...finding,
      serious: readStatus(SEVERITIES, finding.severity),
      shown: readStatus(STATUSES, finding.status),
      design: readStatus(SCOPES, finding.scope),
    }))
    .filter(({ shown }) => shown !== null);
  const attacks = counted.filter(({ serious, shown, design }) => serious && shown && design);
  const newest = (each: readonly Finding[]) =>
    each
      .map(({ date }) => date)
      .sort()
      .at(-1) ?? null;
  if (attacks.length > 0) {
    const word = attacks.some(({ severity }) => severity === 'critical') ? 'critical' : 'high';
    const count = attacks.length === 1 ? 'finding' : 'findings';
    return {
      value: 'attack_reported',
      word: `${attacks.length} confirmed design ${count}, severity up to ${word}`,
      at: newest(attacks),
    } as const;
  }
  if (counted.length > 0) {
    const count = counted.length === 1 ? '1 finding' : `${counted.length} findings`;
    return {
      value: 'flaws_reported',
      word: `${count}, none a confirmed design finding of high or critical severity`,
      at: newest(counted),
    } as const;
  }
  return { value: 'no_attack_listed', word: 'no finding', at: null } as const;
}

/** What names a scheme on every list. Its number, or its name where it has none. */
export function schemeKey(candidate: string): string {
  return /^(?:sign|kem|kex|hash)-\d+$/.test(candidate)
    ? `ngcc:${candidate}`
    : `scheme:${slugify(candidate)}`;
}

function titleOf(name: string, primitive: string): string {
  const short = name.replace(/^The (?:Hash Function )?/, '');
  return /hash|signature|encapsulation|exchange/i.test(short) ? short : `${short} ${primitive}`;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  fetch: ({ http }) => fetchPages(http),
  // The page has no version. Its checksum is taken by the fetch itself.
  probe: () => Promise.resolve(null),
  parse: parsePage,

  emit(record) {
    const { candidate, primitive, family, findings } = fieldsSchema.parse(record.fields);
    const { value, word, at } = read(findings);
    const key = schemeKey(candidate);
    const kind = readStatus(PRIMITIVES, primitive);
    const name = record.title ?? candidate;
    return {
      page: {
        key,
        title: titleOf(name, kind),
        names: [name],
        subfields: ['own:cryptography'],
        opens: true,
      },
      statements: [
        {
          key,
          role: 'main',
          label: 'Is it broken?',
          kind: 'natural',
          language: 'en',
          body: `Is the ${kind} ${name} broken?`,
          identity_text: key,
          lean_name: null,
          context_json: {
            our_words: true,
            facts: [
              { name: 'Kind', value: kind },
              { name: 'Built on', value: family },
            ],
          },
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: key,
          tier: 'security',
          value,
          original_word: word,
          source_url: record.url,
          asserted_at: at,
        },
      ],
    };
  },

  shapeOf: (item) =>
    parsePage(item).flatMap(({ fields }) => fieldsSchema.parse(fields).findings.slice(0, 1)),

  guards: { minRecords: 100, maxChangePct: 20, maxGonePct: 5 },
});
