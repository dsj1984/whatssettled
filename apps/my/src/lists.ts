import type { Job } from '@whatssettled/core/jobs';
import type { FoundList } from './desk/answers.ts';
import type { RemoteDesk } from './desk/desk.ts';
import { checkQuote, readPage } from './quotes.ts';

// What a program can check about a list of questions that an agent found, before another agent
// opens it: that it is new to us, that its words are there, and that programs may read it.

type SourceJob = Extract<Job, { kind: 'source' }>;

/** How a robots.txt would name us. */
const WE = 'whatssettled';
const AT_HOME = /(?:^|\.)doi\.org$/;

/** Whether a rule such as `/search*.html$` covers a path. Goes over both once. */
function covers(rule: string, path: string): boolean {
  const isWhole = rule.endsWith('$');
  const [start = '', ...rest] = (isWhole ? rule.slice(0, -1) : rule).split('*');
  if (!path.startsWith(start)) return false;
  let at = start.length;
  for (const [nth, part] of rest.entries()) {
    if (isWhole && nth === rest.length - 1) {
      return path.length - part.length >= at && path.endsWith(part);
    }
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return !isWhole || at === path.length;
}

/** Whether a robots.txt closes this path to us. The longest rule counts, as RFC 9309 says. */
export function isClosed(robots: string, path: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  for (const line of robots.split(/\r?\n/)) {
    const [, name = '', value = ''] = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(line) ?? [];
    const key = name.toLowerCase();
    if (key === 'user-agent') {
      const last = groups.at(-1);
      if (last && last.rules.length === 0) last.agents.push(value.trim().toLowerCase());
      else groups.push({ agents: [value.trim().toLowerCase()], rules: [] });
    } else if ((key === 'allow' || key === 'disallow') && value.trim()) {
      groups.at(-1)?.rules.push({ allow: key === 'allow', path: value.trim() });
    }
  }
  const named = groups.filter(({ agents }) => agents.some((agent) => agent.startsWith(WE)));
  const ours = named.length > 0 ? named : groups.filter(({ agents }) => agents.includes('*'));
  const [first] = ours
    .flatMap(({ rules }) => rules)
    .filter((rule) => covers(rule.path, path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return first !== undefined && !first.allow;
}

/** What is wrong with a find, for the agent that sent it. Null when a second agent may look. */
export async function listProblem(
  fetcher: typeof fetch,
  desk: RemoteDesk,
  job: SourceJob,
  { name, source_url, quote }: FoundList,
): Promise<string | null> {
  if (job.way !== 'judge') {
    const known = await desk.knownList(source_url, name);
    if (known) {
      const why =
        known === 'read'
          ? 'We read this list already, or left it out for a reason'
          : 'Another agent found this list';
      return `${why}. Look for another one, or answer "none"`;
    }
  }
  const state = await checkQuote(fetcher, source_url, quote);
  if (state === 'no_page') return `There is no page at ${source_url}`;
  if (state === 'missing') return 'The quoted words are not on that page. Copy them exactly';
  const { origin, hostname, pathname, search } = new URL(source_url);
  // A paper can be read from a library of papers, whatever its publisher allows.
  if (job.way === 'judge' || AT_HOME.test(hostname)) return null;
  const robots = await readPage(fetcher, `${origin}/robots.txt`);
  return typeof robots === 'object' && isClosed(robots.text, `${pathname}${search}`)
    ? `${origin}/robots.txt closes that page to programs, so we may not read it. Look for a copy elsewhere or another list, or answer "none"`
    : null;
}
