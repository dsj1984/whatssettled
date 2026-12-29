import { html, raw } from 'hono/html';
import { PROVIDER_NAMES } from '../auth/providers.ts';
import type { Provider, User } from '../desk/desk.ts';
import { SITE } from '../words.ts';

export type Html = ReturnType<typeof html>;
export { html };

const LINKS = [
  ['/work', 'Work'],
  ['/you', 'Your page'],
  ['/jobs', 'Jobs'],
  ['/settings', 'Settings'],
] as const;
const STRANGERS = [
  ['/jobs', 'Jobs'],
  ['/', 'Sign in'],
] as const;

export interface Frame {
  title: string;
  path: string;
  user: User | null;
  /** Whether everybody may see this, and so search engines too. */
  open: boolean;
}

export function shell({ title, path, user, open }: Frame, body: Html | Html[]): Html {
  const links = user ? LINKS : open ? STRANGERS : [];
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · What’s Settled</title>
${open ? '' : raw('<meta name="robots" content="noindex">')}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/figtree-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/my.css">
<script src="/my.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="wrap top">
<a class="brand" href="${SITE}"><img src="/favicon.svg" alt="" width="28" height="28">What’s Settled</a>
${
  links.length > 0
    ? html`<nav aria-label="Main">${links.map(
        ([to, name]) =>
          html`<a href="${to}"${path === to ? raw(' aria-current="page"') : ''}>${name}</a>`,
      )}</nav>`
    : ''
}
</header>
<main class="wrap" id="main">${body}</main>
<footer class="wrap"><a href="/privacy">Privacy</a>${
    user
      ? html`<form method="post" action="/auth/out"><button class="link">Sign out</button></form>`
      : ''
  }</footer>
</body>
</html>`;
}

export function signInButtons(providers: readonly Provider[], next = ''): Html {
  const query = next ? `?next=${encodeURIComponent(next)}` : '';
  return html`<p class="row">${providers.map(
    (provider) =>
      html`<a class="btn" href="/auth/${provider}${query}">Continue with ${PROVIDER_NAMES[provider]}</a>`,
  )}</p>`;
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
