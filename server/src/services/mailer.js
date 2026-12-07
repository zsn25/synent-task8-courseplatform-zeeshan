// LearnLoop — email sending. Prefers the Brevo HTTPS API (works where SMTP ports are blocked, e.g. Render free),
// falls back to SMTP (Nodemailer). Tests use fakeMailer().
import nodemailer from 'nodemailer';
import { templates } from '../emails/templates.js';

/** "LearnLoop <me@gmail.com>" → { name: 'LearnLoop', email: 'me@gmail.com' } */
export function parseAddress(value = '') {
  const match = value.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].trim() || 'LearnLoop', email: match[2].trim() };
  return { name: 'LearnLoop', email: value.trim() };
}

function brevoTransport(config, fetchImpl) {
  const sender = parseAddress(config.MAIL_FROM);
  return async ({ to, name, subject, html }) => {
    const res = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': config.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender, to: [{ email: to, ...(name && { name }) }], subject, htmlContent: html }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(`Brevo ${res.status}: ${body.message ?? 'request failed'}`);
    }
  };
}

function smtpTransport(config) {
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: Number(config.SMTP_PORT) === 465,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
  });
  return ({ to, subject, html }) => transport.sendMail({ from: config.MAIL_FROM, to, subject, html });
}

/**
 * Every mailer exposes: send({ type, to, name, link, ...extra }) → Promise<void>
 * `type` is one of the keys in emails/templates.js.
 */
export function createMailer(config, { fetchImpl = (...a) => fetch(...a), log = console.error } = {}) {
  const deliver = config.BREVO_API_KEY ? brevoTransport(config, fetchImpl) : smtpTransport(config);
  return {
    async send({ type, to, ...data }) {
      const { subject, html } = templates[type](data);
      try {
        await deliver({ to, name: data.name, subject, html });
      } catch (err) {
        // Email failure must not break the user's action (e.g. a paid enrollment). Log it.
        log(`[mailer] failed to send "${type}" to ${to}:`, err.message);
      }
    },
  };
}

/** Development mailer: prints the email's link to the console instead of sending it. */
export function consoleMailer() {
  return {
    async send(message) {
      const { subject } = templates[message.type](message);
      console.log(`[dev-mail] to=${message.to} | ${subject} | ${message.link ?? ''}`);
    },
  };
}

/** In-memory mailer for tests. */
export function fakeMailer() {
  const sent = [];
  return {
    sent,
    async send(message) {
      templates[message.type](message); // make sure the template renders
      sent.push(message);
    },
  };
}
