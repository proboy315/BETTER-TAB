// One-time password (TOTP, RFC 6238) helpers for the Authenticator widget.
//
// Pure functions, no DOM: uses Web Crypto (HMAC-SHA-1), so the same code runs in the
// new tab page and in Node for scripts/totp-test.mjs. Codes are computed locally;
// the setup key never leaves the browser.

export const PERIOD = 30; // seconds per code, the standard for almost every site
export const DIGITS = 6;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Base32 (RFC 4648) to bytes. Spaces, dashes and '=' padding are ignored. Throws on bad characters. */
export function decodeBase32(text) {
  const s = String(text).toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  if (!s) throw new Error('empty key');
  let bits = 0, value = 0;
  const out = [];
  for (const ch of s) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error('bad character');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  if (out.length < 10) throw new Error('key too short'); // 80 bits, the usual minimum
  return Uint8Array.from(out);
}

/**
 * Reads what a user pastes: a bare setup key ("JBSW Y3DP …") or an otpauth:// link
 * ("otpauth://totp/GitHub:me?secret=…&issuer=GitHub"). Returns { secret, issuer } or null.
 */
export function parseTotpInput(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (/^otpauth:\/\//i.test(raw)) {
    let url;
    try { url = new URL(raw); } catch { return null; }
    const secret = url.searchParams.get('secret');
    if (!secret) return null;
    const label = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    const issuer = url.searchParams.get('issuer') || (label.includes(':') ? label.split(':')[0] : '');
    try { decodeBase32(secret); } catch { return null; }
    return { secret: secret.toUpperCase().replace(/[\s=-]/g, ''), issuer: issuer.trim().slice(0, 40) };
  }
  try { decodeBase32(raw); } catch { return null; }
  return { secret: raw.toUpperCase().replace(/[\s=-]/g, ''), issuer: '' };
}

/** The code for a time (ms since epoch). Returns a zero-padded string of `digits` digits. */
export async function totpCode(secret, { time = Date.now(), digits = DIGITS, period = PERIOD } = {}) {
  const key = await crypto.subtle.importKey('raw', decodeBase32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const counter = Math.floor(time / 1000 / period);
  const msg = new DataView(new ArrayBuffer(8));
  msg.setUint32(0, Math.floor(counter / 2 ** 32));
  msg.setUint32(4, counter >>> 0);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg.buffer));
  const o = mac[mac.length - 1] & 0x0f; // dynamic truncation (RFC 4226)
  const bin = ((mac[o] & 0x7f) << 24) | (mac[o + 1] << 16) | (mac[o + 2] << 8) | mac[o + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}

/** Seconds until the current code changes (1..period). */
export function secondsLeft(time = Date.now(), period = PERIOD) {
  return period - (Math.floor(time / 1000) % period);
}

/** Groups a code for reading: "123456" → "123 456". */
export const groupCode = (code) => (code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code);
