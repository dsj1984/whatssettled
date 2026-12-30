import { z } from 'zod';
import type { Provider } from '../desk/desk.ts';

// Signing in with GitHub or Google. We ask for as little as each allows, read one number that
// stands for the account, and throw the rest away, the access token included.

export interface AuthSettings {
  origin: string;
  github?: { id: string; secret: string };
  google?: { id: string; secret: string };
  /** Stand-ins for tests. */
  github_site: string;
  github_api: string;
}

export const PROVIDER_NAMES: Record<Provider, string> = { github: 'GitHub', google: 'Google' };
export const isProvider = (name: string): name is Provider => Object.hasOwn(PROVIDER_NAMES, name);

const callback = ({ origin }: AuthSettings, provider: Provider) =>
  `${origin}/auth/${provider}/callback`;

export function signInAddress(
  settings: AuthSettings,
  provider: Provider,
  state: string,
  challenge: string,
): string | null {
  const client = settings[provider];
  if (!client) return null;
  const query = new URLSearchParams({
    client_id: client.id,
    redirect_uri: callback(settings, provider),
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  if (provider === 'github') return `${settings.github_site}/login/oauth/authorize?${query}`;
  query.set('response_type', 'code');
  query.set('scope', 'openid');
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

const HEADERS = { Accept: 'application/json', 'User-Agent': 'WhatsSettled' };

/** What went wrong with a provider, in a few words that may be shown. */
export class SignInError extends Error {}

export interface Account {
  id: string;
  /** Made in the last month, as far as the provider says. Accounts made for spam are. */
  is_new: boolean;
}
const MONTH = 30 * 86_400_000;

/** The account that a code stands for. Throws when the provider refuses. */
export async function accountOf(
  fetcher: typeof fetch,
  settings: AuthSettings,
  provider: Provider,
  code: string,
  verifier: string,
): Promise<Account> {
  const client = settings[provider];
  if (!client) throw new Error(`${provider} is not set up`);
  const ask = async (address: string, init: RequestInit) => {
    const { hostname } = new URL(address);
    let response: Response;
    try {
      response = await fetcher(address, { ...init, signal: AbortSignal.timeout(10_000) });
    } catch (cause) {
      throw new SignInError(`no answer from ${hostname}`, { cause });
    }
    if (!response.ok) throw new SignInError(`${response.status} from ${hostname}`);
    const value: unknown = await response.json();
    // GitHub refuses with 200 and a code such as incorrect_client_credentials.
    const { error } = Object(value) as { error?: unknown };
    if (typeof error === 'string') {
      throw new SignInError(/^[a-z_]{1,60}$/.test(error) ? error : 'refused');
    }
    return value;
  };
  const body = new URLSearchParams({
    client_id: client.id,
    client_secret: client.secret,
    code,
    code_verifier: verifier,
    redirect_uri: callback(settings, provider),
    grant_type: 'authorization_code',
  });
  if (provider === 'github') {
    const token = z.object({ access_token: z.string().min(1) }).parse(
      await ask(`${settings.github_site}/login/oauth/access_token`, {
        method: 'POST',
        body,
        headers: HEADERS,
      }),
    );
    const { id, created_at } = z
      .object({ id: z.int().positive(), created_at: z.iso.datetime().optional() })
      .parse(
        await ask(`${settings.github_api}/user`, {
          headers: { ...HEADERS, Authorization: `Bearer ${token.access_token}` },
        }),
      );
    const is_new = created_at !== undefined && Date.now() - Date.parse(created_at) < MONTH;
    return { id: String(id), is_new };
  }
  const { id_token } = z
    .object({ id_token: z.string() })
    .parse(
      await ask('https://oauth2.googleapis.com/token', { method: 'POST', body, headers: HEADERS }),
    );
  // It came straight from Google over TLS, so its signature adds nothing (OpenID Connect 3.1.3.7).
  const part = id_token.split('.')[1] ?? '';
  const claims: unknown = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
  const { sub } = z
    .object({
      sub: z.string().min(1).max(255),
      aud: z.literal(client.id),
      iss: z.enum(['https://accounts.google.com', 'accounts.google.com']),
    })
    .parse(claims);
  return { id: sub, is_new: false };
}
