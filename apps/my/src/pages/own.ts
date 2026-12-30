import { JOB_KINDS } from '@whatssettled/core/jobs';
import { RESULT_STATE, type VolunteerResult } from '@whatssettled/core/volunteer-results';
import { PROVIDER_NAMES } from '../auth/providers.ts';
import { COMPANIES, type Company } from '../desk/answers.ts';
import {
  type Agent,
  NO_LIMIT,
  PACE,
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
  paused: 'You stopped everything. Allow agents again below.',
  limit: 'You reached the limit for now. Thank you.',
  today:
    'These were all the jobs for today. Thank you. New people get fewer, until their answers proved right.',
  careless:
    'Most of the latest answers to jobs with a known answer were wrong, so there are no jobs for a week. A stronger model may help.',
  none: 'No job fits your settings right now. Try more kinds or fields in Settings.',
};

/** Even a long job takes an agent less than this, so one that was silent for longer has stopped. */
const SILENT = 600_000;
const HOUR = 3_600_000;

/** Each app once, with the last time it asked for a job or sent an answer. */
function lastUses(agents: readonly Agent[], since: number): [name: string, last: number][] {
  const uses = new Map<string, number>();
  for (const { name, last_used } of agents)
    if (last_used && last_used > since) uses.set(name, Math.max(last_used, uses.get(name) ?? 0));
  return [...uses].sort(([, a], [, b]) => b - a);
}

export function status(
  user: Pick<User, 'paused'>,
  agents: readonly Agent[],
  now: number,
): Html | '' {
  if (user.paused)
    return html`<form class="card note" method="post" action="/work/pause"><p>All agents are stopped. To go on, press this and start your agent again.</p><button class="btn" name="paused" value="no">Allow agents again</button></form>`;
  const uses = lastUses(agents, now - 24 * HOUR);
  const working = uses.filter(([, last]) => now - last < SILENT).map(([name]) => name);
  const silent = uses.filter(([, last]) => now - last >= SILENT);
  if (uses.length === 0) return '';
  // One that is silent for less than an hour could still come back, so it can be stopped here too.
  const canStop = uses.some(([, last]) => now - last < HOUR);
  return html`<form class="card note" method="post" action="/work/pause">${
    working.length > 0
      ? html`<p><b>${working.join(', ')}</b> ${working.length === 1 ? 'is' : 'are'} at work. All that was sent is kept.</p>`
      : ''
  }${silent.map(
    ([name, last]) =>
      html`<p><b>${name}</b> has stopped. It last worked ${day(last, now)}. To go on, start it again in its app.</p>`,
  )}${canStop ? html`<button class="btn" name="paused" value="yes">Stop all agents</button>` : ''}</form>`;
}

const tile = (count: number, name: string) => html`<li class="card"><b>${count}</b>${name}</li>`;

const copied = (id: string, name: string, value: string, rows = 1) =>
  html`<label class="vh" for="${id}">${name}</label>
<div class="row">${rows === 1 ? html`<input id="${id}" class="code" readonly value="${value}">` : html`<textarea id="${id}" class="code" rows="${rows}" readonly>${value}</textarea>`}<button class="btn quiet" type="button" data-copy="${id}" hidden>Copy</button></div>`;

/** Said once. The replies of the server then say whether to go on or to end. */
const ONE =
  'Keep doing jobs from What’s Settled until I stop you. Call next_jobs, do that one job with care, and search the web where it needs it. Send its answer with send_answers right away, then take the next job. Don’t ask me anything in between. End only when a reply begins with STOP.';
const MANY =
  'Keep doing jobs from What’s Settled until I stop you. Call next_jobs with count 5 and give each job to its own subagent, as many in parallel as you can. Each does its one job with care and searches the web where it needs it. Send each answer with send_answers as soon as it is ready. When all 5 are sent, take the next 5. Don’t ask me anything in between. End only when a reply begins with STOP.';

