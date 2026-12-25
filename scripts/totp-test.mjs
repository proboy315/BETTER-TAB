// Checks the one-time password maths against the RFC 6238 test vectors.
//
//   node scripts/totp-test.mjs
import assert from 'node:assert/strict';
import { totpCode, parseTotpInput, decodeBase32, secondsLeft, groupCode } from '../js/totp.js';

// RFC 6238 Appendix B, SHA-1 seed "12345678901234567890" (Base32 below), 8 digits.
const SEED = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const vectors = [
  [59, '94287082'],
  [1111111109, '07081804'],
  [1234567890, '89005924'],
  [2000000000, '69279037'],
];
for (const [t, want] of vectors) {
  const got = await totpCode(SEED, { time: t * 1000, digits: 8 });
  assert.equal(got, want, `RFC 6238 vector at t=${t}`);
}
// Six digits are the last six of the same value.
assert.equal(await totpCode(SEED, { time: 59_000 }), '287082');

// Codes stay the same inside one 30-second window and change after it.
assert.equal(await totpCode(SEED, { time: 60_000 }), await totpCode(SEED, { time: 89_999 }));
assert.notEqual(await totpCode(SEED, { time: 60_000 }), await totpCode(SEED, { time: 90_000 }));

// Base32 decoding ignores spaces, case and padding.
assert.deepEqual(decodeBase32('gezd gnbv gy3t qojq gezd gnbv gy3t qojq'), decodeBase32(SEED));
assert.throws(() => decodeBase32('ABC1!'));
assert.throws(() => decodeBase32('ABCD'), /too short/);

// Pasted input: a bare key, or an otpauth:// link.
assert.deepEqual(parseTotpInput(' gezd gnbv gy3t qojq gezd gnbv gy3t qojq '), { secret: SEED, issuer: '' });
assert.deepEqual(
  parseTotpInput(`otpauth://totp/GitHub:me%40example.com?secret=${SEED}&issuer=GitHub`),
  { secret: SEED, issuer: 'GitHub' },
);
assert.equal(parseTotpInput('otpauth://totp/x?issuer=y'), null); // no secret
assert.equal(parseTotpInput('not a key!'), null);
assert.equal(parseTotpInput(''), null);

assert.equal(secondsLeft(0), 30);
assert.equal(secondsLeft(29_000), 1);
assert.equal(secondsLeft(30_000), 30);
assert.equal(groupCode('287082'), '287 082');

console.log('✓ TOTP codes match the RFC 6238 vectors; key parsing works');
