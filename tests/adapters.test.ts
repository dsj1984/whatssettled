import { globSync, readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import path from 'node:path';
import { SOURCE_TRAITS } from '@whatssettled/core';
import { expect, it } from 'vitest';

const root = path.join(import.meta.dirname, '../packages/adapters');
const manifests = globSync('*/package.json', { cwd: root }).toSorted();

it('describes every adapter in source-traits.ts, and nothing else', () => {
  expect(Object.keys(SOURCE_TRAITS).toSorted()).toEqual(manifests.map(path.dirname).toSorted());
});

/** What an import names: `@scope/name` or `name`, without the path inside the package. */
const packageOf = (from: string) => from.split('/', from.startsWith('@') ? 2 : 1).join('/');

it('declares each package that an adapter imports, and no other', () => {
  const wrong: string[] = [];
  for (const file of manifests) {
    const folder = path.dirname(file);
    const { dependencies = {}, devDependencies = {} } = JSON.parse(
      readFileSync(path.join(root, file), 'utf8'),
    ) as Record<'dependencies' | 'devDependencies', Record<string, string> | undefined>;
    const declared = new Set(Object.keys({ ...dependencies, ...devDependencies }));
    const used = new Set(
      globSync('**/*.ts', { cwd: path.join(root, folder), exclude: ['node_modules/**'] })
        .flatMap((name) => [
          ...readFileSync(path.join(root, folder, name), 'utf8').matchAll(
            /(?:^|\s)(?:from|import) '([^.'][^']*)'/g,
          ),
        ])
        .map(([, from = '']) => from)
        .filter((from) => !isBuiltin(from))
        .map(packageOf),
    );
    // Vitest runs from the root, which declares it for every package.
    used.delete('vitest');
    for (const name of used)
      if (!declared.has(name)) wrong.push(`${folder} does not declare ${name}`);
    for (const name of declared) if (!used.has(name)) wrong.push(`${folder} does not use ${name}`);
  }
  expect(wrong).toEqual([]);
});