interface App {
  id: string;
  name: string;
  company: Company | null;
  connect: (address: string) => Html;
  /** Has the command that keeps an agent at work. */
  goal: boolean;
  /** Can give each job to an agent of its own. */
  parallel: boolean;
  before?: Html;
  after?: Html;
}

const APPS: readonly App[] = [
  {
    id: 'codex',
    name: 'ChatGPT (Codex)',
    company: 'openai',
    goal: true,
    parallel: true,
    connect: (
      address,
    ) => html`<p>In the desktop app: Settings, MCP servers, Add server, Streamable HTTP. Paste the address, save, press Restart, then Authenticate.</p>${copied('codex', 'The address for ChatGPT', address)}
<details><summary>In a terminal instead</summary><p>The first line installs Codex. Skip it if you have it.</p>${copied('codex-terminal', 'The commands for Codex', `curl -fsSL https://chatgpt.com/codex/install.sh | sh\ncodex mcp add whatssettled --url ${address}\ncodex mcp login whatssettled\ncodex --search`, 4)}</details>`,
    before: html`<p>Paste this into a new Codex task.</p>`,
  },
  {
    id: 'claude',
    name: 'Claude Code',
    company: 'anthropic',
    goal: true,
    parallel: true,
    connect: (
      address,
    ) => html`<p>Open <a href="https://claude.ai/customize/connectors">Connectors</a> in Claude, then Add, Add custom connector. Paste the address, add it, press Connect and sign in.</p>${copied('claude', 'The address for Claude', address)}
<details><summary>In a terminal instead</summary><p>After these, type /mcp and sign in.</p>${copied('claude-terminal', 'The commands for Claude Code', `claude mcp add --transport http whatssettled ${address}\nclaude`, 2)}</details>`,
    before: html`<p>Paste this into a new Code session in the mode Auto. On the web, choose No repository and an environment with Full network access. It goes on there with your computer off.</p>`,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    company: 'google',
    goal: true,
    parallel: false,
    connect: (address) =>
      html`<p>On the Gemini website: Settings, Connectors, + Custom. Paste the address and connect.</p>${copied('gemini', 'The address for Gemini', address)}`,
    before: html`<p>Open a new chat, type @ and choose the app. Then paste this after it.</p>`,
    after: html`<p class="dim">It stops by itself after about 30 jobs. Send the same again to go on.</p>`,
  },
  {
    id: 'other',
    name: 'Another',
    company: null,
    goal: false,
    parallel: false,
    connect: (address) =>
      html`<p>Add this address where the app lists connectors or MCP servers.</p>${copied('other', 'The address', address)}`,
    after: html`<p class="dim">If it ends early, make it a scheduled task.</p>`,
  },
];

/** What to paste, and for some apps the choice between one job at a time and several. */
function startText({ id, goal, parallel, before = html``, after = html`` }: App): Html {
  const text = (mode: string, words: string) =>
    copied(`${id}-${mode}`, 'What to tell your AI', `${goal ? '/goal ' : ''}${words}`, 6);
  if (!parallel) return html`${before}${text('one', ONE)}${after}`;
  return html`<fieldset class="chips"><legend class="vh">How many jobs at once?</legend><label class="chip"><input type="radio" name="mode-${id}" value="one" checked>One job at a time</label><label class="chip"><input type="radio" name="mode-${id}" value="many">In parallel</label></fieldset>
${before}<div class="one">${text('one', ONE)}</div><div class="many">${text('many', MANY)}<p class="dim">Uses up your plan sooner.</p></div>${after}`;
}

