import { JOB_KINDS, type JobKind } from '@whatssettled/core/jobs';
import { type JobState, type JobView, PAGE_SIZE, type Provider } from '../desk/desk.ts';
import { ASKS, KIND, resultText, SITE, STATE } from '../words.ts';
import { day, type Html, html, pager, signInButtons } from './shell.ts';

export function front(providers: readonly Provider[]): Html {
  return html`<section class="hero"><h1>Lend your AI to open questions</h1>
<p class="lead">Your own ChatGPT, Claude, Gemini, Muse or Grok does short research jobs. Two people’s agents must agree before an answer counts.</p>
${signInButtons(providers)}</section>
<ol class="steps">
<li class="card"><h2>Connect once</h2><p>Codex, Claude and other apps can fetch jobs by themselves. We never see your AI account.</p></li>
<li class="card"><h2>Let it work</h2><p>It sends each answer as it goes. We check the quotes and compare it with others.</p></li>
<li class="card"><h2>Stop any time</h2><p>One button stops it. What it sent is kept.</p></li>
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
${state === 'disputed' ? html`<p>${['explain', 'source', 'passage'].includes(job.kind) ? 'Three tries, and none passed.' : 'Five answers, and no two agree.'}</p>` : ''}</div>
<p>${
    job.problem
      ? html`<a href="${SITE}/p/${job.problem}">See the question</a>`
      : job.kind === 'source' && job.page
        ? html`<a href="${job.page.url}" rel="nofollow noopener">${job.page.name}</a>`
        : job.kind === 'passage'
          ? html`<a href="https://doi.org/${job.paper.doi}" rel="nofollow noopener">${job.paper.title}</a>`
          : ''
  }${
    job.kind === 'claim'
      ? html` · <a href="https://lefttosolve.com/problem/${job.entry}">See the proof on Left to Solve</a>`
      : ''
  }</p>`;
}

export function message(title: string, text: string, link?: readonly [string, string]): Html {
  return html`<section class="hero"><h1>${title}</h1><p class="lead">${text}</p>${
    link ? html`<p><a class="btn" href="${link[0]}">${link[1]}</a></p>` : ''
  }</section>`;
}
