import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { makeApp } from './helpers.js';
import { fakeMailer } from '../src/services/mailer.js';
import { User } from '../src/models/User.js';
import { requireAuth, blockDemoWrites } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';

const tokenFrom = (mail) => new URL(mail.link).searchParams.get('token');

let mailer;
let app;

beforeEach(() => {
  mailer = fakeMailer();
  app = makeApp({ mailer });
});

const register = (body = {}) =>
  request(app)
    .post('/api/auth/register')
    .send({ name: 'Asha', email: 'Asha@Example.com', password: 'secret123', ...body });

async function registerAndVerify() {
  await register();
  const verifyMail = mailer.sent.find((m) => m.type === 'verify');
  await request(app).post('/api/auth/verify-email').send({ token: tokenFrom(verifyMail) });
}

describe('register & verify', () => {
  it('registers a user, lowercases the email and sends a verification link', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com', role: 'user' });
    expect(res.body.user.passwordHash).toBeUndefined();

    const mail = mailer.sent.at(-1);
    expect(mail.type).toBe('verify');
    expect(mail.to).toBe('asha@example.com');
    expect(mail.link).toMatch(/^http:\/\/localhost:5173\/verify-email\?token=[a-f0-9]{64}$/);

    const user = await User.findOne({ email: 'asha@example.com' }).lean();
    expect(user.isVerified).toBe(false);
    expect(user.verifyTokenHash).not.toBe(tokenFrom(mail)); // only the hash is stored
  });

  it('rejects a duplicate email with EMAIL_TAKEN', async () => {
    await register();
    const res = await register({ email: 'asha@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('validates input', async () => {
    const res = await register({ password: 'short', email: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('verifies once, sends a welcome email, and rejects reuse', async () => {
    await register();
    const token = tokenFrom(mailer.sent.at(-1));

    const ok = await request(app).post('/api/auth/verify-email').send({ token });
    expect(ok.status).toBe(200);
    expect(mailer.sent.at(-1).type).toBe('welcome');

    const again = await request(app).post('/api/auth/verify-email').send({ token });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('TOKEN_INVALID');
  });

  it('rejects an expired verification token', async () => {
    await register();
    const token = tokenFrom(mailer.sent.at(-1));
    await User.updateOne({ email: 'asha@example.com' }, { verifyTokenExpires: new Date(Date.now() - 1000) });

    const res = await request(app).post('/api/auth/verify-email').send({ token });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });

  it('resend-verification returns 200 for unknown emails and sends a new link for unverified users', async () => {
    expect((await request(app).post('/api/auth/resend-verification').send({ email: 'ghost@example.com' })).status).toBe(200);
    expect(mailer.sent).toHaveLength(0);

    await register();
    await request(app).post('/api/auth/resend-verification').send({ email: 'asha@example.com' });
    expect(mailer.sent.filter((m) => m.type === 'verify')).toHaveLength(2);
  });
});

describe('login / me / logout', () => {
  it('blocks login until the email is verified', async () => {
    await register();
    const res = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'secret123' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('rejects wrong credentials with the same message for unknown email and bad password', async () => {
    await registerAndVerify();
    const bad = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'wrongpass' });
    const ghost = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'whatever1' });
    expect(bad.status).toBe(401);
    expect(ghost.status).toBe(401);
    expect(bad.body.error.message).toBe(ghost.body.error.message);
  });

  it('logs in with an httpOnly cookie, /me works, logout clears it', async () => {
    await registerAndVerify();
    const agent = request.agent(app);

    const login = await agent.post('/api/auth/login').send({ email: 'ASHA@example.com', password: 'secret123' });
    expect(login.status).toBe(200);
    const cookie = login.headers['set-cookie'][0];
    expect(cookie).toMatch(/^lt=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('asha@example.com');

    await agent.post('/api/auth/logout');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('/me without a cookie or with a garbage cookie returns 401', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Cookie', 'lt=garbage')).status).toBe(401);
  });
});

describe('forgot / reset password', () => {
  it('always returns 200 and only emails existing accounts', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(res.status).toBe(200);
    expect(mailer.sent).toHaveLength(0);
  });

  it('resets once; old password stops working, new one works; token cannot be reused', async () => {
    await registerAndVerify();
    await request(app).post('/api/auth/forgot-password').send({ email: 'asha@example.com' });
    const mail = mailer.sent.at(-1);
    expect(mail.type).toBe('reset');
    expect(mail.link).toContain('/reset-password?token=');
    const token = tokenFrom(mail);

    const reset = await request(app).post('/api/auth/reset-password').send({ token, password: 'newsecret9' });
    expect(reset.status).toBe(200);

    expect((await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'secret123' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'newsecret9' })).status).toBe(200);

    const reuse = await request(app).post('/api/auth/reset-password').send({ token, password: 'another99' });
    expect(reuse.status).toBe(400);
    expect(reuse.body.error.code).toBe('TOKEN_INVALID');
  });

  it('rejects an expired reset token', async () => {
    await registerAndVerify();
    await request(app).post('/api/auth/forgot-password').send({ email: 'asha@example.com' });
    const token = tokenFrom(mailer.sent.at(-1));
    await User.updateOne({ email: 'asha@example.com' }, { resetTokenExpires: new Date(Date.now() - 1000) });
    expect((await request(app).post('/api/auth/reset-password').send({ token, password: 'newsecret9' })).status).toBe(400);
  });
});

describe('demo accounts are read-only', () => {
  it('blockDemoWrites rejects writes from demo users with DEMO_READ_ONLY but allows reads', async () => {
    const demo = await User.create({ name: 'Demo', email: 'demo-admin@learnloop.dev', passwordHash: 'x', role: 'admin', isDemo: true, isVerified: true });
    const { signSession } = await import('../src/services/tokens.js');
    const cookie = `lt=${signSession(demo, 'test-secret-test-secret-test-secret')}`;

    const mini = express();
    mini.locals.config = { JWT_SECRET: 'test-secret-test-secret-test-secret' };
    mini.use(express.json());
    mini.use((await import('cookie-parser')).default());
    mini.use(requireAuth, blockDemoWrites);
    mini.get('/thing', (req, res) => res.json({ ok: true }));
    mini.post('/thing', (req, res) => res.json({ ok: true }));
    mini.use(errorHandler);

    expect((await request(mini).get('/thing').set('Cookie', cookie)).status).toBe(200);
    const write = await request(mini).post('/thing').set('Cookie', cookie).send({});
    expect(write.status).toBe(403);
    expect(write.body.error).toMatchObject({ code: 'DEMO_READ_ONLY', message: 'Demo mode — read-only' });
  });
});
