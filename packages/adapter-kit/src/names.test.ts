import { expect, it } from 'vitest';
import { cleanName } from './actors.ts';
import { decodeEntities, stripTags } from './html.ts';

it.each([
  ['Ada Lovelace <ada@mail.example.org>', 'Ada Lovelace'],
  ['Ada Lovelace (ada@example.org), London', 'Ada Lovelace , London'],
  ['ada@example.org', 'Unnamed'],
  ['Ada<ada@example.org>', 'Ada'],
  ['Stanislav Shalunov (GitHub: shalunov)', 'Stanislav Shalunov (GitHub: shalunov)'],
  ['Team @ Home', 'Team @ Home'],
])('cleanName drops the mail address from %s', (written, clean) => {
  expect(cleanName(written)).toBe(clean);
});

it('cleanName stays fast on hostile input', () => {
  const start = performance.now();
  cleanName('!@'.repeat(50_000));
  cleanName('!'.repeat(100_000));
  expect(performance.now() - start).toBeLessThan(500);
});

it('stripTags leaves no tag behind, and keeps a formula', () => {
  expect(stripTags('The <i>abc</i> conjecture')).toBe('The abc conjecture');
  expect(stripTags('<scr<b>ipt>x')).toBe('x');
  expect(stripTags('Gaps for n < 5 and m > 2')).toBe('Gaps for n < 5 and m > 2');
});

it('decodeEntities reads each entity once', () => {
  expect(decodeEntities('Vote&amp;Check, E&#38;F &#x26; &lt;1%')).toBe('Vote&Check, E&F & <1%');
  expect(decodeEntities('&amp;lt; &unknown; AT&T &#0;')).toBe('&lt; &unknown; AT&T &#0;');
});
