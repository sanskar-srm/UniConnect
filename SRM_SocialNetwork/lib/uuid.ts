import * as Crypto from 'expo-crypto';

/**
 * RFC 4122 v4 UUID.
 *
 * `Crypto.randomUUID()` is a thin wrapper over `crypto.randomUUID()`, which browsers only
 * expose in a secure context (HTTPS or localhost) and only since Chrome 92 / Safari 15.4.
 * A dev build opened over a LAN address (`http://192.168.x.x:8081`) therefore throws
 * "getCrypto(...).randomUUID is not a function", and so does an older browser.
 *
 * `getRandomValues` has no such restriction, so fall back to assembling a v4 UUID from
 * 16 random bytes there instead of crashing the send action.
 */
export function randomUUID(): string {
  try {
    return Crypto.randomUUID();
  } catch {
    const bytes = Crypto.getRandomBytes(16);
    // Version 4 in the high nibble of byte 6, RFC 4122 variant in the top bits of byte 8.
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
}
