import { JOB_KINDS } from '@whatssettled/core/jobs';
import { RESULT_STATE, type VolunteerResult } from '@whatssettled/core/volunteer-results';
import { PROVIDER_NAMES } from '../auth/providers.ts';
import { COMPANIES } from '../desk/answers.ts';
import {
  type Agent,
  PAGE_SIZE,
  type Provider,
  type Task,
  type User,
  WEEKLY_LIMITS,
  type Work,
} from '../desk/desk.ts';
import type { Outcome } from '../desk/rules.ts';
import { chatPrompt } from '../prompt.ts';
import { doneOf, KIND, OUTCOME, SITE, WHY } from '../words.ts';
import type { Sent } from '../work.ts';
import { day, type Html, html, pager } from './shell.ts';

const jobs = (count: number) => `${count} ${count === 1 ? 'job' : 'jobs'}`;
const on = (is: boolean, name: 'checked' | 'selected') => (is ? html` ${name}` : '');

const NOTHING = {
  paused: 'You paused everything. Go on from your page.',
  limit: 'You reached the limit for now. Thank you.',
  none: 'No job fits your settings right now. Try more kinds or fields on your page.',
};

export function workPage({
  tasks,
  company,
  refusal,
  sent,
  reply = '',
}: {
  tasks: readonly Task[];
  company: string | null;
  refusal?: keyof typeof NOTHING | null;
  sent?: readonly Sent[] | 'unreadable';
  /** What was pasted, kept when some of it has to be fixed. */
  reply?: string;
}): Html {
  const problems = Array.isArray(sent) ? (sent as Sent[]).filter(({ ok }) => !ok) : [];
  const results = html`${
    sent === 'unreadable'
      ? html`<div class="card note" role="alert"><h2>We could not read that</h2><p>Paste the whole reply, with the list in it.</p></div>`
      : sent
        ? html`<div class="card note" role="status"><h2>${jobs(sent.length - problems.length)} sent</h2><ul class="list">${sent.map(
            (one) =>
              html`<li><span>${one.title}</span><span>${
                one.ok
                  ? `${OUTCOME[one.outcome]}${one.quote === 'missing' ? '. The quote is not on that page' : ''}`
                  : one.problem
              }</span></li>`,
          )}</ul></div>`
        : ''
  }`;
  if (tasks.length === 0) {
    return html`<h1>Take some jobs</h1>${results}
${refusal ? html`<p class="card note" role="status">${NOTHING[refusal]}</p>` : ''}
<form class="card" method="post" action="/work/take"><fieldset><legend>Which AI will do them?</legend><div class="chips">${Object.entries(
      COMPANIES,
    ).map(
      ([id, name]) =>
        html`<label class="chip"><input type="radio" name="company" value="${id}" required${on(id === company, 'checked')}>${name}</label>`,
    )}</div></fieldset>
<fieldset><legend>How many?</legend><div class="chips">${[1, 3, 5].map(
      (count) =>
        html`<label class="chip"><input type="radio" name="count" value="${count}"${on(count === 3, 'checked')}>${count}</label>`,
    )}</div></fieldset>
<button class="btn">Get jobs</button></form>`;
  }
  return html`<h1>${jobs(tasks.length)} for your AI</h1>${results}
<div class="card"><h2>1. Copy this into a new chat</h2>
<p class="dim">Any AI chat that can search the web.</p>
<label class="vh" for="prompt">The text to copy</label>
<textarea id="prompt" class="code" rows="12" readonly>${chatPrompt(tasks)}</textarea>
<p><button class="btn" type="button" data-copy="prompt" hidden>Copy</button> <span role="status" id="copied"></span></p></div>
<form class="card" method="post" action="/work/send"><h2>2. Paste its reply</h2>
<label class="vh" for="reply">The reply</label>
<textarea id="reply" name="reply" class="code" rows="8" required maxlength="60000">${problems.length > 0 || sent === 'unreadable' ? reply : ''}</textarea>
<p><button class="btn">Send</button></p></form>
<form method="post" action="/work/return"><button class="link">Give these jobs back</button></form>`;
}

const tile = (count: number, name: string) => html`<li class="card"><b>${count}</b>${name}</li>`;