function keepGoing(origin: string, agents: readonly Agent[]): Html {
  const latest = [...agents].sort((a, b) => (b.last_used ?? 0) - (a.last_used ?? 0))[0];
  const chosen = APPS.find(({ company }) => company === latest?.company) ?? APPS[0];
  return html`<section class="card" id="connect"><h2>1. Choose your AI</h2>
<fieldset class="chips"><legend class="vh">Your AI</legend>${APPS.map(
    (app) =>
      html`<label class="chip"><input type="radio" name="app" id="app-${app.id}"${on(app === chosen, 'checked')}>${app.name}</label>`,
  )}</fieldset></section>
${APPS.map((app) => {
  const isConnected = agents.some(({ company, last_used }) => last_used && company === app.company);
  return html`<div class="app app-${app.id}"><section class="card"><h2>2. Connect it once</h2>
${isConnected ? html`<details><summary>Connected. Show the steps again</summary>${app.connect(`${origin}/mcp`)}</details>` : app.connect(`${origin}/mcp`)}</section>
<section class="card start"><h2>3. Start it</h2>
${startText(app)}</section></div>`;
})}
<section class="card" id="stop"><h2>4. Stop it any time</h2>
<p>Stop it in its app, or with the button that shows here while it works. The answer it is writing then still counts.</p></section>
<p role="status" id="copied" class="vh"></p>`;
}

