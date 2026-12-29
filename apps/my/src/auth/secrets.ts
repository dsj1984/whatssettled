const encode = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** 256 random bits, safe in a cookie and an address. */
export const randomToken = () => encode(crypto.getRandomValues(new Uint8Array(32)));

/** What we store of a token, and what PKCE sends ahead of a verifier. */
export async function sha256(text: string): Promise<string> {
  return encode(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
  );
}
