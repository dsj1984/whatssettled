const encode = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** 256 random bits, safe in a cookie and an address. */
export const randomToken = () => encode(crypto.getRandomValues(new Uint8Array(32)));

/** Whether two secrets are the same, without a hint in the time it takes of how close they are. */
export async function isSame(a: string, b: string): Promise<boolean> {
  const key = randomToken();
  return (await sha256(key + a)) === (await sha256(key + b));
}

/** What we store of a token, and what PKCE sends ahead of a verifier. */
export async function sha256(text: string): Promise<string> {
  return encode(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
  );
}
