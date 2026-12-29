import { SITE_ORIGIN } from '@whatssettled/core';
import { PORTAL_URL } from './links.ts';

const OURS = [SITE_ORIGIN, PORTAL_URL];

/** The element in `Shell` that tells a screen reader what such a link does. */
export const NEW_TAB_NOTE = 'new-tab';

const LINK = /<a\s[^>]*?href="(https?:\/\/[^"]*)"[^>]*>/g;

/**
 * Links that leave the site open in a new tab. This is done on the finished page, so no
 * component has to remember it. Browsers keep the new tab from reaching this one.
 */
export function openInNewTabs(html: string): string {
  return html.replace(LINK, (tag, href: string) => {
    if (tag.includes(' target=') || OURS.includes(new URL(href).origin)) return tag;
    const note = tag.includes(' aria-describedby=') ? '' : ` aria-describedby="${NEW_TAB_NOTE}"`;
    return `<a target="_blank"${note}${tag.slice(2)}`;
  });
}
