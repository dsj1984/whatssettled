import { expect, it } from 'vitest';
import { openInNewTabs } from './new-tabs.ts';

it('opens links to other sites in a new tab, and says so', () => {
  expect(
    openInNewTabs('<li><a class="title" href="https://arxiv.org/abs/1?a=1&amp;b=2">x</a>'),
  ).toBe(
    '<li><a target="_blank" aria-describedby="new-tab" class="title" href="https://arxiv.org/abs/1?a=1&amp;b=2">x</a>',
  );
});

it('leaves every other link as it is', () => {
  const html = [
    '<a href="/browse">',
    '<a href="#life">',
    '<a href="mailto:a@b.org">',
    '<a href="https://whatssettled.com/p/P7">',
    '<a href="https://my.whatssettled.com">',
    '<a href="https://donate.stripe.com/x" target="_blank" aria-describedby="terms">',
    '<link rel="canonical" href="https://whatssettled.com/">',
    '&lt;a href="https://arxiv.org"&gt;',
  ].join('');
  expect(openInNewTabs(html)).toBe(html);
});