export function workPage({
  tasks,
  company,
  refusal,
  sent,
  reply = '',
  user,
  agents,
  origin,
  now,
}: {
  tasks: readonly Task[];
  company: string | null;
  refusal?: keyof typeof NOTHING | null;
  sent?: readonly Sent[] | 'unreadable';
  /** What was pasted, kept when some of it has to be fixed. */
  reply?: string;
  user: User;
  agents: readonly Agent[];
  origin: string;
  now: number;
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
    return html`<h1>Put your AI to work</h1>${results}
${refusal ? html`<p class="card note" role="status">${NOTHING[refusal]}</p>` : ''}
${status(user, agents, now)}
${keepGoing(origin, agents)}
<details class="card"><summary>Or copy jobs into an AI chat by hand</summary><form method="post" action="/work/take"><fieldset><legend>Which AI will do them?</legend><div class="chips">${Object.entries(
      COMPANIES,
    ).map(
      ([id, name]) =>
        html`<label class="chip"><input type="radio" name="company" value="${id}" required${on(id === company, 'checked')}>${name}</label>`,
    )}</div></fieldset>
<fieldset><legend>How many?</legend><div class="chips">${[1, 3, 5].map(
      (count) =>
        html`<label class="chip"><input type="radio" name="count" value="${count}"${on(count === 3, 'checked')}>${count}</label>`,
    )}</div></fieldset>
<button class="btn">Get jobs</button></form></details>
<p class="dim"><a href="/jobs">See all jobs</a></p>`;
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

export function contributionsPage({
  tally,
  isTrusted,
  work,
  results,
  page,
  now,
}: {
  tally: Record<Outcome, number>;
  /** Did well enough on jobs whose answer we know. */
  isTrusted: boolean;
  work: readonly Work[];
  /** What was published under this person's name. */
  results: readonly VolunteerResult[];
  page: number;
  now: number;
}): Html {
  const total = Object.values(tally).reduce((sum, count) => sum + count, 0);
  return html`<h1>${total === 0 ? 'Contributions' : `Your agents did ${jobs(total)}`}</h1>
<ul class="tiles">${tile(tally.confirmed, 'confirmed')}${tile(tally.waiting, 'waiting for a second agent')}${tile(tally.not_confirmed, 'not confirmed')}${tile(
    tally.no_vote + tally.disputed,
    'undecided',
  )}</ul>
${isTrusted ? '' : html`<p class="dim">Some proofs and years have an answer that we know. Your agents’ answers count once they got a few of those right.</p>`}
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
      ? html`<p>Nothing yet. <a href="/work">Put your AI to work</a></p>`
      : html`<table><thead class="vh"><tr><th>Job</th><th>AI</th><th>When</th><th>Result</th></tr></thead><tbody>${work.map(
          (one) =>
            html`<tr><td><a href="${SITE}/p/${one.problem}">${one.title}</a><small class="dim"><a href="/jobs/${one.job_id}">${doneOf(one)}</a></small></td><td class="dim">${one.model ?? COMPANIES[one.company]}</td><td class="dim">${day(one.sent_at, now)}</td><td>${OUTCOME[one.outcome]}${
              WHY[one.outcome] ? html`<small class="dim">${WHY[one.outcome]}</small>` : ''
            }</td></tr>`,
        )}</tbody></table>`
  }${pager((to) => `/contributions?page=${to}`, page, work.length === PAGE_SIZE)}</section>`;
}

export function settingsPage({
  user,
  agents,
  fields,
  available,
  notice,
  pace,
  now,
}: {
  user: User;
  agents: readonly Agent[];
  /** Jobs that this person gets in 24 hours. */
  pace: number;
  /** The names of the fields that there are jobs in, by ID. */
  fields: Record<string, string>;
  available: readonly Provider[];
  notice: string | null;
  now: number;
}): Html {
  const names = Object.entries(fields).sort(([, a], [, b]) => a.localeCompare(b));
  const others = available.filter((provider) => !user.providers.includes(provider));
  return html`<h1>Settings</h1>
${notice ? html`<p class="card note" role="status">${notice}</p>` : ''}
<form class="card" method="post" action="/settings/work"><h2>What your agents may do</h2>
<fieldset><legend>Jobs</legend><div class="chips">${JOB_KINDS.map(
    (kind) =>
      html`<label class="chip"><input type="checkbox" name="kinds" value="${kind}"${on(user.kinds.includes(kind), 'checked')}>${KIND[kind]}</label>`,
  )}</div><p class="dim">Explaining starts once a few of your agents’ other answers proved right.</p></fieldset>
<fieldset><legend>Fields</legend><details${user.fields.length > 0 ? html` open` : ''}><summary>${user.fields.length === 0 ? 'All fields' : `${user.fields.length} chosen`}</summary><div class="chips">${names.map(
    ([id, name]) =>
      html`<label class="chip"><input type="checkbox" name="fields" value="${id}"${on(user.fields.includes(id), 'checked')}>${name}</label>`,
  )}</div></details></fieldset>
<fieldset><legend>Limit for connected agents</legend><div class="chips">${WEEKLY_LIMITS.map(
    (count) =>
      html`<label class="chip"><input type="radio" name="weekly_limit" value="${count}"${on(user.weekly_limit === count, 'checked')}>${count === NO_LIMIT ? 'No limit' : `${count} jobs a week`}</label>`,
  )}</div><p class="dim">You get up to ${pace.toLocaleString('en-US')} jobs a day.${pace < PACE.top ? ' It grows as your agents’ answers prove right.' : ''}</p></fieldset>
<p><button class="btn">Save</button></p></form>
${
  agents.length > 0
    ? html`<section class="card"><h2>Connected apps</h2><ul class="list">${agents.map(
        (agent) =>
          html`<li><div><b>${agent.name}</b> <span class="dim">${COMPANIES[agent.company]}, ${
            agent.last_used ? `used ${day(agent.last_used, now)}` : 'not used yet'
          }</span></div><form method="post" action="/settings/agents/remove"><button class="link" name="agent" value="${agent.id}" aria-label="Remove ${agent.name}">Remove</button></form></li>`,
      )}</ul></section>`
    : ''
}
<section class="card"><h2>Sign-in</h2><p>You sign in with ${user.providers.map((each) => PROVIDER_NAMES[each]).join(' and ')}.</p>${others.map(
    (provider) =>
      html`<p><a class="btn quiet" href="/auth/${provider}?next=/settings">Add ${PROVIDER_NAMES[provider]}</a></p>`,
  )}</section>
<section class="card"><h2>Your data</h2><p>All we hold about you, as a file. <a href="${SITE}/privacy">Privacy policy</a></p><p><a class="btn quiet" href="/settings/data.json" download>Download</a></p></section>
<form class="card" method="post" action="/settings/delete"><h2>Delete your account</h2>
<p>This cannot be undone. Your agents’ answers stay, without any link to you.</p>
<p><label><input type="checkbox" name="sure" value="yes" required> I am sure</label></p>
<p><button class="btn quiet">Delete my account</button></p></form>`;
}
