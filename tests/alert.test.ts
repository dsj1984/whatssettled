import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../scripts/ci/alert.sh', import.meta.url));

let bin: string;
beforeEach(() => {
  bin = mkdtempSync(join(tmpdir(), 'alert-'));
  // Answers the listing with OPEN_ISSUES and prints every other call.
  writeFileSync(
    join(bin, 'gh'),
    '#!/bin/sh\nif [ "$1 $2" = "issue list" ]; then echo "$OPEN_ISSUES"; else echo "$@"; fi\n',
  );
  chmodSync(join(bin, 'gh'), 0o755);
});
afterEach(() => rmSync(bin, { recursive: true }));

function alert(open: { number: number; title: string }[], ...args: string[]): string {
  return execFileSync(script, args, {
    encoding: 'utf8',
    env: { PATH: `${bin}:${process.env.PATH}`, OPEN_ISSUES: JSON.stringify(open) },
  });
}

describe('alert.sh', () => {
  const similar = { number: 6, title: 'The site is down again' };
  const same = { number: 5, title: 'The site is down' };

  it('opens one issue per problem', () => {
    expect(alert([similar], 'raise', same.title, 'Details')).toContain(
      'issue create --title The site is down --label alert --body Details',
    );
    expect(alert([similar, same], 'raise', same.title, 'Details')).not.toContain('create');
  });

  it('closes only the issue for that problem', () => {
    expect(alert([similar, same], 'clear', same.title)).toContain('issue close 5');
    expect(alert([similar], 'clear', same.title)).toBe('');
  });
});
