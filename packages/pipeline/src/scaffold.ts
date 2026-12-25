import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const KINDS = {
  git: `git: {
    url: 'https://github.com/TODO/TODO.git',
    include: ['/data/TODO.json'],
    context: [],
  },`,
  'json-api': `api: {
    baseUrl: 'https://TODO.example',
    path: '/api/TODO',
    paging: { style: 'none' },
  },`,
  file: `file: { url: 'https://TODO.example/data.json' },`,
} as const;
export type ScaffoldKind = keyof typeof KINDS;

export function isScaffoldKind(kind: string): kind is ScaffoldKind {
  return Object.hasOwn(KINDS, kind);
}

function files(id: string, kind: ScaffoldKind, today: string): Record<string, string> {
  return {
    'package.json': `${JSON.stringify(
      {
        name: `@whatssettled/adapter-${id}`,
        version: '0.0.0',
        private: true,
        license: 'AGPL-3.0-only',
        type: 'module',
        exports: { '.': './index.ts' },
        dependencies: { '@whatssettled/adapter-kit': 'workspace:*' },
      },
      null,
      2,
    )}\n`,
    'manifest.ts': `import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: '${id}',
  name: 'TODO',
  homeUrl: 'https://TODO.example',
  role: 'registry',
  kind: '${kind}',
  // A new source publishes nothing until it is promoted. See SPEC 4.2.
  state: 'shadow',
  cadence: 'daily',
  minIntervalMs: 3000,
  staleAfterHours: 48,
  upstream: null,
  tiers: ['formal'],
  ${KINDS[kind]}
  license: { spdx: null, note: 'TODO: read the terms', checkedAt: '${today}' },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '${today}' },
  attribution: 'TODO',
  stores: ['title', 'status'],
});
`,
    'index.ts': `import { defineAdapter, readStatus } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** Every status word the source uses, and what it means to us. */
const POSITIONS = { open: 'open' } as const;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(_item) {
    throw new Error('TODO: turn one raw item into records');
  },

  emit(record) {
    const word = String(record.fields.status);
    return {
      statements: [
        {
          key: record.native_id,
          role: 'main',
          label: record.title ?? record.native_id,
          kind: 'natural',
          language: 'en',
          body: null,
          identity_text: \`${id}:\${record.native_id}\`,
          lean_name: null,
          context_json: {},
          license_spdx: null,
        },
      ],
      positions: [
        {
          statement_key: record.native_id,
          tier: 'formal',
          value: readStatus(POSITIONS, word),
          original_word: word,
          source_url: record.url,
          asserted_at: null,
        },
      ],
    };
  },

  shapeOf: (item) => [JSON.parse(item.body)],

  guards: { minRecords: 1, maxChangePct: 5, maxGonePct: 2 },
});
`,
    'index.test.ts': `import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { adapter } from './index.ts';

// Save real responses in fixtures/ and load them here: at least 20 records.
const item = { name: 'TODO.json', url: adapter.manifest.homeUrl, body: '[]', context: {} };

describeAdapterContract(adapter, { fixtures: [item], unknownStatus: item });
`,
  };
}

/** Writes a new adapter whose tests fail until it is filled in. */
export async function scaffoldAdapter(
  repoRoot: string,
  id: string,
  kind: ScaffoldKind,
  today = new Date().toISOString().slice(0, 10),
): Promise<string> {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`${id} is not a source ID. Use lower-case words joined by hyphens`);
  }
  const folder = path.join(repoRoot, 'packages', 'adapters', id);
  await mkdir(path.dirname(folder), { recursive: true });
  // Without `recursive`, this fails when the adapter already exists.
  await mkdir(folder);
  await mkdir(path.join(folder, 'fixtures'));
  for (const [name, content] of Object.entries(files(id, kind, today))) {
    await writeFile(path.join(folder, name), content);
  }
  return folder;
}
