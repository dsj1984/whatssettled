// A key pair of our own in the place of Cloudflare's.
const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
interface KeyPair {
  privateKey: CryptoKey;
  publicKey: CryptoKey;
}
export const TEAM = 'https://team.example';
export const ACCESS = { ACCESS_TEAM: TEAM, ACCESS_AUDIENCE: 'tag' };

const makeKeys = () =>
  crypto.subtle.generateKey(
    { ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ['sign', 'verify'],
  ) as Promise<KeyPair>;
const encode = (value: object | ArrayBuffer) =>
  (value instanceof ArrayBuffer ? Buffer.from(value) : Buffer.from(JSON.stringify(value))).toString(
    'base64url',
  );

async function sign(claims: object, { privateKey }: KeyPair): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload = { iss: TEAM, aud: ['tag'], iat: now - 10, exp: now + 600, ...claims };
  const text = `${encode({ alg: 'RS256', kid: 'k', typ: 'JWT' })}.${encode(payload)}`;
  const signature = await crypto.subtle.sign(algorithm, privateKey, new TextEncoder().encode(text));
  return `${text}.${encode(signature)}`;
}

export interface FakeAccess {
  /** A stand-in for `fetch` that knows only the address of the keys. */
  fetch: (url: string) => Promise<Response>;
  good: string;
  /** Tokens that must open nothing, by what is wrong with them. */
  bad: Record<string, string | undefined>;
}

export async function fakeAccess(): Promise<FakeAccess> {
  const [ours, theirs] = await Promise.all([makeKeys(), makeKeys()]);
  const key = await crypto.subtle.exportKey('jwk', ours.publicKey);
  return {
    fetch: async (url) => {
      if (url !== `${TEAM}/cdn-cgi/access/certs`) throw new Error(`Asked ${url}`);
      return Response.json({ keys: [{ ...key, kid: 'k', alg: 'RS256', use: 'sig' }] });
    },
    good: await sign({}, ours),
    bad: {
      none: undefined,
      nonsense: 'a.b.c',
      'signed by another key': await sign({}, theirs),
      'for another application': await sign({ aud: ['other'] }, ours),
      'from another team': await sign({ iss: 'https://other.example' }, ours),
      expired: await sign({ exp: Math.floor(Date.now() / 1000) - 60 }, ours),
    },
  };
}
