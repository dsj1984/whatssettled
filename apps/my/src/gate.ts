// Stands in front of every address of this Worker, also those that the OAuth library answers.
// All pages ask one desk, so a flood of requests from strangers has to end before it.

export interface Gate {
  /** Whether this address asked too often. */
  isOverLimit: (limit: 'read' | 'register', key: string) => Promise<boolean>;
  /** Cloudflare's, which each of its places has for itself. */
  cache: {
    match: (address: string) => Promise<Response | undefined>;
    put: (address: string, response: Response) => Promise<void>;
  };
  /** Lets something go on after the answer is sent. */
  waitUntil: (work: Promise<unknown>) => void;
}

const REGISTER = '/oauth/register';
/** Has a limit of its own for each person. Apps of many people call it from the same address. */
const AGENTS = '/mcp';
const SESSION = '__Host-session=';

const tooMany = () =>
  new Response('Too many requests. Please wait a minute.\n', {
    status: 429,
    headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' },
  });

/** Passes a request on, or answers it from a copy that is at most as old as the page allows. */
export async function throughGate(
  request: Request,
  { isOverLimit, cache, waitUntil }: Gate,
  answer: () => Promise<Response>,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === AGENTS) return answer();
  const key = request.headers.get('CF-Connecting-IP');
  if (key && (await isOverLimit(pathname === REGISTER ? 'register' : 'read', key))) {
    return tooMany();
  }
  // Who is signed in sees their own pages.
  const isShared = request.method === 'GET' && !request.headers.get('Cookie')?.includes(SESSION);
  if (!isShared) return answer();
  const copy = await cache.match(request.url);
  if (copy) return copy;
  const response = await answer();
  const mayKeep = response.headers.get('Cache-Control')?.startsWith('public');
  if (response.status === 200 && mayKeep && !response.headers.has('Set-Cookie')) {
    waitUntil(cache.put(request.url, response.clone()));
  }
  return response;
}
