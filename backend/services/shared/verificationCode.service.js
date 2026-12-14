const crypto = require('crypto');
const env = require('../../config/env');
const VerificationCode = require('../../models/shared/VerificationCode');

const CODE_TTL_MS = 10 * 60 * 1000; // code valid for 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // at most one email per minute per address/purpose
const MAX_ATTEMPTS = 5; // wrong guesses before the code is burned

const hashCode = (email, purpose, code) =>
  crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(`${purpose}:${email}:${code}`).digest('hex');

const httpError = (status, message) => Object.assign(new Error(message), { status });

/**
 * Creates (or replaces) the code for email+purpose and returns the plain 4-digit code to email.
 * Throws 429 if a code was issued less than a minute ago.
 */
async function issueCode(email, purpose) {
  const existing = await VerificationCode.findOne({ email, purpose });
  if (existing && Date.now() - existing.updatedAt.getTime() < RESEND_COOLDOWN_MS) {
    const wait = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.updatedAt.getTime())) / 1000);
    throw httpError(429, `Please wait ${wait} seconds before requesting another code.`);
  }

  const code = String(crypto.randomInt(0, 10000)).padStart(4, '0');
  await VerificationCode.findOneAndUpdate(
    { email, purpose },
    { codeHash: hashCode(email, purpose, code), attempts: 0, expiresAt: new Date(Date.now() + CODE_TTL_MS) },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  return code;
}

/**
 * Validates a code. Wrong guesses count toward MAX_ATTEMPTS; `consume` deletes the code on success
 * (use it on the final step: account creation or password change).
 */
async function checkCode(email, purpose, code, { consume = false } = {}) {
  if (!/^\d{4}$/.test(String(code || ''))) throw httpError(400, 'Enter the 4-digit code from your email.');

  const record = await VerificationCode.findOne({ email, purpose });
  if (!record || record.expiresAt <= new Date()) {
    throw httpError(400, 'This code has expired. Please request a new one.');
  }

  const expected = Buffer.from(record.codeHash, 'hex');
  const actual = Buffer.from(hashCode(email, purpose, code), 'hex');
  if (!crypto.timingSafeEqual(expected, actual)) {
    record.attempts += 1;
    if (record.attempts >= MAX_ATTEMPTS) {
      await record.deleteOne();
      throw httpError(400, 'Too many incorrect attempts. Please request a new code.');
    }
    await record.save();
    throw httpError(400, `Incorrect code. ${MAX_ATTEMPTS - record.attempts} attempt(s) left.`);
  }

  if (consume) await record.deleteOne();
}

const discardCode = (email, purpose) => VerificationCode.deleteOne({ email, purpose });

module.exports = { issueCode, checkCode, discardCode };
