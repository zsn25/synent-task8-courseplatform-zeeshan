// Regression tests for the final review findings.
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { fakeMailer } from '../src/services/mailer.js';
import { User } from '../src/models/User.js';
import { makeApp, loginAs } from './helpers.js';

describe('auth rate limiting is per account and per client, not global', () => {
  const limitedApp = () =>
    createApp({
      config: { ...loadConfig({ NODE_ENV: 'test' }), AUTH_RATE_LIMIT: 3, TRUST_PROXY: 2 },
      mailer: fakeMailer(),
    });

  it('failed logins for one email do not lock out another email from the same proxy', async () => {
    const app = limitedApp();
    await User.create({ name: 'B', email: 'b@example.com', isVerified: true, passwordHash: await bcrypt.hash('secret123', 4) });
    // Same proxy hop (Vercel) for everyone, as in production.
    const viaProxy = (req) => req.set('X-Forwarded-For', '203.0.113.9, 76.76.21.1');

    for (let i = 0; i < 3; i++) await viaProxy(request(app).post('/api/auth/login')).send({ email: 'a@example.com', password: 'wrong' });
    const blocked = await viaProxy(request(app).post('/api/auth/login')).send({ email: 'a@example.com', password: 'wrong' });
    expect(blocked.status).toBe(429);

    const other = await viaProxy(request(app).post('/api/auth/login')).send({ email: 'b@example.com', password: 'secret123' });
    expect(other.status).toBe(200);
  });

  it('register limits key on the real client IP behind two proxies, and login has its own bucket', async () => {
    const app = limitedApp();
    const from = (ip) => (req) => req.set('X-Forwarded-For', `${ip}, 76.76.21.1`);
    for (let i = 0; i < 3; i++) {
      await from('198.51.100.1')(request(app).post('/api/auth/register')).send({ name: 'Xavi', email: `x${i}@example.com`, password: 'secret123' });
    }
    expect((await from('198.51.100.1')(request(app).post('/api/auth/register')).send({ name: 'Xavi', email: 'x9@example.com', password: 'secret123' })).status).toBe(429);
    expect((await from('198.51.100.2')(request(app).post('/api/auth/register')).send({ name: 'Yash', email: 'y@example.com', password: 'secret123' })).status).toBe(201);
    // login bucket is separate from register bucket
    expect((await from('198.51.100.1')(request(app).post('/api/auth/login')).send({ email: 'x0@example.com', password: 'secret123' })).status).not.toBe(429);
  });
});

describe('demo admin cannot read other people’s emails', () => {
  it('masks user and student emails for demo admins but not for real admins', async () => {
    const app = makeApp();
    await User.create({ name: 'Real Person', email: 'real.person@gmail.com', isVerified: true, passwordHash: 'x' });

    const { agent: demo } = await loginAs(app, { role: 'admin', isDemo: true });
    const masked = (await demo.get('/api/admin/users')).body.items.find((u) => u.name === 'Real Person');
    expect(masked.email).toBe('r***@gmail.com');

    const { agent: admin } = await loginAs(app, { role: 'admin' });
    const plain = (await admin.get('/api/admin/users')).body.items.find((u) => u.name === 'Real Person');
    expect(plain.email).toBe('real.person@gmail.com');
  });
});

describe('production config', () => {
  it('requires CLIENT_URL in production (email links must not point to localhost)', () => {
    const prodEnv = {
      NODE_ENV: 'production',
      MONGO_URL: 'mongodb://x',
      JWT_SECRET: 'x'.repeat(40),
      SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p', MAIL_FROM: 'm',
      RAZORPAY_KEY_ID: 'k', RAZORPAY_KEY_SECRET: 's', RAZORPAY_WEBHOOK_SECRET: 'w',
      CLOUDINARY_CLOUD_NAME: 'c', CLOUDINARY_API_KEY: 'a', CLOUDINARY_API_SECRET: 'b',
    };
    expect(() => loadConfig(prodEnv)).toThrow(/CLIENT_URL/);
    expect(loadConfig({ ...prodEnv, CLIENT_URL: 'https://learnloop.vercel.app' }).CLIENT_URL).toBe('https://learnloop.vercel.app');
  });
});
