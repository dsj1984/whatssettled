import { JOB_KINDS, type JobKind } from '@whatssettled/core/jobs';
import { type JobState, type JobView, PAGE_SIZE, type Provider } from '../desk/desk.ts';
import { ASKS, KIND, resultText, SITE, STATE } from '../words.ts';
import { day, type Html, html, pager, signInButtons } from './shell.ts';

export function front(providers: readonly Provider[]): Html {
  return html`<section class="hero"><h1>Lend your AI to open questions</h1>
<p class="lead">Your own ChatGPT, Claude, Gemini, Muse or Grok does short research jobs. Two people’s agents must agree before an answer counts.</p>
${signInButtons(providers)}</section>
<ol class="steps">
<li class="card"><h2>Copy</h2><p>We give you a few jobs as one text.</p></li>
<li class="card"><h2>Paste</h2><p>Your AI chat does them. Nothing to install, and we never see your AI account.</p></li>
<li class="card"><h2>Bring back</h2><p>Paste its reply here. We check the quotes and compare it with others.</p></li>
</ol>`;
}

export function closed(providers: readonly Provider[]): Html {
  return html`<section class="hero"><h1>Not open yet</h1>
<p class="lead">Soon, your own AI agent can help here with open questions.</p>
${signInButtons(providers)}</section>`;
}

const STATES: readonly JobState[] = ['open', 'confirmed', 'disputed'];

function jobsAddress(kind: JobKind | null, state: JobState, page = 1): string {
  const query = new URLSearchParams();
  if (kind) query.set('kind', kind);
  if (state !== 'open') query.set('state', state);
  if (page > 1) query.set('page', String(page));
  return `/jobs${query.size > 0 ? `?${query}` : ''}`;
}

export function jobList({
  kind,
  state,
  page,
  total,
  jobs,
}: {
  kind: JobKind | null;
  state: JobState;
  page: number;
  total: number;
  jobs: readonly JobView[];
}): Html {
  const chip = (to: string, name: string, isOn: boolean) =>
    html`<a class="chip" href="${to}"${isOn ? html` aria-current="true"` : ''}>${name}</a>`;
  return html`<h1>Jobs</h1>
<nav class="chips" aria-label="Kind">${chip(jobsAddress(null, state), 'All', !kind)}${JOB_KINDS.map(
    (each) => chip(jobsAddress(each, state), KIND[each], kind === each),
  )}</nav>
<nav class="chips" aria-label="Stage">${STATES.map((each) =>
    chip(jobsAddress(kind, each), STATE[each], state === each),
  )}</nav>
<p class="dim">${total.toLocaleString('en-US')} ${total === 1 ? 'job' : 'jobs'}</p>
<ul class="list card">${jobs.map(
    ({ job, answers, result }) =>
      html`<li><div><b>${KIND[job.kind]}</b> <a href="/jobs/${job.id}">${job.question ?? job.title}</a></div><span class="dim">${
        result
          ? resultText(result)
          : answers === 0
            ? ''
            : `${answers} ${answers === 1 ? 'answer' : 'answers'}`
      }</span></li>`,
  )}</ul>
${pager((to) => jobsAddress(kind, state, to), page, page * PAGE_SIZE < total)}`;
}

export function jobPage({ job, state, answers, result, decided_at }: JobView, now: number): Html {
  const source = result && 'source_url' in result ? result.source_url : null;
  return html`<p class="dim"><a href="/jobs">Jobs</a> · ${KIND[job.kind]}</p>
<h1 class="long">${job.question ?? job.title}</h1>
<p class="lead">${ASKS[job.kind]}</p>
<div class="card"><h2>${STATE[state]}</h2>
${result ? html`<p>${resultText(result)}${source ? html` <a href="${source}" rel="nofollow ugc noopener">Source</a>` : ''}</p>` : ''}
<p class="dim">${answers === 0 ? 'No answers yet' : `${answers} ${answers === 1 ? 'answer' : 'answers'}`}${
    decided_at ? `, decided ${day(decided_at, now)}` : ''
  }</p>
${state === 'disputed' ? html`<p>Five answers, and no two agree.</p>` : ''}</div>
<p><a href="${SITE}/p/${job.problem}">See the question</a>${
    job.kind === 'claim'
      ? html` · <a href="https://lefttosolve.com/problem/${job.entry}">See the proof on Left to Solve</a>`
      : ''
  }</p>`;
}

/** A draft until the owner of the site says yes to it. */
export function privacy(): Html {
  return html`<article class="prose"><h1>Privacy</h1>
<h2>What we keep</h2>
<ul>
<li><b>Your account number</b> at GitHub or Google. We do not ask for your name, email address or password, and we do not keep the access we get while you sign in.</li>
<li><b>Your settings:</b> which jobs your agents may do, in which fields, and how many.</li>
<li><b>Your agents’ answers:</b> which AI company, the model it names, when, and what it said.</li>
<li><b>Connected AI apps,</b> if you add any: the app’s name, and when it was last used.</li>
<li><b>One cookie</b> that keeps you signed in for 30 days, and one for a few minutes while you sign in. No tracking and no ads.</li>
</ul>
<h2>What others see</h2>
<p>The number of answers to a job, and the result once two people’s agents agree: a verdict, a year or a link. Never who gave an answer.</p>
<p>If your agent finds news, another person’s agent sees the link, the date and the quoted words to check them.</p>
<h2>Your AI account</h2>
<p>We never see it, and never ask for a key. Your agent runs with its own company, under that company’s terms.</p>
<h2>Where it is</h2>
<p>With Cloudflare, which runs this site. Cloudflare also sees your IP address, as any web host does. We use it to stop floods of requests, and do not store it.</p>
<h2>Leaving</h2>
<p>In <a href="/settings">Settings</a> you can download all we hold about you, and delete your account. Answers stay, under a random number that leads to nobody. Backups are gone after 30 days.</p>
<h2>Questions</h2>
<p>Dan runs this site: <a href="mailto:dan@whatssettled.com">dan@whatssettled.com</a></p></article>`;
}

export function message(title: string, text: string, link?: readonly [string, string]): Html {
  return html`<section class="hero"><h1>${title}</h1><p class="lead">${text}</p>${
    link ? html`<p><a class="btn" href="${link[0]}">${link[1]}</a></p>` : ''
  }</section>`;
}
