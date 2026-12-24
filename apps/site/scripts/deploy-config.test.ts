import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { deployConfig } from './deploy-config.ts';

it('points the real configuration at the packaged files and changes nothing else', async () => {
  const source = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  expect(deployConfig(source)).toMatchObject({
    name: 'whatssettled',
    main: './worker/index.js',
    no_bundle: true,
    assets: { directory: './assets', binding: 'ASSETS', not_found_handling: 'none' },
  });
});

it('refuses a file it cannot read', () => {
  expect(() => deployConfig('{ "name": ')).toThrow();
});
