import { copied, type Html, html } from './shell.ts';

// For people who use Muse and no other AI: one text to paste, and no settings to find. Meta's name
// for it stands here in plain text only, without a logo or a word of endorsement.

const WORK =
  'one at a time: call next_jobs, do the job with care, search the web where it needs it, and send its answer with send_answers. End early if a reply begins with STOP.';

export const museFirst = (origin: string) =>
  `Connect to What’s Settled, a public record of which scientific questions are settled. Its MCP server is ${origin}/mcp and it uses OAuth sign-in, so give me the link to sign in. Then save it as a connector and do 10 jobs, ${WORK} Then tell me in two sentences what you worked on.`;

export const MUSE_MORE = `Do 10 more What’s Settled jobs, ${WORK}`;

export const MUSE_ABOUT =
  'Your Muse does ten short research jobs and stops. Two steps, and nothing to install.';

export function musePage(origin: string): Html {
  return html`<section class="hero"><h1>Let your Muse help science</h1>
<p class="lead">It does ten short research jobs for a public record of what science has settled. Then it stops.</p></section>
<section class="card"><h2>1. Copy this and send it to Muse</h2>
${copied('muse-first', 'What to tell Muse', museFirst(origin), 7)}</section>
<section class="card"><h2>2. Tap Connect when Muse shows it</h2>
<p>Sign in with Google or GitHub, then tap Connect again. Muse may ask you before it uses What’s Settled. If it does not start by itself, tell it: “I am connected, go on.”</p></section>
<section class="card"><h2>Help again any time</h2>
<p>Tell Muse: “Do 10 more What’s Settled jobs.”</p></section>
<p class="dim">We never see your chats. The jobs use some of your Muse allowance. Muse is for people of 18 and over. It is made by Meta, which has no part in What’s Settled.</p>
<p role="status" id="copied" class="vh"></p>`;
}
