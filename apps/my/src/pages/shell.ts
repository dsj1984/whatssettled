import { footerLinks, LICENSE_URL, POLICIES, PORTAL_URL } from '@whatssettled/core/frame';
import { html, raw } from 'hono/html';
import { PROVIDER_NAMES } from '../auth/providers.ts';
import type { Provider, User } from '../desk/desk.ts';
import { SITE } from '../words.ts';

export type Html = ReturnType<typeof html>;
export { html };

const LINKS = [
  ['/work', 'Work'],
  ['/contributions', 'Contributions'],
  ['/settings', 'Settings'],
] as const;
const STRANGERS = [['/jobs', 'Jobs']] as const;

export interface Frame {
  title: string;
  path: string;
  user: User | null;
  /** Whether everybody may see this, and so search engines too. */
  open: boolean;
  /** One sentence, for a page that people send each other. A chat shows it below the link. */
  about?: string;
}

const LOGO = raw('<img src="/favicon.svg" alt="" width="32" height="32">');
const OUTSIDE = raw(' target="_blank" aria-describedby="new-tab"');

/** `Footer.astro` of the site has the same markup, and `/frame.css` the look of both. */
function footer(path: string): Html {
  const links = footerLinks({ site: SITE, page: PORTAL_URL + path });
  return html`<footer class="foot-band"><div class="wrap">
<a class="brand" href="${SITE}">${LOGO}What’s Settled</a>
<!--email_off--><ul class="main">${links.map(
    ({ text, href }) =>
      html`<li><a href="${href}"${href.startsWith('https://github.com/') ? OUTSIDE : ''}>${text}</a></li>`,
  )}</ul><!--/email_off-->
<ul><li>Data <a class="license" href="${LICENSE_URL}"${OUTSIDE}>CC BY 4.0</a></li></ul>
<ul>${POLICIES.map(({ text, path }) => html`<li><a href="${SITE}${path}">${text}</a></li>`)}</ul>
</div></footer>
<p id="new-tab" hidden>Opens in a new tab</p>`;
}

function wayInOrOut(user: User | null, open: boolean): Html | string {
  if (user) {
    return html`<form method="post" action="/auth/out"><button class="end">Sign out</button></form>`;
  }
  return open ? html`<a class="end" href="/">Sign in</a>` : '';
}

/** A text with a button that copies it. The page also needs the line with the ID `copied`. */
export const copied = (id: string, name: string, value: string, rows = 1): Html =>
  html`<label class="vh" for="${id}">${name}</label>
<div class="row">${rows === 1 ? html`<input id="${id}" class="code" readonly value="${value}">` : html`<textarea id="${id}" class="code" rows="${rows}" readonly>${value}</textarea>`}<button class="btn quiet" type="button" data-copy="${id}" hidden>Copy</button></div>`;

const preview = (title: string, about: string, path: string) =>
  html`<meta name="description" content="${about}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${PORTAL_URL + path}">
<meta property="og:image" content="${SITE}/icon-512.png">`;

export function shell({ title, path, user, open, about }: Frame, body: Html | Html[]): Html {
  const links = user ? LINKS : open ? STRANGERS : [];
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · What’s Settled</title>
${open ? '' : raw('<meta name="robots" content="noindex">')}
${about ? preview(title, about, path) : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/figtree-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/my.css">
<link rel="stylesheet" href="/frame.css">
<script src="/my.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
<a class="brand" href="${SITE}">${LOGO}What’s Settled</a>
${
  links.length > 0
    ? html`<nav aria-label="Main"><ul>${links.map(
        ([to, name]) =>
          html`<li><a href="${to}"${path === to ? raw(' aria-current="page"') : ''}>${name}</a></li>`,
      )}</ul></nav>`
    : ''
}
${wayInOrOut(user, open)}
</div></header>
<main class="wrap" id="main">${body}</main>
${footer(path)}
</body>
</html>`;
}

export function signInButtons(providers: readonly Provider[], next = ''): Html {
  const query = next ? `?next=${encodeURIComponent(next)}` : '';
  return html`<p class="row">${providers.map(
    (provider) =>
      html`<a class="btn" href="/auth/${provider}${query}">Continue with ${PROVIDER_NAMES[provider]}</a>`,
  )}</p>
<p class="dim">By signing in you agree to the <a href="${SITE}/terms">terms</a> and the <a href="${SITE}/privacy">privacy policy</a>.</p>`;
}

export function day(time: number, now: number): string {
  const ago = now - time;
  if (ago < 3_600_000) return `${Math.max(1, Math.round(ago / 60_000))} min ago`;
  if (ago < 86_400_000) return `${Math.round(ago / 3_600_000)} h ago`;
  return new Date(time).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
    ...(ago > 300 * 86_400_000 && { year: 'numeric' }),
  });
}

export function pager(address: (page: number) => string, page: number, hasMore: boolean): Html {
  if (page === 1 && !hasMore) return html``;
  return html`<nav class="row" aria-label="Pages">${
    page > 1 ? html`<a class="btn quiet" href="${address(page - 1)}">Previous</a>` : ''
  }${hasMore ? html`<a class="btn quiet" href="${address(page + 1)}">Next</a>` : ''}</nav>`;
}
