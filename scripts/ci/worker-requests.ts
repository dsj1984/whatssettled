import { appendFile } from 'node:fs/promises';

// Counts the requests that Workers answered today, for alert.sh. The plan counts all Workers of
// the account together, 10 million a month, so this counts the whole account and not only this
// site. The output is public, so it names no other Worker.
//
// Needs CLOUDFLARE_API_TOKEN with "Account Analytics: Read", and CLOUDFLARE_ACCOUNT_ID.

/** Well above a normal day. The busiest of the first week had 344,965. */
const ALERT_AT = 500_000;
const DAYS = 7;
const OURS = /^whatssettled(-|$)/;

const QUERY = `query ($account: string!, $since: Date!) {
  viewer {
    accounts(filter: { accountTag: $account }) {
      workersInvocationsAdaptive(limit: 10000, filter: { date_geq: $since }) {
        sum { requests }
        dimensions { date scriptName }
      }
    }
  }
}`;

interface Group {
  sum: { requests: number };
  dimensions: { date: string; scriptName: string };
}
interface Answer {
  data?: { viewer: { accounts: { workersInvocationsAdaptive: Group[] }[] } } | null;
  errors?: { message: string }[] | null;
}

export interface Day {
  date: string;
  all: number;
  ours: number;
}

export const dateOf = (time: number): string => new Date(time).toISOString().slice(0, 10);

/** The last days in UTC, as Cloudflare counts them, today last. */
export function daysOf(groups: readonly Group[], now: number): Day[] {
  const days = new Map<string, Day>();
  for (let back = DAYS - 1; back >= 0; back--) {
    const date = dateOf(now - back * 86_400_000);
    days.set(date, { date, all: 0, ours: 0 });
  }
  for (const { sum, dimensions } of groups) {
    const day = days.get(dimensions.date);
    if (!day) continue;
    day.all += sum.requests;
    if (OURS.test(dimensions.scriptName)) day.ours += sum.requests;
  }
  return [...days.values()];
}

export function groupsOf(answer: Answer): Group[] {
  if (answer.errors?.length) throw new Error(answer.errors.map((e) => e.message).join('; '));
  const [account] = answer.data?.viewer.accounts ?? [];
  if (!account) throw new Error('Cloudflare named no account');
  return account.workersInvocationsAdaptive;
}

async function ask(now: number): Promise<Group[]> {
  const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        account: process.env.CLOUDFLARE_ACCOUNT_ID,
        since: dateOf(now - (DAYS - 1) * 86_400_000),
      },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  return groupsOf((await response.json()) as Answer);
}

async function main(): Promise<void> {
  const now = Date.now();
  let groups: Group[] | undefined;
  for (let left = 2; !groups; left--) {
    try {
      groups = await ask(now);
    } catch (error) {
      if (left === 0) throw error;
      await new Promise((done) => setTimeout(done, 10_000));
    }
  }
  const days = daysOf(groups, now);
  const show = (n: number) => n.toLocaleString('en-US');
  const table = [
    '| Day (UTC) | Whole account | This site |',
    '| --- | --- | --- |',
    ...days.map(({ date, all, ours }) => `| ${date} | ${show(all)} | ${show(ours)} |`),
  ].join('\n');
  console.log(table);
  const today = days.at(-1)?.all ?? 0;
  const { GITHUB_STEP_SUMMARY, GITHUB_OUTPUT } = process.env;
  if (GITHUB_STEP_SUMMARY) await appendFile(GITHUB_STEP_SUMMARY, `${table}\n`);
  if (GITHUB_OUTPUT) {
    await appendFile(GITHUB_OUTPUT, `over=${today >= ALERT_AT}\ntoday=${show(today)}\n`);
  }
}

if (import.meta.main) await main();
