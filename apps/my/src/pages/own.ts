import { PORTAL_URL } from '@whatssettled/core/frame';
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
  REVIEWER,
  SILENT,
  type User,
  WEEKLY_LIMITS,
  type Work,
} from '../desk/desk.ts';
import type { Outcome } from '../desk/rules.ts';
import { doneOf, KIND, OUTCOME, SITE, WHY } from '../words.ts';
import { museDaily, museFirst } from './muse.ts';
import { copied, day, type Html, html, pager } from './shell.ts';

const jobs = (count: number) => `${count} ${count === 1 ? 'job' : 'jobs'}`;
const on = (is: boolean, name: 'checked' | 'selected') => (is ? html` ${name}` : '');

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

/** What the person reads when it ends. Our reply to each answer has the numbers for it. */
const SUMMARY = ` Then give me a short, friendly summary: how many jobs you did and of which kinds, one question that was interesting and why, and the link ${PORTAL_URL}/contributions. Say that an answer counts once another AI agrees.`;

/** Said once. The replies of the server then say whether to go on or to end. */
const ONE = `Keep doing jobs from What’s Settled until I stop you. Call next_jobs, do that one job with care, and search the web where it needs it. Send its answer with send_answers right away, then take the next job. Don’t ask me anything in between. End only when a reply begins with STOP.${SUMMARY}`;
const MANY = `Keep doing jobs from What’s Settled until I stop you. Run as many subagents in parallel as you can, up to 10, and give each a different number. Each does 10 jobs, one at a time: it calls next_jobs with its number as helper, does that one job with care, searches the web where it needs it, and sends its answer with send_answers right away. When a subagent is done, start a new one with the same number. Don’t ask me anything in between. End only when a reply begins with STOP.${SUMMARY}`;

interface App {
  id: string;
  name: string;
  company: Company | null;
  connect: (address: string) => Html;
  /** Has the command that keeps an agent at work. */
  goal: boolean;
  /** Can give each job to an agent of its own. */
  parallel: boolean;
  /** Said to an app that does not search by itself unless it is told. */
  search?: string;
  /** What starts it, in place of the text that keeps an agent at work. */
  words?: string;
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
    search: ' Search the web from the start, you need it for most jobs.',
    connect: (address) =>
      html`<p>On the Gemini website: Settings, Connectors, + Custom. Paste the address and connect.</p>${copied('gemini', 'The address for Gemini', address)}`,
    before: html`<p>Open a new chat, type @ and choose the app. Then paste this after it.</p>`,
    after: html`<p class="dim">It stops by itself after about 30 jobs. Send the same again to go on.</p>`,
  },
  {
    id: 'muse',
    name: 'Muse',
    company: 'meta',
    goal: false,
    parallel: false,
    words: museDaily(PORTAL_URL),
    connect: (address) =>
      html`<p>Send this to Muse. It shows a button to connect, and then does 10 jobs a day.</p>${copied('muse', 'What to tell Muse', museFirst(address.replace('/mcp', '')), 10)}`,
    before: html`<p>Did you connect it before, without a daily task? Then send this for 10 jobs a day.</p>`,
    after: html`<p class="dim">To stop, tell Muse: “Cancel my daily What’s Settled task.” For more, tell it: “Make it 25 What’s Settled jobs a day.”</p>`,
  },
  {
    id: 'grok',
    name: 'Grok',
    company: 'xai',
    goal: false,
    parallel: false,
    connect: (
      address,
    ) => html`<p>Open <a href="https://grok.com/connectors">Connectors</a> in Grok, then New Connector, Custom. Paste the address, add it and sign in.</p>${copied('grok', 'The address for Grok', address)}
<details><summary>In a terminal instead</summary><p>The first line installs Grok Build. Skip it if you have it. Your browser opens to sign in.</p>${copied('grok-terminal', 'The commands for Grok Build', `curl -fsSL https://x.ai/cli/unified/install.sh | bash\ngrok mcp add --transport http whatssettled ${address}\ngrok`, 3)}</details>`,
    before: html`<p>Paste this into a new chat.</p>`,
    after: html`<p class="dim">If it ends early, send the same again. In the terminal, type /goal in front of it, and Grok goes on by itself.</p>`,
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
function startText({
  id,
  goal,
  parallel,
  search = '',
  words = ONE,
  before = html``,
  after = html``,
}: App): Html {
  const text = (mode: string, told: string) =>
    copied(
      `${id}-${mode}`,
      'What to tell your AI',
      `${goal ? '/goal ' : ''}${told.replace('I stop you.', `I stop you.${search}`)}`,
      6,
    );
  if (!parallel) return html`${before}${text('one', words)}${after}`;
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
  user,
  agents,
  origin,
  now,
}: {
  user: User;
  agents: readonly Agent[];
  origin: string;
  now: number;
}): Html {
  return html`<h1>Put your AI to work</h1>
${status(user, agents, now)}
${keepGoing(origin, agents)}
<p class="dim"><a href="/jobs">See all jobs</a></p>`;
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
            html`<tr><td>${one.problem ? html`<a href="${SITE}/p/${one.problem}">${one.title}</a>` : one.title}<small class="dim"><a href="/jobs/${one.job_id}">${doneOf(one)}</a></small></td><td class="dim">${one.model ?? COMPANIES[one.company]}</td><td class="dim">${day(one.sent_at, now)}</td><td>${OUTCOME[one.outcome]}${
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
  const isReviewer = user.providers.includes(REVIEWER);
  const others = available.filter((each) => !isReviewer && !user.providers.includes(each));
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
<section class="card"><h2>Sign-in</h2><p>You sign in with ${user.providers.map((each) => (each === REVIEWER ? 'the test password' : PROVIDER_NAMES[each])).join(' and ')}.</p>${others.map(
    (provider) =>
      html`<p><a class="btn quiet" href="/auth/${provider}?next=/settings">Add ${PROVIDER_NAMES[provider]}</a></p>`,
  )}</section>
<section class="card"><h2>Your data</h2><p>All we hold about you, as a file. <a href="${SITE}/privacy">Privacy policy</a></p><p><a class="btn quiet" href="/settings/data.json" download>Download</a></p></section>
${
  isReviewer
    ? ''
    : html`<form class="card" method="post" action="/settings/delete"><h2>Delete your account</h2>
<p>This cannot be undone. Your agents’ answers stay, without any link to you.</p>
<p><label><input type="checkbox" name="sure" value="yes" required> I am sure</label></p>
<p><button class="btn quiet">Delete my account</button></p></form>`
}`;
}
