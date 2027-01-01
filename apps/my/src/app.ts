import type { OAuthHelpers } from '@cloudflare/workers-oauth-provider';
import type { AtWork } from '@whatssettled/core/at-work';
import { POLICIES } from '@whatssettled/core/frame';
import { JOB_KINDS, type JobKind } from '@whatssettled/core/jobs';
import { resultsBy } from '@whatssettled/core/volunteer-results';
import { type Context, Hono, type MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { routePath } from 'hono/route';
import { secureHeaders } from 'hono/secure-headers';
import {
  type AuthSettings,
  accountOf,
  isProvider,
  PROVIDER_NAMES,
  SignInError,
  signInAddress,
} from './auth/providers.ts';
import { isSame, randomToken, sha256 } from './auth/secrets.ts';
import { companySchema } from './desk/answers.ts';
import {
  DRAFTS_SIZE,
  EXPORT_SIZE,
  type JobState,
  type Provider,
  REVIEWER,
  type User,
  WEEKLY_LIMITS,
} from './desk/desk.ts';
import { published } from './drafts.ts';
import { backToApp, connectPage, REVIEW_NAME, reviewPage, signInFirst } from './pages/connect.ts';
import { MUSE_ABOUT, musePage } from './pages/muse.ts';
import { contributionsPage, settingsPage, workPage } from './pages/own.ts';
import { closed, front, jobList, jobPage, message } from './pages/public.ts';
import { type Html, shell } from './pages/shell.ts';
import { SITE } from './words.ts';
import type { Tools } from './work.ts';

/** What the app works with. Tests hand it a desk in memory and a stand-in for the web. */
export interface Setup extends Tools {
  /** What lets AI apps connect. */
  oauth: Pick<
    OAuthHelpers,
    | 'parseAuthRequest'
    | 'describeConsent'
    | 'beginConsent'
    | 'approveConsent'
    | 'denyConsent'
    | 'completeAuthorization'
    | 'listUserGrants'
    | 'revokeGrant'
  >;
  auth: AuthSettings;
  /** Whether everybody may come in, or only the accounts in `allowed`. */
  open: boolean;
  /** Such as `github:123`. */
  allowed: readonly string[];
  /** Opens the reviewer's account. Without it there is none. */
  reviewPassword?: string;
  isOverLimit: (key: string) => Promise<boolean>;
}

type AppEnv = {
  Bindings: object;
  Variables: { setup: Setup; user: User | null };
};

/** What Settings says after a change, by the word in its address. */
const NOTICES = new Map([
  ['saved', 'Saved.'],
  ['taken', 'That account already belongs to another person here.'],
]);

const SESSION = '__Host-session';
const SIGN_IN = '__Host-signin';
const MONTH = 30 * 86_400;
/** Read by the home page of the site, for every visitor. */
const NOW = '/now.json';
/** How long one answer to it serves everybody, so that visitors do not each ask the desk. */
const NOW_LASTS = 20_000;
/** The same for everybody who is not signed in, so one answer may serve them all for a minute. */
const SHARED = /^\/(?:jobs(?:\/[^/]+)?|(?:results|drafts|health)\.json)$/;
const COOKIE = { path: '/', secure: true, httpOnly: true, sameSite: 'Lax' } as const;

/** Only a path of our own, so that a link cannot send somebody elsewhere after signing in. */
const safeNext = (next: string | undefined) => {
  if (!next || !/^\/[a-z]/i.test(next) || next.length > 2500) return '/work';
  const { origin, pathname, search } = new URL(next, 'https://here.invalid');
  return origin === 'https://here.invalid' ? `${pathname}${search}` : '/work';
};

/** A refusal of the library that lets apps connect: the app's doing, and not a fault of ours. */
const refusalOf = (error: unknown): { redirectTo?: string } | null =>
  error instanceof Error && ['AuthorizationError', 'CimdFetchError'].includes(error.name)
    ? (error as { redirectTo?: string })
    : null;

/** What the library says is wrong with the app's request. */
const reasonOf = (error: unknown): string => {
  const { detail, message: what } = error as Error & { detail?: string };
  return (detail ?? what).slice(0, 300);
};

const pageOf = (text: string | undefined) => {
  const page = Number(text ?? 1);
  return Number.isInteger(page) && page > 0 && page < 10_000 ? page : 1;
};

export function createApp(setupOf: (env: object) => Setup): Hono<AppEnv> {
  type C = Context<AppEnv>;
  const app = new Hono<AppEnv>();

  const frame = (c: C, title: string) => ({
    title,
    path: c.req.path,
    user: c.get('user'),
    open: c.get('setup').open,
  });
  const show = (c: C, title: string, body: Html, status: 200 | 400 | 403 | 404 | 429 | 500 = 200) =>
    c.html(shell(frame(c, title), body), status);
  const providers = ({ auth }: Setup) =>
    (['github', 'google'] as const).filter((provider) => auth[provider]);

  app.use(
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'none'"],
        styleSrc: ["'self'"],
        scriptSrc: ["'self'"],
        fontSrc: ["'self'"],
        imgSrc: ["'self'"],
        connectSrc: ["'self'"],
        formAction: ["'self'"],
        baseUri: ["'none'"],
        frameAncestors: ["'none'"],
      },
      strictTransportSecurity: 'max-age=31536000',
      xFrameOptions: 'DENY',
      referrerPolicy: 'strict-origin-when-cross-origin',
    }),
  );
  app.use(async (c, next) => {
    const setup = setupOf(c.env);
    c.set('setup', setup);
    const token = getCookie(c, SESSION);
    c.set('user', token ? await setup.desk.userBySession(await sha256(token), setup.now()) : null);
    await next();
    if (c.req.path !== NOW) {
      const isShared = c.res.ok && !c.get('user') && SHARED.test(c.req.path);
      // Only the gate keeps it. A browser asks again, since somebody may sign in meanwhile.
      const lasts = isShared ? 'public, max-age=0, s-maxage=60' : 'private, no-store';
      c.res.headers.set('Cache-Control', lasts);
    }
    if (!setup.open) c.res.headers.set('X-Robots-Tag', 'noindex');
  });
  app.use(csrf());
  app.use(bodyLimit({ maxSize: 256 * 1024 }));
  app.use(async (c, next) => {
    const isCostly = c.req.method === 'POST' || c.req.path.startsWith('/auth/');
    const key = c.get('user')?.id ?? c.req.header('CF-Connecting-IP') ?? '';
    if (isCostly && (await c.get('setup').isOverLimit(key))) {
      c.header('Retry-After', '60');
      return show(c, 'Too fast', message('Too fast', 'Please wait a minute.'), 429);
    }
    await next();
    return;
  });

  app.notFound((c) =>
    show(c, 'Not found', message('Not found', 'There is no such page.', ['/', 'Start']), 404),
  );
  app.onError((error, c) => {
    if (error instanceof HTTPException) return error.getResponse();
    // Without the message, which could hold what somebody sent.
    console.error(
      `${c.req.method} ${routePath(c, -1)}: ${error.name}`,
      error.stack?.split('\n').slice(1, 6),
    );
    return show(c, 'Something broke', message('Something broke', 'Please try again.'), 500);
  });

  /** While we are closed, a stranger sees the front page and nothing else. */
  const whenOpen: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (!c.get('setup').open && !c.get('user')) return c.redirect('/');
    await next();
    return;
  };
  const signedIn: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (!c.get('user')) return c.redirect('/');
    await next();
    return;
  };
  const me = (c: C) => c.get('user') as User;

  app.get('/', (c) => {
    const { open } = c.get('setup');
    if (c.get('user')) return c.redirect('/work');
    const buttons = providers(c.get('setup'));
    return show(c, open ? 'Lend your AI' : 'Not open yet', open ? front(buttons) : closed(buttons));
  });
  app.get('/muse', whenOpen, (c) => {
    const title = 'Let your Muse help science';
    const body = musePage(c.get('setup').auth.origin);
    return c.html(shell({ ...frame(c, title), about: MUSE_ABOUT }, body));
  });
  let atWork: { until: number; now: Promise<AtWork> } | null = null;
  app.get(NOW, whenOpen, async (c) => {
    const { desk, now } = c.get('setup');
    if (!atWork || atWork.until <= now()) {
      atWork = { until: now() + NOW_LASTS, now: desk.atWork(now()) };
    }
    c.header('Cache-Control', `public, max-age=${NOW_LASTS / 1000}`);
    c.header('Access-Control-Allow-Origin', '*');
    try {
      return c.json(await atWork.now);
    } catch (error) {
      // Or everybody would get the same failure until its time is over.
      atWork = null;
      throw error;
    }
  });
  // For monitor.yml. Without test jobs nobody's answers would ever count.
  app.get('/health.json', async (c) => {
    const { desk, now } = c.get('setup');
    const { open_jobs, test_jobs, synced_at, backup_at } = await desk.health();
    const minutes = (at: number | null) => (at === null ? null : Math.round((now() - at) / 60_000));
    return c.json({
      open_jobs,
      test_jobs,
      minutes_since_sync: minutes(synced_at),
      minutes_since_backup: minutes(backup_at),
    });
  });
  for (const { path } of POLICIES) app.get(path, (c) => c.redirect(SITE + path, 301));

  // Signing in

  // For those who review our connector. A form, because their sign-in may not depend on a code sent
  // to somebody, as GitHub and Google ask for on a new computer.
  const reviewForm = (c: C, isWrong: boolean) =>
    show(
      c,
      'Test account',
      reviewPage(safeNext(c.req.query('next')), isWrong),
      isWrong ? 403 : 200,
    );
  app.get('/auth/review', (c) =>
    c.get('setup').reviewPassword ? reviewForm(c, false) : c.notFound(),
  );
  app.post('/auth/review', async (c) => {
    const { desk, now, reviewPassword, isOverLimit } = c.get('setup');
    if (!reviewPassword) return c.notFound();
    // For everybody together, on top of the limit for each address.
    if (await isOverLimit('reviewer sign-in')) {
      c.header('Retry-After', '60');
      return show(c, 'Too fast', message('Too fast', 'Please wait a minute.'), 429);
    }
    const form = await c.req.formData();
    const isRight = await isSame(String(form.get('password')), reviewPassword);
    if (!isRight || form.get('username') !== REVIEW_NAME) return reviewForm(c, true);
    const token = randomToken();
    await desk.signIn({
      provider: REVIEWER,
      account: REVIEW_NAME,
      // Never linked to somebody who is signed in here.
      current: null,
      token_hash: await sha256(token),
      expires_at: now() + MONTH * 1000,
      now: now(),
    });
    setCookie(c, SESSION, token, { ...COOKIE, maxAge: MONTH });
    return c.redirect(safeNext(c.req.query('next')), 303);
  });

  app.get('/auth/:provider', async (c) => {
    const provider = c.req.param('provider');
    if (!isProvider(provider)) return c.notFound();
    const [state, verifier] = [randomToken(), randomToken()];
    const { auth } = c.get('setup');
    const address = signInAddress(auth, provider, state, await sha256(verifier));
    if (!address) return c.notFound();
    const kept = JSON.stringify([provider, state, verifier, safeNext(c.req.query('next'))]);
    setCookie(c, SIGN_IN, kept, { ...COOKIE, maxAge: 600 });
    return c.redirect(address);
  });

  app.get('/auth/:provider/callback', async (c) => {
    const provider = c.req.param('provider');
    const kept = getCookie(c, SIGN_IN);
    deleteCookie(c, SIGN_IN, COOKIE);
    const again = (text: string) =>
      show(c, 'Not signed in', message('Not signed in', text, ['/', 'Try again']), 400);
    if (!isProvider(provider) || !kept) return again('That took too long, or began elsewhere.');
    const [forProvider, state, verifier, next] = JSON.parse(kept) as [
      string,
      string,
      string,
      string,
    ];
    const code = c.req.query('code');
    if (forProvider !== provider || c.req.query('state') !== state) {
      return again('That took too long, or began elsewhere.');
    }
    if (!code) return again(`${PROVIDER_NAMES[provider]} did not sign you in.`);
    const setup = c.get('setup');
    const { desk, auth, open, allowed } = setup;
    let account: string;
    let isNew: boolean;
    try {
      ({ id: account, is_new: isNew } = await accountOf(
        setup.fetch,
        auth,
        provider,
        code,
        verifier,
      ));
    } catch (error) {
      console.error(`Sign-in: ${error instanceof Error ? error.message : 'unknown'}`);
      return again(
        `${PROVIDER_NAMES[provider]} did not answer as expected${error instanceof SignInError ? `: ${error.message}` : ''}.`,
      );
    }
    const current = c.get('user')?.id ?? null;
    // Before anything is kept about a person who may not come in yet.
    const isKnown =
      current ||
      allowed.includes(`${provider}:${account}`) ||
      (await desk.knows(provider, account));
    if (isNew && !isKnown) {
      const text = `Your ${PROVIDER_NAMES[provider]} account is less than 30 days old. That keeps out accounts made for spam. We kept nothing about you.`;
      return show(
        c,
        'Not yet',
        message('Please come back later', text, [SITE, 'whatssettled.com']),
        403,
      );
    }
    const mayEnter = open || isKnown;
    if (!mayEnter) {
      return show(
        c,
        'Not open yet',
        message('Not open yet', 'We kept nothing about you. Please come back later.', [
          SITE,
          'whatssettled.com',
        ]),
        403,
      );
    }
    const token = randomToken();
    const now = setup.now();
    const { is_taken } = await desk.signIn({
      provider,
      account,
      current,
      token_hash: await sha256(token),
      expires_at: now + MONTH * 1000,
      now,
    });
    if (is_taken) return c.redirect('/settings?notice=taken');
    if (!current) setCookie(c, SESSION, token, { ...COOKIE, maxAge: MONTH });
    return c.redirect(safeNext(next));
  });

  app.post('/auth/out', async (c) => {
    const token = getCookie(c, SESSION);
    if (token) await c.get('setup').desk.signOut(await sha256(token));
    deleteCookie(c, SESSION, COOKIE);
    return c.redirect('/', 303);
  });

  // The public list

  app.get('/jobs', whenOpen, async (c) => {
    const kind = JOB_KINDS.find((each) => each === c.req.query('kind')) ?? null;
    const state =
      (['confirmed', 'disputed'] as const).find((each) => each === c.req.query('state')) ??
      ('open' satisfies JobState);
    const page = pageOf(c.req.query('page'));
    const { total, jobs } = await c.get('setup').desk.listJobs({ kind, state, page });
    return show(c, 'Jobs', jobList({ kind, state, page, total, jobs }));
  });
  app.get('/jobs/:id', whenOpen, async (c) => {
    const { desk, now } = c.get('setup');
    const job = await desk.job(c.req.param('id'));
    return job ? show(c, job.job.question ?? job.job.title, jobPage(job, now())) : c.notFound();
  });
  app.get('/results.json', whenOpen, async (c) => {
    const results = (await c.get('setup').desk.results()).map(
      ({ job, answers, result, decided_at }) => ({
        job: job.id,
        problem: job.problem,
        kind: job.kind,
        ...result,
        answers,
        decided_at: decided_at && new Date(decided_at).toISOString(),
      }),
    );
    return c.json({ license: 'CC BY 4.0', results });
  });

  /** For `pnpm explain volunteers`, which takes them into the record. */
  app.get('/drafts.json', whenOpen, async (c) => {
    const since = Date.parse(c.req.query('since') ?? '1970-01-01');
    if (Number.isNaN(since)) return c.json({ error: 'since is a time such as 2026-12-30' }, 400);
    const page = pageOf(c.req.query('page'));
    const drafts = await c.get('setup').desk.passedDrafts(since, page);
    return c.json({
      license: 'CC BY 4.0',
      drafts: drafts.map(published),
      next: drafts.length === DRAFTS_SIZE ? page + 1 : null,
    });
  });

  /** Lists of questions that agents found. We look at each before it becomes a source. */
  app.get('/finds.json', whenOpen, async (c) => {
    const finds = (await c.get('setup').desk.foundLists()).map(({ job, list, ...row }) => ({
      job: job.id,
      way: job.way,
      subject: job.subject,
      fields: job.fields,
      ...list,
      ...row,
      sent_at: new Date(row.sent_at).toISOString(),
    }));
    return c.json({ license: 'CC BY 4.0', finds });
  });

  /** Open questions from reviews that two agents agree on. None reaches the site by itself. */
  app.get('/questions.json', whenOpen, async (c) => {
    const questions = (await c.get('setup').desk.foundQuestions()).map(({ job, asked, ...row }) => {
      const { summary: _, passages: __, ...paper } = job.paper;
      return {
        fields: job.fields,
        question: asked.question,
        quote: asked.quote,
        topic: asked.topic,
        paper,
        company: row.company,
        decided_at: new Date(row.decided_at).toISOString(),
      };
    });
    return c.json({ license: 'CC BY 4.0', questions });
  });

  // Work

  app.use('/work/*', signedIn);
  app.get('/work', signedIn, async (c) => {
    const { desk, now, auth } = c.get('setup');
    const user = me(c);
    const agents = await desk.agents(user.id);
    return show(c, 'Work', workPage({ user, agents, origin: auth.origin, now: now() }));
  });
  app.post('/work/pause', async (c) => {
    const isPaused = (await c.req.formData()).get('paused') === 'yes';
    await c.get('setup').desk.setPaused(me(c).id, isPaused);
    return c.redirect('/work', 303);
  });
  // Connecting an AI app, so that it fetches jobs and sends answers by itself

  const refused = (c: C, error: unknown) => {
    const refusal = refusalOf(error);
    if (!refusal) throw error;
    if (refusal.redirectTo) return c.redirect(refusal.redirectTo);
    const text = `Go back to your AI app and start again there. This page was used already or is too old, or the app asked for something we do not know. If it happens again, send us this reason: ${reasonOf(error)}`;
    return show(c, 'Not connected', message('Not connected', text), 400);
  };
  const copyHeaders = (c: C, headers: Headers) => {
    for (const [name, value] of headers) {
      if (name === 'set-cookie') c.header('Set-Cookie', value, { append: true });
    }
  };

  app.get('/authorize', async (c) => {
    if (!c.get('user')) {
      const { pathname, search } = new URL(c.req.url);
      return show(
        c,
        'Connect',
        signInFirst(
          providers(c.get('setup')),
          `${pathname}${search}`,
          Boolean(c.get('setup').reviewPassword),
        ),
      );
    }
    const { oauth } = c.get('setup');
    try {
      const request = await oauth.parseAuthRequest(c.req.raw);
      const details = await oauth.describeConsent(request);
      const { handle, headers } = await oauth.beginConsent(request);
      copyHeaders(c, headers);
      return show(c, 'Connect', connectPage(details, handle));
    } catch (error) {
      return refused(c, error);
    }
  });
  app.post('/authorize', signedIn, async (c) => {
    const { oauth, desk, now } = c.get('setup');
    const form = await c.req.formData();
    const handle = String(form.get('handle'));
    const user = me(c).id;
    try {
      if (form.get('decision') !== 'approve') {
        const denied = await oauth.denyConsent(c.req.raw, handle);
        copyHeaders(c, denied.headers);
        return show(c, 'Not connected', backToApp(null, denied.redirectTo));
      }
      const company = companySchema.safeParse(form.get('company'));
      const approved = await oauth.approveConsent(c.req.raw, handle);
      copyHeaders(c, approved.headers);
      const { clientName } = await oauth.describeConsent(approved.request);
      const agent = await desk.addAgent(
        user,
        clientName.slice(0, 60),
        company.data ?? 'other',
        now(),
      );
      const { redirectTo } = await oauth.completeAuthorization({
        request: approved.request,
        userId: user,
        metadata: { agent },
        scope: approved.request.scope,
        props: { user, agent },
      });
      return show(c, 'Connected', backToApp(clientName, redirectTo));
    } catch (error) {
      return refused(c, error);
    }
  });
  /** Ends what one agent, or all of a person's, may do. The desk alone would already stop them. */
  const revoke = async ({ oauth }: Setup, user: string, agent?: string) => {
    let cursor: string | undefined;
    do {
      const grants = await oauth.listUserGrants(user, cursor ? { cursor } : {});
      for (const { id, metadata } of grants.items) {
        if (!agent || metadata?.agent === agent) await oauth.revokeGrant(id, user);
      }
      cursor = grants.cursor;
    } while (cursor);
  };

  // What came of it

  app.get('/you', (c) => c.redirect('/contributions', 301));
  app.get('/contributions', signedIn, async (c) => {
    const { desk, now } = c.get('setup');
    const page = pageOf(c.req.query('page'));
    const { id } = me(c);
    const [tally, work, accounts, isTrusted] = await Promise.all([
      desk.tally(id),
      desk.history(id, page),
      desk.accounts(id),
      desk.isTrusted(id),
    ]);
    const results = page === 1 ? resultsBy(accounts) : [];
    return show(
      c,
      'Contributions',
      contributionsPage({ tally, isTrusted, work, results, page, now: now() }),
    );
  });

  // The account

  app.use('/settings/*', signedIn);
  app.get('/settings', signedIn, async (c) => {
    const { desk, now } = c.get('setup');
    const { id } = me(c);
    const [agents, fields, pace] = await Promise.all([
      desk.agents(id),
      desk.fields(),
      desk.pace(id),
    ]);
    return show(
      c,
      'Settings',
      settingsPage({
        user: me(c),
        pace,
        agents,
        fields,
        available: providers(c.get('setup')) satisfies Provider[],
        notice: NOTICES.get(c.req.query('notice') ?? '') ?? null,
        now: now(),
      }),
    );
  });
  app.post('/settings/work', async (c) => {
    const form = await c.req.formData();
    const { desk } = c.get('setup');
    const known = await desk.fields();
    const asked = form.getAll('kinds');
    const kinds: JobKind[] = JOB_KINDS.filter((kind) => asked.includes(kind));
    const fields = form
      .getAll('fields')
      .map(String)
      .filter((id) => Object.hasOwn(known, id));
    const limit = Number(form.get('weekly_limit'));
    const weekly_limit = WEEKLY_LIMITS.find((each) => each === limit) ?? me(c).weekly_limit;
    await desk.saveSettings(me(c).id, { kinds, fields, weekly_limit });
    return c.redirect('/settings?notice=saved', 303);
  });
  app.post('/settings/agents/remove', async (c) => {
    const agent = String((await c.req.formData()).get('agent'));
    const setup = c.get('setup');
    await setup.desk.removeAgent(me(c).id, agent);
    await revoke(setup, me(c).id, agent);
    return c.redirect('/settings', 303);
  });
  app.get('/settings/data.json', async (c) => {
    c.header('Content-Disposition', 'attachment; filename="whatssettled-my-data.json"');
    const { desk } = c.get('setup');
    const [mine, accounts] = await Promise.all([
      desk.exportUser(me(c).id),
      desk.accounts(me(c).id),
    ]);
    const answers: string[] = [];
    for (let page = 1; ; page++) {
      const some = await desk.exportAnswers(me(c).id, page);
      answers.push(...some.map((answer) => JSON.stringify(answer)));
      if (some.length < EXPORT_SIZE) break;
    }
    const rest = JSON.stringify({ ...mine, published_results: resultsBy(accounts) });
    c.header('Content-Type', 'application/json');
    return c.body(`${rest.slice(0, -1)},"answers":[${answers.join(',')}]}`);
  });
  app.post('/settings/delete', async (c) => {
    const isSure = (await c.req.formData()).get('sure') === 'yes';
    // Whoever reviews us next needs the same account.
    if (!isSure || me(c).providers.includes(REVIEWER)) return c.redirect('/settings', 303);
    await c.get('setup').desk.deleteUser(me(c).id, c.get('setup').now());
    await revoke(c.get('setup'), me(c).id);
    deleteCookie(c, SESSION, COOKIE);
    c.set('user', null);
    return show(
      c,
      'Deleted',
      message('Your account is deleted', 'Thank you for your help.', [SITE, 'whatssettled.com']),
    );
  });

  return app;
}
