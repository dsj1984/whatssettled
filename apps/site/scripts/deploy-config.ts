import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// Writes the Wrangler configuration for a package made by package.ts. It comes
// from the checkout that holds the token and never from the package, so a pull
// request cannot smuggle in a build command that would run with the token.

interface WranglerConfig {
  main: string;
  assets: Record<string, unknown>;
  [key: string]: unknown;
}

export function deployConfig(source: string): WranglerConfig {
  const { config, error } = ts.parseConfigFileTextToJson('wrangler.jsonc', source);
  if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));
  const { $schema: _, ...rest } = config as WranglerConfig;
  return {
    ...rest,
    main: './worker/index.js',
    no_bundle: true,
    assets: { ...rest.assets, directory: './assets' },
  };
}

if (import.meta.main) {
  const directory = process.argv[2];
  if (directory === undefined) {
    console.error('Usage: node scripts/deploy-config.ts <package directory>');
    process.exit(1);
  }
  const source = fileURLToPath(new URL('../wrangler.jsonc', import.meta.url));
  const config = deployConfig(await readFile(source, 'utf8'));
  await writeFile(join(resolve(directory), 'wrangler.json'), JSON.stringify(config, null, 2));
}