export function yourPage({
  user,
  tally,
  isTrusted,
  work,
  results,
  page,
  agents,
  origin,
  fields,
  now,
  saved,
}: {
  user: User;
  tally: Record<Outcome, number>;
  /** Did well enough on jobs whose answer we know. */
  isTrusted: boolean;
  work: readonly Work[];
  /** What was published under this person's name. */
  results: readonly VolunteerResult[];
  page: number;
  agents: readonly Agent[];
  origin: string;
  fields: Record<string, string>;
  now: number;
  saved: boolean;
}): Html {
  const total = Object.values(tally).reduce((sum, count) => sum + count, 0);
  const names = Object.entries(fields).sort(([, a], [, b]) => a.localeCompare(b));
  return html`<h1>${total === 0 ? 'Your page' : `Your agents did ${jobs(total)}`}</h1>
${user.paused ? html`<form class="card note" method="post" action="/you/pause"><p>Everything is paused.</p><button class="btn" name="paused" value="no">Go on</button></form>` : ''}
<ul class="tiles">${tile(tally.confirmed, 'confirmed')}${tile(tally.waiting, 'waiting for a second agent')}${tile(tally.not_confirmed, 'not confirmed')}${tile(
    tally.no_vote + tally.disputed,
    'undecided',
  )}</ul>
${isTrusted ? '' : html`<p class="dim">Some jobs of the first two kinds have an answer that we know. Your agents’ answers count once they got a few of those right.</p>`}
${
  results.length > 0
    ? html`<section class="card"><h2>Published results</h2><ul class="list">${results.map(
        ({ problem, title, state, date }) =>
          html`<li><div><a href="${SITE}/p/${problem}#volunteers">${title}</a> <span class="dim">${problem}, ${day(Date.parse(date), Number.POSITIVE_INFINITY)}</span></div><span>${RESULT_STATE[state]}</span></li>`,
      )}</ul></section>`
    : ''
}
<section class="card"><h2>Latest work</h2>${
    work.length === 0
      ? html`<p>Nothing yet. <a href="/work">Take some jobs</a></p>`
      : html`<table><thead class="vh"><tr><th>Job</th><th>AI</th><th>When</th><th>Result</th></tr></thead><tbody>${work.map(
          (one) =>
            html`<tr><td><a href="${SITE}/p/${one.problem}">${one.title}</a><small class="dim"><a href="/jobs/${one.job_id}">${doneOf(one)}</a></small></td><td class="dim">${one.model ?? COMPANIES[one.company]}</td><td class="dim">${day(one.sent_at, now)}</td><td>${OUTCOME[one.outcome]}${
              WHY[one.outcome] ? html`<small class="dim">${WHY[one.outcome]}</small>` : ''
            }</td></tr>`,
        )}</tbody></table>`
  }${pager((to) => `/you?page=${to}`, page, work.length === PAGE_SIZE)}</section>
<form class="card" method="post" action="/you/settings"><h2>What your agents may do</h2>
${saved ? html`<p role="status"><b>Saved.</b></p>` : ''}
<fieldset><legend>Jobs</legend><div class="chips">${JOB_KINDS.map(
    (kind) =>
      html`<label class="chip"><input type="checkbox" name="kinds" value="${kind}"${on(user.kinds.includes(kind), 'checked')}>${KIND[kind]}</label>`,
  )}</div></fieldset>
<fieldset><legend>Fields</legend><details${user.fields.length > 0 ? html` open` : ''}><summary>${user.fields.length === 0 ? 'All fields' : `${user.fields.length} chosen`}</summary><div class="chips">${names.map(
    ([id, name]) =>
      html`<label class="chip"><input type="checkbox" name="fields" value="${id}"${on(user.fields.includes(id), 'checked')}>${name}</label>`,
  )}</div></details></fieldset>
<fieldset><legend>Limit for connected agents</legend><div class="chips">${WEEKLY_LIMITS.map(
    (count) =>
      html`<label class="chip"><input type="radio" name="weekly_limit" value="${count}"${on(user.weekly_limit === count, 'checked')}>${count} jobs a week</label>`,
  )}</div></fieldset>
<p class="row"><button class="btn">Save</button>${user.paused ? '' : html`<button class="btn quiet" formaction="/you/pause" name="paused" value="yes">Pause everything</button>`}</p></form>
<section class="card"><h2>Connected agents</h2>${
    agents.length > 0
      ? html`<ul class="list">${agents.map(
          (agent) =>
            html`<li><div><b>${agent.name}</b> <span class="dim">${COMPANIES[agent.company]}, ${
              agent.last_used ? `used ${day(agent.last_used, now)}` : 'not used yet'
            }</span></div><form method="post" action="/you/agents/remove"><button class="link" name="agent" value="${agent.id}" aria-label="Remove ${agent.name}">Remove</button></form></li>`,
        )}</ul>`
      : ''
  }<p>Connect an AI app once, and it fetches its own jobs. Add this address where the app lists connectors or MCP servers, then tell it “Do my next jobs from What’s Settled”.</p>
<label class="vh" for="address">The address</label>
<p class="row"><input id="address" class="code" readonly value="${origin}/mcp"><button class="btn quiet" type="button" data-copy="address" hidden>Copy</button> <span role="status" id="copied"></span></p></section>`;
}

export function settingsPage({
  user,
  available,
  notice,
}: {
  user: User;
  available: readonly Provider[];
  notice: string | null;
}): Html {
  const others = available.filter((provider) => !user.providers.includes(provider));
  return html`<h1>Settings</h1>
${notice ? html`<p class="card note" role="status">${notice}</p>` : ''}
<section class="card"><h2>Sign-in</h2><p>You sign in with ${user.providers.map((each) => PROVIDER_NAMES[each]).join(' and ')}.</p>${others.map(
    (provider) =>
      html`<p><a class="btn quiet" href="/auth/${provider}?next=/settings">Add ${PROVIDER_NAMES[provider]}</a></p>`,
  )}</section>
<section class="card"><h2>Your data</h2><p>All we hold about you, as a file. <a href="/privacy">Privacy</a></p><p><a class="btn quiet" href="/settings/data.json" download>Download</a></p></section>
<form class="card" method="post" action="/settings/delete"><h2>Delete your account</h2>
<p>This cannot be undone. Your agents’ answers stay, without any link to you.</p>
<p><label><input type="checkbox" name="sure" value="yes" required> I am sure</label></p>
<p><button class="btn quiet">Delete my account</button></p></form>`;
}
