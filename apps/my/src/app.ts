import { JOB_KINDS, type JobKind } from '@whatssettled/core/jobs';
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
  signInAddress,
} from './auth/providers.ts';
import { randomToken, sha256 } from './auth/secrets.ts';
import { companySchema } from './desk/answers.ts';
import type { JobState, Provider, User } from './desk/desk.ts';
import { settingsPage, workPage, yourPage } from './pages/own.ts';
import { closed, front, jobList, jobPage, message, privacy } from './pages/public.ts';
import { type Html, shell } from './pages/shell.ts';
import { SITE } from './words.ts';
import { parseReply, sendAnswers, type Tools, takeJobs } from './work.ts';

/** What the app works with. Tests hand it a desk in memory and a stand-in for the web. */
export interface Setup extends Tools {
  auth: AuthSettings;
  /** Whether everybody may come in, or only the accounts in `allowed`. */
  open: boolean;
  /** Such as `github:123`. */
  allowed: readonly string[];
  isOverLimit: (key: string) => Promise<boolean>;
}

type AppEnv = {
  Bindings: object;
  Variables: { setup: Setup; user: User | null };
};

const SESSION = '__Host-session';
const SIGN_IN = '__Host-signin';
const MONTH = 30 * 86_400;
const COOKIE = { path: '/', secure: true, httpOnly: true, sameSite: 'Lax' } as const;

/** Only a path of our own, so that a link cannot send somebody elsewhere after signing in. */
const safeNext = (next: string | undefined) =>
  next && /^\/[a-z][\w/?=&%.-]*$/i.test(next) ? next : '/work';

const pageOf = (text: string | undefined) => {
  const page = Number(text ?? 1);
  return Number.isInteger(page) && page > 0 && page < 10_000 ? page : 1;
};

export function createApp(setupOf: (env: object) => Setup): Hono<AppEnv> {
  type C = Context<AppEnv>;
  const app = new Hono<AppEnv>();

  const show = (c: C, title: string, body: Html, status: 200 | 400 | 403 | 404 | 429 | 500 = 200) =>
    c.html(
      shell({ title, path: c.req.path, user: c.get('user'), open: c.get('setup').open }, body),
      status,
    );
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
    c.res.headers.set('Cache-Control', 'private, no-store');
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

  /** While we are closed, a stranger sees the front page, the privacy page and nothing else. */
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
  app.get('/privacy', (c) => show(c, 'Privacy', privacy()));

  // Signing in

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
    try {
      account = await accountOf(setup.fetch, auth, provider, code, verifier);
    } catch (error) {
      console.error(`Sign-in: ${error instanceof Error ? error.message : 'unknown'}`);
      return again(`${PROVIDER_NAMES[provider]} did not answer as expected.`);
    }
    const current = c.get('user')?.id ?? null;
    // Before anything is kept about a person who may not come in yet.
    const mayEnter =
      open ||
      current ||
      allowed.includes(`${provider}:${account}`) ||
      (await desk.knows(provider, account));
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
        kind: job.kind,
        problem: job.problem,
        ...result,
        answers,
        decided_at: decided_at && new Date(decided_at).toISOString(),
      }),
    );
    return c.json({ license: 'CC BY 4.0', results });
  });

  // Work by copy and paste

  app.use('/work/*', signedIn);
  app.get('/work', signedIn, async (c) => {
    const { desk, now } = c.get('setup');
    const [tasks, work] = await Promise.all([
      desk.held(me(c).id, null, now()),
      desk.history(me(c).id, 1),
    ]);
    return show(c, 'Work', workPage({ tasks, company: work[0]?.company ?? null }));
  });
  app.post('/work/take', async (c) => {
    const form = await c.req.formData();
    const company = companySchema.safeParse(form.get('company'));
    if (!company.success) return c.redirect('/work', 303);
    const { tasks, refusal } = await takeJobs(c.get('setup'), {
      user: me(c).id,
      company: company.data,
      kinds: [...JOB_KINDS],
      count: Math.min(5, Math.max(1, Number(form.get('count')) || 3)),
      agent: null,
    });
    if (tasks.length > 0) return c.redirect('/work', 303);
    return show(c, 'Work', workPage({ tasks, company: company.data, refusal: refusal ?? 'none' }));
  });
  app.post('/work/send', async (c) => {
    const reply = String((await c.req.formData()).get('reply') ?? '').slice(0, 60_000);
    const values = parseReply(reply);
    const setup = c.get('setup');
    const sent = values ? await sendAnswers(setup, me(c).id, null, values) : 'unreadable';
    const tasks = await setup.desk.held(me(c).id, null, setup.now());
    return show(c, 'Work', workPage({ tasks, company: null, sent, reply }));
  });
  app.post('/work/return', async (c) => {
    const { desk, now } = c.get('setup');
    for (const { job } of await desk.held(me(c).id, null, now())) {
      await desk.giveBack(me(c).id, job.id);
    }
    return c.redirect('/work', 303);
  });

  // The dashboard and its history

  app.use('/you/*', signedIn);
  app.get('/you', signedIn, async (c) => {
    const { desk, now } = c.get('setup');
    const page = pageOf(c.req.query('page'));
    const user = me(c);
    const [tally, work, fields] = await Promise.all([
      desk.tally(user.id),
      desk.history(user.id, page),
      desk.fields(),
    ]);
    const saved = c.req.query('saved') !== undefined;
    return show(c, 'Your page', yourPage({ user, tally, work, page, fields, now: now(), saved }));
  });
  app.post('/you/settings', async (c) => {
    const form = await c.req.formData();
    const { desk } = c.get('setup');
    const known = await desk.fields();
    const asked = form.getAll('kinds');
    const kinds: JobKind[] = JOB_KINDS.filter((kind) => asked.includes(kind));
    const fields = form
      .getAll('fields')
      .map(String)
      .filter((id) => Object.hasOwn(known, id));
    await desk.saveSettings(me(c).id, { kinds, fields, weekly_limit: me(c).weekly_limit });
    return c.redirect('/you?saved', 303);
  });
  app.post('/you/pause', async (c) => {
    const isPaused = (await c.req.formData()).get('paused') === 'yes';
    await c.get('setup').desk.setPaused(me(c).id, isPaused);
    return c.redirect('/you', 303);
  });

  // The account

  app.use('/settings/*', signedIn);
  app.get('/settings', signedIn, (c) =>
    show(
      c,
      'Settings',
      settingsPage({
        user: me(c),
        available: providers(c.get('setup')) satisfies Provider[],
        notice:
          c.req.query('notice') === 'taken'
            ? 'That account already belongs to another person here.'
            : null,
      }),
    ),
  );
  app.get('/settings/data.json', async (c) => {
    c.header('Content-Disposition', 'attachment; filename="whatssettled-my-data.json"');
    return c.json(await c.get('setup').desk.exportUser(me(c).id));
  });
  app.post('/settings/delete', async (c) => {
    if ((await c.req.formData()).get('sure') !== 'yes') return c.redirect('/settings', 303);
    await c.get('setup').desk.deleteUser(me(c).id);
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
