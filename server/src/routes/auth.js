// LearnLoop — /api/auth: register, verify email, login/logout, me, forgot/reset password.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import { User } from '../models/User.js';
import { AppError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import {
  SESSION_COOKIE,
  signSession,
  sessionCookieOptions,
  createOneTimeToken,
  hashToken,
} from '../services/tokens.js';

const VERIFY_TTL = 24 * 60 * 60 * 1000;
const RESET_TTL = 60 * 60 * 1000;

const email = z.string().trim().toLowerCase().email('Enter a valid email address');
const password = z.string().min(8, 'Password must be at least 8 characters').max(128);
const token = z.string().regex(/^[a-f0-9]{64}$/, 'This link is invalid or has expired');

const schemas = {
  register: z.object({ name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80), email, password }),
  login: z.object({ email, password: z.string().min(1, 'Password is required') }),
  emailOnly: z.object({ email }),
  verify: z.object({ token }),
  reset: z.object({ token, password }),
};

const invalidToken = () => new AppError(400, 'TOKEN_INVALID', 'This link is invalid or has expired');

/**
 * @param {object} config  app config; AUTH_RATE_LIMIT overrides the per-window limit (tests use a small value)
 */
export function authRouter(config = {}) {
  const router = Router();
  const isTest = config.NODE_ENV === 'test';
  const limit = config.AUTH_RATE_LIMIT ?? (isTest ? 1000 : 20);

  // Separate buckets per action. Keys use the real client IP (see TRUST_PROXY) so evaluators behind
  // the same proxy don't share a bucket; login is also keyed by email so one account's failures
  // never lock out another account.
  const limiter = (name, keyGenerator) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: (req) => `${name}:${keyGenerator ? keyGenerator(req) : ipKeyGenerator(req.ip)}`,
      handler: (req, res, next) =>
        next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Please wait a few minutes and try again')),
    });

  const emailKey = (req) => `${ipKeyGenerator(req.ip)}:${String(req.body?.email ?? '').trim().toLowerCase()}`;
  const loginLimiter = limiter('login', emailKey);
  const registerLimiter = limiter('register');
  const emailActionLimiter = limiter('email', emailKey);

  const link = (req, path, raw) => `${req.app.locals.config.CLIENT_URL}${path}?token=${raw}`;

  async function sendVerification(req, user) {
    const t = createOneTimeToken(VERIFY_TTL);
    user.verifyTokenHash = t.hash;
    user.verifyTokenExpires = t.expires;
    await user.save();
    await req.app.locals.mailer.send({ type: 'verify', to: user.email, name: user.name, link: link(req, '/verify-email', t.raw) });
  }

  router.post('/register', registerLimiter, async (req, res) => {
    const body = schemas.register.parse(req.body);
    if (await User.exists({ email: body.email })) {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    const user = await User.create({
      name: body.name,
      email: body.email,
      passwordHash: await bcrypt.hash(body.password, 10),
    });
    await sendVerification(req, user);
    res.status(201).json({ user: user.toPublic() });
  });

  router.post('/verify-email', async (req, res) => {
    const { token: raw } = schemas.verify.parse(req.body);
    const user = await User.findOne({ verifyTokenHash: hashToken(raw), verifyTokenExpires: { $gt: new Date() } });
    if (!user) throw invalidToken();

    user.isVerified = true;
    user.verifyTokenHash = undefined;
    user.verifyTokenExpires = undefined;
    await user.save();

    const { CLIENT_URL } = req.app.locals.config;
    await req.app.locals.mailer.send({ type: 'welcome', to: user.email, name: user.name, link: `${CLIENT_URL}/courses` });
    res.json({ ok: true });
  });

  router.post('/resend-verification', emailActionLimiter, async (req, res) => {
    const { email: address } = schemas.emailOnly.parse(req.body);
    const user = await User.findOne({ email: address });
    if (user && !user.isVerified) await sendVerification(req, user);
    res.json({ ok: true }); // same response either way — no account enumeration
  });

  router.post('/login', loginLimiter, async (req, res) => {
    const body = schemas.login.parse(req.body);
    const user = await User.findOne({ email: body.email });
    const valid = user && (await bcrypt.compare(body.password, user.passwordHash));
    if (!valid) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
    if (!user.isVerified) {
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email first. Check your inbox (and spam folder)');
    }

    const { JWT_SECRET, isProd } = req.app.locals.config;
    res.cookie(SESSION_COOKIE, signSession(user, JWT_SECRET), sessionCookieOptions(isProd));
    res.json({ user: user.toPublic() });
  });

  router.post('/logout', (req, res) => {
    const { isProd } = req.app.locals.config;
    const { maxAge, ...opts } = sessionCookieOptions(isProd);
    res.clearCookie(SESSION_COOKIE, opts);
    res.json({ ok: true });
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user.toPublic() });
  });

  router.post('/forgot-password', emailActionLimiter, async (req, res) => {
    const { email: address } = schemas.emailOnly.parse(req.body);
    const user = await User.findOne({ email: address });
    if (user && !user.isDemo) {
      const t = createOneTimeToken(RESET_TTL);
      user.resetTokenHash = t.hash;
      user.resetTokenExpires = t.expires;
      await user.save();
      await req.app.locals.mailer.send({ type: 'reset', to: user.email, name: user.name, link: link(req, '/reset-password', t.raw) });
    }
    res.json({ ok: true });
  });

  router.post('/reset-password', async (req, res) => {
    const body = schemas.reset.parse(req.body);
    const user = await User.findOne({ resetTokenHash: hashToken(body.token), resetTokenExpires: { $gt: new Date() } });
    if (!user) throw invalidToken();

    user.passwordHash = await bcrypt.hash(body.password, 10);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save();
    res.json({ ok: true });
  });

  return router;
}
