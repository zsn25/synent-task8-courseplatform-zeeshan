// LearnLoop — session JWTs and one-time email tokens.
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

export const SESSION_COOKIE = 'lt';
export const SESSION_DAYS = 7;

export function signSession(user, secret) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, secret, { expiresIn: `${SESSION_DAYS}d` });
}

export function verifySession(token, secret) {
  return jwt.verify(token, secret); // throws on bad / expired token
}

export function sessionCookieOptions(isProd) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
}

export const hashToken = (raw) => crypto.createHash('sha256').update(raw).digest('hex');

/** Random single-use token: the raw value goes in the email link, only its hash is stored. */
export function createOneTimeToken(ttlMs) {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashToken(raw), expires: new Date(Date.now() + ttlMs) };
}
