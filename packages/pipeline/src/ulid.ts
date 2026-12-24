import { randomBytes } from 'node:crypto';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** A run ID: 48 bits of time, then 80 random bits, so IDs sort by when they were made. */
export function ulid(at: Date, random: Uint8Array = randomBytes(10)): string {
  let value = BigInt(at.getTime());
  for (const byte of random) value = (value << 8n) | BigInt(byte);
  let id = '';
  for (let i = 0; i < 26; i += 1) {
    id = ALPHABET[Number(value & 31n)] + id;
    value >>= 5n;
  }
  return id;
}
