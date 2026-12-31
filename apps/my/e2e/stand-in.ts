import { createServer } from 'node:http';
import { SAMPLE_ENTRY, SAMPLE_JOBS } from '../src/testing.ts';

// Plays GitHub, Left to Solve and the site's job list for the browser tests. Whoever signs in
// is account 1, the only one that wrangler.test.jsonc lets in.

createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost');
  const json = (value: unknown) => {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify(value));
  };
  if (pathname === '/login/oauth/authorize') {
    const back = new URL(searchParams.get('redirect_uri') as string);
    back.searchParams.set('code', 'code');
    back.searchParams.set('state', searchParams.get('state') as string);
    response.writeHead(302, { Location: back.href }).end();
  } else if (pathname === '/hands-on') {
    // An AI app that passes the answer on to another of its addresses, as Gemini and Muse do.
    const { search } = new URL(request.url ?? '/', 'http://localhost');
    response.writeHead(302, { Location: `http://127.0.0.1:8791/${search}` }).end();
  } else if (pathname === '/login/oauth/access_token') json({ access_token: 'token' });
  else if (pathname === '/user') json({ id: 1 });
  else if (pathname.startsWith('/api/problems/')) json(SAMPLE_ENTRY);
  else if (pathname === '/data/jobs.json') {
    json({
      data_as_of: '2026-12-29T00:00:00Z',
      license: 'CC BY 4.0',
      fields: { mathematics: 'Mathematics' },
      jobs: SAMPLE_JOBS,
    });
  } else if (pathname === '/data/job-samples.json') {
    json({ license: 'CC BY 4.0', years: [], proofs: [] });
  } else if (pathname === '/api/solved') json({ solved: [] });
  else response.writeHead(pathname === '/' || pathname === '/favicon.ico' ? 200 : 404).end();
}).listen(8791);
