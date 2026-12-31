import type { ConsentDescription } from '@cloudflare/workers-oauth-provider';
import { COMPANIES, type Company } from '../desk/answers.ts';
import type { Provider } from '../desk/desk.ts';
import { type Html, html, signInButtons } from './shell.ts';

export function signInFirst(
  providers: readonly Provider[],
  next: string,
  hasTestAccount: boolean,
): Html {
  return html`<section class="hero"><h1>Connect your AI</h1>
<p class="lead">Sign in first, so its work counts as yours.</p>
${signInButtons(providers, next)}${
  hasTestAccount
    ? html`<p class="dim"><a href="/auth/review?next=${encodeURIComponent(next)}">Test account</a></p>`
    : ''
}</section>`;
}

export const REVIEW_NAME = 'reviewer';

export function reviewPage(next: string, isWrong: boolean): Html {
  return html`<h1>Test account</h1>
<form class="card" method="post" action="/auth/review?next=${encodeURIComponent(next)}">
<p>For those who review our connector. It gets practice jobs, and its answers count for nothing.</p>
${isWrong ? html`<p role="alert"><b>That name or password is not right.</b></p>` : ''}
<p><label for="username">User name</label><input id="username" name="username" autocomplete="username" autocapitalize="none" required></p>
<p><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required></p>
<p><button class="btn">Sign in</button></p>
</form>`;
}

const NAMES: readonly [RegExp, Company][] = [
  [/chatgpt|codex|openai/i, 'openai'],
  [/claude|anthropic/i, 'anthropic'],
  [/gemini|antigravity|google/i, 'google'],
  [/muse|meta/i, 'meta'],
  [/grok|x\.ai/i, 'xai'],
];

/** The name comes from the app, and only a domain that it publishes from proves anything. */
export function connectPage(details: ConsentDescription, handle: string): Html {
  const { clientName, clientDomain, redirectHost, redirectIsLoopback } = details;
  const guess = NAMES.find(([name]) => name.test(`${clientName} ${clientDomain ?? ''}`))?.[1];
  return html`<h1>Connect ${clientName}?</h1>
<form class="card" method="post" action="/authorize" data-once>
<p>It may fetch jobs and send answers in your name, within your limits. It sees nothing else here. You can remove it at any time.</p>
<p>${
    redirectIsLoopback
      ? 'This is an app on your computer. Go on only if you just started this from it.'
      : html`Access goes to <b>${redirectHost}</b>.${clientDomain ? html` Published by <b>${clientDomain}</b>.` : ' We cannot check the app’s name.'}`
  }</p>
<fieldset><legend>Whose AI is it?</legend><div class="chips">${Object.entries(COMPANIES).map(
    ([id, name]) =>
      html`<label class="chip"><input type="radio" name="company" value="${id}" required${id === guess ? html` checked` : ''}>${name}</label>`,
  )}</div></fieldset>
<input type="hidden" name="handle" value="${handle}">
<p class="row"><button class="btn" name="decision" value="approve" data-busy="Connecting…">Connect</button><button class="btn quiet" name="decision" value="deny" formnovalidate>Cancel</button></p>
</form>`;
}

/**
 * Leads back to the app from a page of ours. A redirect in answer to the form would do it too, but
 * a browser then checks every further step against our policy for forms, and stops without a word
 * when the app hands the answer on to an address that we did not foresee.
 */
export function backToApp(connected: string | null, address: string): Html {
  return html`<meta http-equiv="refresh" content="0;url=${address}">
<section class="hero" role="status"><h1>${connected === null ? 'Not connected' : 'Connected'}</h1>
<p class="lead">${connected === null ? 'You said no, so nothing was connected.' : `${connected} can now do jobs for you.`} Taking you back to the app.</p>
<p><a class="btn" href="${address}">Go back to the app</a></p></section>`;
}
