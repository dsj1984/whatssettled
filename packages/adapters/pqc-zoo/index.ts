import { defineAdapter, type ParsedRecord, type RawItem } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** A note, or false when there is none. */
const flag = z.union([z.literal(false), z.string().min(1)]).default(false);

const setSchema = z.object({
  name: z.coerce.string(),
  broken: flag,
  warning: flag,
  implementation: flag,
});
const versionSchema = z.object({
  version: z.coerce.string().optional(),
  date: z.string().optional(),
  programmes: z.record(z.string(), z.union([z.string(), z.array(z.string())])).default({}),
  broken: flag,
  warning: flag,
  implementation: flag,
  findings_url: z.string().optional(),
  parametersets: z.array(setSchema).min(1),
});
const schemeSchema = z.object({
  name: z.string(),
  slug: z.string().optional(),
  category: z.string(),
});

const fieldsSchema = z.object({
  /** Its number in China's competition, taken from the link to ngcc.dev. */
  ngcc: z.string().nullable(),
  primitive: z.enum(['signature scheme', 'key encapsulation scheme']),
  category: z.string(),
  version: z.string().nullable(),
  version_date: z.string().nullable(),
  sets: z.int().positive(),
  broken_sets: z.int().min(0),
  /** `classical` is the word for schemes from before quantum computers were a concern. */
  broken: z.enum(['no', 'yes', 'classical']),
  warning: z.boolean(),
  code_findings: z.boolean(),
  /** What the notes link to. */
  papers: z.array(z.string()),
  programmes: z.array(z.string()),
});
type Fields = z.output<typeof fieldsSchema>;

const PROGRAMMES: Readonly<Record<string, string>> = {
  'nist-pqc': "NIST's post-quantum standards",
  'nist-onramp': "NIST's search for more signature schemes",
  'china-ngcc': "China's NGCC competition",
  kpqc: "South Korea's KpqC competition",
  iso: 'ISO standards',
};

/** The site's own rule for page addresses, from src/lib/slugs.ts in its repository. */
function pageSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\+/g, ' plus ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function linksIn(notes: readonly (string | false)[]): string[] {
  const links = notes.flatMap((note) =>
    note === false
      ? []
      : [...note.matchAll(/href="(https:\/\/[^"]+)"/g)].map(([, url = '']) => url),
  );
  return [...new Set(links)].sort();
}

/** Signature schemes list their versions, newest first by date. The others have only one. */
function newestVersion(raw: unknown) {
  const { versions } = z.object({ versions: z.array(versionSchema).min(1).optional() }).parse(raw);
  if (!versions) return versionSchema.parse(raw);
  return versions.toSorted((a, b) => ((a.date ?? '') < (b.date ?? '') ? 1 : -1))[0] ?? null;
}

function parseScheme(item: RawItem): ParsedRecord[] {
  const raw: unknown = parseYaml(item.body);
  const scheme = schemeSchema.parse(raw);
  const version = newestVersion(raw);
  if (!version) throw new Error(`${item.name} has no version`);
  const { parametersets: sets } = version;
  const notes = [version, ...sets];
  const brokenSets =
    version.broken === false ? sets.filter(({ broken }) => broken !== false) : sets;
  const fields: Fields = {
    ngcc: /ngcc\.dev\/reports\/([a-z]+-\d+)\.html/.exec(version.findings_url ?? '')?.[1] ?? null,
    primitive: item.name.startsWith('data/kems/') ? 'key encapsulation scheme' : 'signature scheme',
    category: scheme.category,
    version: version.version ?? null,
    version_date: version.date ?? null,
    sets: sets.length,
    broken_sets: brokenSets.length,
    broken: version.broken === 'classical' ? 'classical' : brokenSets.length > 0 ? 'yes' : 'no',
    warning: notes.some(({ warning }) => warning !== false),
    code_findings: notes.some(({ implementation }) => implementation !== false),
    papers: linksIn(notes.flatMap(({ broken, warning }) => [broken, warning])),
    programmes: Object.keys(version.programmes).sort(),
  };
  return [
    {
      native_id: item.name.replace(/^data\//, '').replace(/\.yaml$/, ''),
      url: `${manifest.homeUrl}schemes/${scheme.slug ?? pageSlug(scheme.name)}/`,
      title: scheme.name,
      fields,
      locator: { commit: item.context.commit ?? null },
    },
  ];
}

function read(fields: Fields) {
  const { broken, broken_sets: count, sets } = fields;
  if (broken === 'classical')
    return ['quantum_broken', 'not safe against quantum computers'] as const;
  if (broken === 'yes' && count === sets) return ['broken', 'broken'] as const;
  if (broken === 'yes') {
    return ['partly_broken', `broken for ${count} of ${sets} parameter sets`] as const;
  }
  if (fields.warning) return ['attack_reported', 'security warning'] as const;
  if (fields.code_findings) return ['flaws_reported', 'findings about the submitted code'] as const;
  return ['no_attack_listed', 'no security flag'] as const;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  parse: parseScheme,

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    const key = fields.ngcc ? `ngcc:${fields.ngcc}` : `scheme:${slugify(name)}`;
    const [value, original_word] = read(fields);
    const programmes = fields.programmes.map((id) => PROGRAMMES[id] ?? id);
    return {
      page: {
        key,
        title: /signature/i.test(name) ? `${name} scheme` : `${name} ${fields.primitive}`,
        names: [name],
        label: 'Is it broken?',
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
          body: `Is the ${fields.primitive} ${name} broken?`,
          identity_text: key,
          lean_name: null,
          context_json: {
            our_words: true,
            facts: [
              { name: 'Kind', value: fields.primitive },
              { name: 'Built on', value: fields.category },
              ...(programmes.length > 0
                ? [{ name: 'Entered in', value: programmes.join(', ') }]
                : []),
              ...(fields.version ? [{ name: 'Version looked at', value: fields.version }] : []),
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
          original_word,
          source_url: record.url,
          // It dates versions of a scheme, and not its own flags.
          asserted_at: null,
        },
      ],
      refs: fields.papers.map((url) => ({ scheme: 'url', value: url, relation: 'cites' }) as const),
    };
  },

  shapeOf: (item) => [schemeSchema.parse(parseYaml(item.body))],

  guards: { minRecords: 100, maxChangePct: 20, maxGonePct: 5 },
});
