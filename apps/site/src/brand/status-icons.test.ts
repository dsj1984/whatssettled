import { expect, it } from 'vitest';
import { iconSvg } from '../explore/view.ts';
import { MARK_MEANINGS } from '../lib/status.ts';
import { STATUS_GROUPS, WITH_GROUPS } from '../lib/status-groups.ts';
import { ICON_SHEET, markSvg } from './status-icons.ts';

it('gives every meaning in the key a shape of its own', () => {
  const shapes = MARK_MEANINGS.map(({ mark }) => markSvg(mark));
  expect(new Set(shapes).size).toBe(shapes.length);
});

it('gives every status and filter a shape of its own, where lists look for it', () => {
  const shapes = new Map(
    [...ICON_SHEET.matchAll(/<symbol id="([^"]+)"[^>]*>(.*?)<\/symbol>/g)].map((m) => [m[1], m[2]]),
  );
  for (const { slug } of [...STATUS_GROUPS, ...WITH_GROUPS]) {
    const [, id] = iconSvg(slug).match(/href="#([^"]+)"/) ?? [];
    expect(shapes.has(id), slug).toBe(true);
  }
  expect(new Set(shapes.values()).size).toBe(STATUS_GROUPS.length + WITH_GROUPS.length);
});

it('is hidden from screen readers, which read the words beside it', () => {
  expect(markSvg('other')).toContain('aria-hidden="true"');
  expect(iconSvg('open')).toContain('aria-hidden="true"');
});
