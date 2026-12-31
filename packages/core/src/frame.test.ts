import { expect, it } from 'vitest';
import { footerLinks } from './frame.ts';

const hrefs = (at: Parameters<typeof footerLinks>[0]) => footerLinks(at).map(({ href }) => href);

it('leads to the same places from both sites', () => {
  const site = 'https://whatssettled.com';
  const page = `${site}/p/P7`;
  const fromSite = hrefs({ site: '', page }).map((h) => (h[0] === '/' ? site + h : h));
  expect(hrefs({ site, page })).toEqual(fromSite);
});

it('names the page in a report', () => {
  const reports = hrefs({ site: '', page: 'https://my.whatssettled.com/jobs' });
  const named = reports.filter((h) => h.includes(encodeURIComponent('my.whatssettled.com/jobs')));
  expect(named).toHaveLength(1);
});
