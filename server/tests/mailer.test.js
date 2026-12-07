import { describe, it, expect } from 'vitest';
import { createMailer, parseAddress } from '../src/services/mailer.js';
import { loadConfig } from '../src/config.js';

describe('Brevo HTTPS mailer', () => {
  it('parses "Name <email>" sender strings', () => {
    expect(parseAddress('LearnLoop <me@gmail.com>')).toEqual({ name: 'LearnLoop', email: 'me@gmail.com' });
    expect(parseAddress('"LearnLoop" <me@gmail.com>')).toEqual({ name: 'LearnLoop', email: 'me@gmail.com' });
    expect(parseAddress('me@gmail.com')).toEqual({ name: 'LearnLoop', email: 'me@gmail.com' });
  });

  it('sends through the Brevo API over HTTPS when BREVO_API_KEY is set', async () => {
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 201, json: async () => ({ messageId: 'x' }) };
    };
    const mailer = createMailer({ BREVO_API_KEY: 'xkeysib-test', MAIL_FROM: 'LearnLoop <me@gmail.com>' }, { fetchImpl });
    await mailer.send({ type: 'verify', to: 'asha@example.com', name: 'Asha', link: 'https://x/verify-email?token=abc' });

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(calls[0].init.headers['api-key']).toBe('xkeysib-test');
    const body = JSON.parse(calls[0].init.body);
    expect(body.sender).toEqual({ name: 'LearnLoop', email: 'me@gmail.com' });
    expect(body.to).toEqual([{ email: 'asha@example.com', name: 'Asha' }]);
    expect(body.subject).toBe('Verify your LearnLoop email');
    expect(body.htmlContent).toContain('https://x/verify-email?token=abc');
  });

  it('a Brevo error is logged, not thrown (user actions must not fail because of email)', async () => {
    const fetchImpl = async () => ({ ok: false, status: 401, json: async () => ({ message: 'Key not found' }) });
    const mailer = createMailer({ BREVO_API_KEY: 'bad', MAIL_FROM: 'me@gmail.com' }, { fetchImpl, log: () => {} });
    await expect(mailer.send({ type: 'welcome', to: 'a@b.co', name: 'A', link: 'https://x' })).resolves.toBeUndefined();
  });
});

describe('production email config', () => {
  const base = {
    NODE_ENV: 'production',
    MONGO_URL: 'mongodb://x',
    JWT_SECRET: 'x'.repeat(40),
    CLIENT_URL: 'https://site.vercel.app',
    MAIL_FROM: 'LearnLoop <me@gmail.com>',
    RAZORPAY_KEY_ID: 'k', RAZORPAY_KEY_SECRET: 's', RAZORPAY_WEBHOOK_SECRET: 'w',
    CLOUDINARY_CLOUD_NAME: 'c', CLOUDINARY_API_KEY: 'a', CLOUDINARY_API_SECRET: 'b',
  };

  it('accepts Brevo API alone (no SMTP needed)', () => {
    expect(loadConfig({ ...base, BREVO_API_KEY: 'xkeysib-1' }).BREVO_API_KEY).toBe('xkeysib-1');
  });

  it('accepts SMTP alone', () => {
    expect(() => loadConfig({ ...base, SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p' })).not.toThrow();
  });

  it('rejects production with no email provider', () => {
    expect(() => loadConfig(base)).toThrow(/BREVO_API_KEY or SMTP/);
  });
});
