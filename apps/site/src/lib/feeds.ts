import { SITE_ORIGIN } from '@whatssettled/core';
import { escapeHtml } from '../explore/view.ts';
import { AREAS } from './areas.ts';
import { must, type SiteIndex } from './dataset.ts';
import { fieldGroups, recentChanges } from './lists.ts';

/** A list of recent changes that a reader can follow: all, those of an area, or of a field. */
export interface Feed {
  /** The last part of its address: `all`, `life` or `medicine`. */
  slug: string;
  name: string;
  /** The page that shows the same. */
  page: string;
  /** Whole fields. All of them when left out. */
  fields?: readonly string[];
}

const MOST_ENTRIES = 50;

export const feedPath = (slug: string) => `/changes/feed/${slug}.xml`;

export function feeds(index: SiteIndex): Feed[] {
  const wholes = fieldGroups(index).flatMap(({ filter }) => filter.field ?? []);
  return [
    { slug: 'all', name: 'All fields', page: '/changes' },
    ...AREAS.map(({ slug, name, fields }) => ({ slug, name, fields, page: `/changes/${slug}` })),
    ...wholes
      .filter((id) => !id.includes('/'))
      .map((id) => ({
        slug: id,
        name: must(index.fields, id).name,
        fields: [id],
        page: `/browse/field/${id}`,
      })),
  ];
}

/** XML allows no control characters, and one in a title would break the whole feed. */
const xml = (text: string) =>
  // biome-ignore lint/suspicious/noControlCharactersInRegex: these are what has to go
  escapeHtml(text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''));

/** Atom, RFC 4287. An entry keeps its ID for good, so a reader shows each change once. */
export function feedXml(index: SiteIndex, { slug, name, page, fields }: Feed): string {
  const { items } = recentChanges(index, MOST_ENTRIES, fields);
  const self = `${SITE_ORIGIN}${feedPath(slug)}`;
  const entries = items.map(
    ({ id, iso, title, path, text, state, sciences }) => `  <entry>
    <id>tag:whatssettled.com,2026:change/${escapeHtml(id)}</id>
    <title>${xml(title)}</title>
    <link rel="alternate" type="text/html" href="${escapeHtml(SITE_ORIGIN + path)}"/>
    <updated>${escapeHtml(iso)}</updated>
${sciences.map((science) => `    <category term="${escapeHtml(science)}"/>\n`).join('')}    <summary>${xml(`${text} Status now: ${state.text}.`)}</summary>
  </entry>
`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${self}</id>
  <title>${escapeHtml(`What’s Settled: recent changes, ${name}`)}</title>
  <subtitle>New answers, checks and papers. Our own corrections are not in this list.</subtitle>
  <link rel="self" type="application/atom+xml" href="${self}"/>
  <link rel="alternate" type="text/html" href="${SITE_ORIGIN}${page}"/>
  <updated>${items[0]?.iso ?? index.asOf}</updated>
  <author><name>What’s Settled</name></author>
  <rights>CC BY 4.0</rights>
${entries.join('')}</feed>
`;
}
