import { expect, it } from 'vitest';
import { footerGroups } from './frame.ts';

const hrefs = (at: Parameters<typeof footerGroups>[0]) =>
  footerGroups(at).flatMap(({ links }) => links.map(({ href }) => href));

it('leads to the same places from both sites', () => {
  const site = 'https://whatssettled.com';
  const portal = 'https://my.whatssettled.com';
  const page = `${site}/p/P7`;
  const fromSite = hrefs({ site: '', portal, page }).map((h) => (h[0] === '/' ? site + h : h));
  const fromPortal = hrefs({ site, portal: '', page }).map((h) => (h[0] === '/' ? portal + h : h));
  expect(fromPortal).toEqual(fromSite);
});

it('names the page in a report', () => {
  const reports = hrefs({ site: '', portal: '', page: 'https://my.whatssettled.com/jobs' });
  const named = reports.filter((h) => h.includes(encodeURIComponent('my.whatssettled.com/jobs')));
  expect(named).toHaveLength(2);
});
